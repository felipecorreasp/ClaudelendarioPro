import logging
import os
import re
from functools import lru_cache
from threading import local
from time import monotonic
from unicodedata import normalize

import httpx
from bs4 import BeautifulSoup
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

SOURCE = "https://buscacursos.uc.cl/"
MAX_RESPONSE_BYTES = 2 * 1024 * 1024
TIMEOUT = 12
LOGGER = logging.getLogger(__name__)
CLIENTS = local()
BROWSER_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
    "Accept-Language": "es-CL,es;q=0.9",
    "Referer": SOURCE,
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "same-origin",
}

app = FastAPI(title="Claudelendario · BuscaCursos")
local_origins = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173"
origins = [origin.strip() for origin in os.environ.get("BUSCACURSOS_ALLOWED_ORIGINS", local_origins).split(",") if origin.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET"])

# BuscaCursos includes a nested timetable in each result. Ignore its cells when reading course fields.
ROW_SELECTOR = "tr.resultadosRowPar, tr.resultadosRowImpar"
HEADERS = {
    "nrc": ("nrc",),
    "sigla": ("sigla", "codigo"),
    "seccion": ("secc", "sec", "seccion"),
    "nombre": ("nombre", "nombre curso", "curso"),
    "profesor": ("profesor", "profesores", "docente"),
    "campus": ("campus",),
    "creditos": ("cred", "creditos"),
    "ofrecidas": ("vac of", "vacantes ofrecidas", "vacantes totales", "vac ofr"),
    "disponibles": ("vac disp", "vacantes disponibles"),
    "horario": ("horario", "modulos"),
}
CURRENT_COLUMNS = {
    "nrc": 0, "sigla": 1, "seccion": 4, "nombre": 9, "profesor": 10,
    "campus": 11, "creditos": 12, "ofrecidas": 13, "disponibles": 14, "horario": 16,
}
REQUIRED_COLUMNS = {"nrc", "sigla", "seccion", "nombre", "creditos", "horario"}
ACTIVITY_NAMES = {
    "clas": "Cátedra", "catedra": "Cátedra", "clase": "Cátedra",
    "ayu": "Ayudantía", "ayudantia": "Ayudantía",
    "lab": "Laboratorio", "laboratorio": "Laboratorio",
    "tal": "Taller", "taller": "Taller",
    "ter": "Terreno", "pra": "Práctica", "tes": "Tesis",
}
MODULE_PATTERN = re.compile(r"^[LMWJVS](?:-[LMWJVS])*\s*:\s*[1-9](?:[,-][1-9])*$")


class LayoutError(ValueError):
    """The upstream response could not be interpreted as a BuscaCursos result."""


def upstream_client() -> httpx.Client:
    # Each worker keeps its own cookies and connection pool across lookups.
    if not hasattr(CLIENTS, "client"):
        CLIENTS.client = httpx.Client(headers=BROWSER_HEADERS, timeout=TIMEOUT, follow_redirects=False)
    return CLIENTS.client


def plain(value):
    return " ".join(value.split())


def label(value):
    ascii_text = "".join(char for char in normalize("NFD", value.lower()) if not "\u0300" <= char <= "\u036f")
    return plain(re.sub(r"[^a-z0-9]+", " ", ascii_text))


def direct_cells(row):
    return row.find_all(["td", "th"], recursive=False)


def cell_text(cells, index):
    return plain(cells[index].get_text(" ", strip=True)) if index is not None and index < len(cells) else ""


def header_columns(row):
    by_label = {}
    vacancies = {}
    index = 0
    for cell in direct_cells(row):
        name = label(cell.get_text(" ", strip=True))
        by_label[name] = index
        colspan = numeric(cell.get("colspan", "1")) or 1
        if name == "vacantes" and colspan >= 2:
            subheader = row.find_next_sibling("tr")
            if subheader:
                labels = [label(item.get_text(" ", strip=True)) for item in direct_cells(subheader)]
                for field, aliases in {"ofrecidas": {"total", "ofrecidas"}, "disponibles": {"disponibles"}}.items():
                    for offset, sublabel in enumerate(labels[:colspan]):
                        if sublabel in aliases:
                            vacancies[field] = index + offset
                            break
        index += max(1, colspan)
    return vacancies | {
        field: by_label[alias]
        for field, aliases in HEADERS.items()
        if (alias := next((item for item in aliases if item in by_label), None)) is not None
    }


def numeric(value):
    token = value.replace("\N{MINUS SIGN}", "-")
    return int(token) if re.fullmatch(r"-?[0-9]+", token) else None


def parse_meetings(cell):
    meetings = []
    rooms = []
    incomplete = False
    schedule_rows = cell.find_all("tr")
    for row in schedule_rows:
        cells = direct_cells(row)
        if not cells or all(item.name == "th" for item in cells):
            continue
        # A typical activity has the module, activity code and room in that order.
        module_text = cell_text(cells, 0)
        activity = cell_text(cells, 1)
        room = cell_text(cells, 2)
        if label(room) not in {"", "sin sala", "por fijar", "sin asignar"} and room not in rooms:
            rooms.append(room)
        if label(module_text) in {"horario", "modulo", "modulos"}:
            continue
        modules = re.sub(r"\s+", "", module_text.upper())
        missing = not modules or re.fullmatch(r"[-—–:0]+", modules) or label(module_text) == "sin horario"
        if missing:
            incomplete = True
            continue
        if not MODULE_PATTERN.fullmatch(modules):
            incomplete = True
        kind = ACTIVITY_NAMES.get(label(activity), activity or "Otro")
        meeting = {"tipo": kind, "modulos": modules, "sala": room if room in rooms else ""}
        if meeting not in meetings:
            meetings.append(meeting)
    return meetings, rooms, incomplete or not meetings


def read_section(cells, columns):
    def get(field):
        return cell_text(cells, columns.get(field))

    credits = numeric(get("creditos"))
    schedule_index = columns["horario"]
    if credits is None or credits < 0 or schedule_index >= len(cells):
        raise LayoutError("Una sección de BuscaCursos no tiene créditos u horario en el formato esperado.")
    meetings, rooms, incomplete = parse_meetings(cells[schedule_index])
    return {
        "nrc": get("nrc"),
        "seccion": get("seccion"),
        "profesor": get("profesor"),
        "campus": get("campus"),
        "creditos": credits,
        "vacantes": {"ofrecidas": numeric(get("ofrecidas")), "disponibles": numeric(get("disponibles"))},
        "modulos": meetings,
        "salas": rooms,
        "horarioIncompleto": incomplete,
    }


def parse_results(html: bytes | str, semestre: str, sigla: str, encoding: str | None = None):
    soup = BeautifulSoup(html, "html.parser", from_encoding=encoding) if isinstance(html, bytes) else BeautifulSoup(html, "html.parser")
    rows = soup.select(ROW_SELECTOR)
    table = rows[0].find_parent("table") if rows else None
    header = None
    columns = None
    for candidate in (table or soup).find_all("tr"):
        mapping = header_columns(candidate)
        if REQUIRED_COLUMNS.issubset(mapping):
            header, columns = candidate, mapping
            break
    if not rows and header:
        container = header.find_parent("table")
        rows = [row for row in header.find_all_next("tr") if row.find_parent("table") is container]
    elif rows and columns is None and all(len(direct_cells(row)) >= 17 for row in rows):
        columns = CURRENT_COLUMNS

    if columns is None:
        message = label(soup.get_text(" ", strip=True))
        no_results = re.search(
            r"\b(no se encontraron|no se han encontrado|no hay|no se encontro ningun|sin) (cursos|resultados|secciones)\b"
            r"|\bla busqueda no produjo resultados\b",
            message,
        )
        if rows or not no_results:
            raise LayoutError("BuscaCursos no devolvió una tabla de resultados reconocible.")

    result = {"semestre": semestre, "sigla": sigla, "nombre": "", "secciones": []}
    found_nrcs = set()
    for row in rows:
        cells = direct_cells(row)
        nrc = cell_text(cells, columns["nrc"])
        if not re.fullmatch(r"[0-9]+", nrc):
            continue
        if cell_text(cells, columns["sigla"]).upper() != sigla or nrc in found_nrcs:
            continue
        section = read_section(cells, columns)
        result["nombre"] = result["nombre"] or cell_text(cells, columns["nombre"])
        result["secciones"].append(section)
        found_nrcs.add(nrc)
    active_term = soup.select_one('select[name="cxml_semestre"] option[selected]')
    if result["secciones"] and active_term and active_term.get("value") not in (None, "", semestre):
        raise LayoutError("BuscaCursos devolvió secciones de un semestre distinto al solicitado.")
    return result


@lru_cache(maxsize=128)
def fetch_courses(semestre: str, sigla: str, _cache_window: int):
    client = upstream_client()
    with client.stream("GET", SOURCE) as landing:
        landing.raise_for_status()

    params = {"cxml_semestre": semestre, "cxml_sigla": sigla}
    with client.stream("GET", SOURCE, params=params) as response:
        response.raise_for_status()
        if response.headers.get("Content-Type", "text/plain").split(";", 1)[0].strip().lower() != "text/html":
            raise LayoutError("BuscaCursos no devolvió HTML.")
        content = bytearray()
        for chunk in response.iter_bytes(chunk_size=65536):
            content.extend(chunk)
            if len(content) > MAX_RESPONSE_BYTES:
                raise LayoutError("La respuesta de BuscaCursos supera el tamaño esperado.")
        return parse_results(bytes(content), semestre, sigla, response.charset_encoding)


@app.get("/api/buscacursos")
def search_courses(
    semestre: str = Query(pattern=r"^[0-9]{4}-[123]$"),
    sigla: str = Query(pattern=r"^[A-Za-z][A-Za-z0-9-]{1,15}$"),
):
    try:
        return fetch_courses(semestre, sigla.upper(), int(monotonic() // 60))
    except httpx.HTTPStatusError as error:
        code = error.response.status_code
        if code == 403:
            detail = "BuscaCursos rechazó el acceso desde este servidor (HTTP 403)."
        elif code == 429:
            detail = "BuscaCursos limitó las consultas. Intenta nuevamente en un momento."
        else:
            detail = f"BuscaCursos devolvió HTTP {code}."
        raise HTTPException(status_code=502, detail=detail) from error
    except (httpx.TimeoutException, TimeoutError) as error:
        raise HTTPException(status_code=504, detail="BuscaCursos tardó demasiado en responder.") from error
    except (httpx.RequestError, OSError) as error:
        raise HTTPException(status_code=502, detail="No se pudo conectar con BuscaCursos.") from error
    except LayoutError as error:
        LOGGER.warning("Respuesta inesperada de BuscaCursos para %s en %s: %s", sigla, semestre, error)
        raise HTTPException(status_code=502, detail=str(error)) from error
