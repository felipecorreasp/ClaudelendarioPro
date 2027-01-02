"""Consolida capturas locales de BuscaCursos y opcionalmente actualiza el catálogo de la app."""
import argparse
from collections import Counter
from email import policy
from email.parser import BytesParser
import json
from pathlib import Path
import re

from bs4 import BeautifulSoup
from api.buscacursos import CURRENT_COLUMNS, ROW_SELECTOR, cell_text, direct_cells, read_section

ROOT = Path(__file__).resolve().parent
WORKSPACE = ROOT / "buscacursos_tav_2026"
ACTIVE = ROOT / "src/data/buscacursos"
BASES = WORKSPACE / "catalogos/bases"
TERMS = {"2026-1", "2026-2", "2026-3", "2027-1"}
IDENTITY = ("sigla", "seccion", "campus", "creditos")
ENGINEERING_PREFIXES = set("IAC ICC ICE ICH ICM ICS ICT IDI IDT IEE IEG IEN IFI IIC IIQ IMI IMM IND ING".split())
CAPTURE_EXTENSIONS = {".html", ".mhtml"}


def read_snapshot_html(path):
    if path.suffix.lower() == ".mhtml":
        archive = BytesParser(policy=policy.default).parsebytes(path.read_bytes())
        part = archive.get_body(preferencelist=("html",))
        payload = part.get_payload(decode=True) if part else None
        if not payload:
            raise ValueError(f"{path.name}: el archivo MHTML no contiene la página HTML principal.")
        return payload.decode(part.get_content_charset() or "utf-8-sig").removeprefix("\ufeff")
    return path.read_text(encoding="utf-8-sig")


def parse_snapshot(path):
    html = read_snapshot_html(path)
    soup = BeautifulSoup(html, "html.parser")
    if "\ufffd" in soup.get_text():
        raise ValueError(f"{path.name}: contiene caracteres de reemplazo Unicode.")
    selected = soup.select_one('select[name="cxml_semestre"] option[selected]')
    period = selected.get("value") if selected else None
    if period not in TERMS:
        raise ValueError(f"{path.name}: semestre ausente o inesperado ({period}).")
    unit = soup.select_one('select[name="cxml_unidad_academica"] option[selected]')
    school = unit.get_text(" ", strip=True) if unit and unit.get("value") != "TODOS" else None
    code_input = soup.select_one('input[name="cxml_sigla"]')
    prefix = code_input.get("value", "").strip().upper() if code_input else ""
    if not school and not re.fullmatch(r"[A-Z]{2,}[A-Z0-9]*", prefix):
        raise ValueError(f"{path.name}: no identifica una escuela ni una búsqueda por sigla.")
    if not school and prefix in ENGINEERING_PREFIXES:
        school = "Ingeniería"
    rows = soup.select(ROW_SELECTOR)
    if not rows:
        raise ValueError(f"{path.name}: no tiene filas de resultados.")
    sections = []
    modalities = Counter()
    for index, row in enumerate(rows, 1):
        cells = direct_cells(row)
        nrc, sigla, name = (cell_text(cells, CURRENT_COLUMNS[field]) for field in ("nrc", "sigla", "nombre"))
        mode = cell_text(cells, 7)
        if (len(cells) != 18 or not re.fullmatch(r"[0-9]+", nrc) or not sigla or not name
                or f"semestre={period}&" not in cells[1].get("rel", "") or (prefix and not sigla.startswith(prefix))):
            raise ValueError(f"{path.name}: fila {index} incompatible con la estructura o el semestre {period}.")
        section = {"sigla": sigla, "nombre": name, **read_section(cells, CURRENT_COLUMNS)}
        if period != "2026-3":
            section.update(formato=mode, areaFg=cell_text(cells, 6), escuelas=[school] if school else [])
        sections.append((section, mode))
        modalities[mode or "Sin informar"] += 1
    limit = re.search(r"primeros\s+(\d+)\s+resultados", soup.get_text(" ", strip=True), re.IGNORECASE)
    source = {
        "archivo": path.name, "escuela": school, "siglaBuscada": prefix or None, "filas": len(rows),
        "modalidades": dict(sorted(modalities.items())), "limiteOrigen": int(limit[1]) if limit else None,
    }
    return period, source, sections


def merge(paths, *, include_baseline=True, expected_period=None, preferred_captures=()):
    catalog = {}
    origins = {}
    sources = []
    differences = Counter()
    preferred_captures = set(preferred_captures)
    if unused := preferred_captures - {path.name for path in paths}:
        raise ValueError(f"No se encontraron las capturas preferidas: {', '.join(sorted(unused))}.")
    campus_authorities = {}
    campus_conflicts = {}
    period = None

    def add(section, origin, mode=None, school=None):
        nrc = section["nrc"]
        info = origins.setdefault(nrc, {"escuelas": set(), "archivos": set(), "modalidades": set()})
        if mode and info["modalidades"] and mode not in info["modalidades"]:
            raise ValueError(f"{origin}: modalidades distintas para el NRC {nrc}.")
        if mode:
            info["modalidades"].add(mode)
        if school:
            info["escuelas"].add(school)
        info["archivos"].add(origin)
        previous = catalog.get(nrc)
        preferred = origin in preferred_captures
        previous_authority = campus_authorities.get(nrc)
        if previous is None:
            catalog[nrc] = section
            if preferred:
                campus_authorities[nrc] = origin
            return
        identity_changes = {field for field in IDENTITY if previous[field] != section[field]}
        schools = sorted(set(previous.get("escuelas", []) + section.get("escuelas", [])))
        if identity_changes == {"campus"} and preferred != bool(previous_authority):
            winner, discarded = (section, previous) if preferred else (previous, section)
            if preferred:
                catalog[nrc] = winner
                campus_authorities[nrc] = origin
            if "escuelas" in winner or schools:
                winner["escuelas"] = schools
            campus_conflicts.setdefault(nrc, set()).add(discarded["campus"])
            differences["campus"] += 1
            return
        if identity_changes:
            raise ValueError(f"{origin}: datos de identificación contradictorios para NRC {nrc}.")
        if preferred:
            campus_authorities[nrc] = origin
        differences.update(field for field in previous.keys() & section.keys()
                           if field != "escuelas" and previous[field] != section[field])
        if "escuelas" in previous or "escuelas" in section:
            previous["escuelas"] = schools
            if not previous.get("areaFg"):
                previous["areaFg"] = section.get("areaFg", "")
            if not previous.get("formato") and section.get("formato"):
                previous["formato"] = section["formato"]
            previous["salas"] = list(dict.fromkeys(previous["salas"] + section["salas"]))
            previous["modulos"] += [meeting for meeting in section["modulos"] if meeting not in previous["modulos"]]
            for field in ("ofrecidas", "disponibles"):
                if previous["vacantes"][field] is None:
                    previous["vacantes"][field] = section["vacantes"][field]
            previous["horarioIncompleto"] = previous["horarioIncompleto"] and section["horarioIncompleto"]
        if previous["horarioIncompleto"] and not section["horarioIncompleto"]:
            for field in ("modulos", "salas", "horarioIncompleto"):
                previous[field] = section[field]
        if not previous["profesor"]:
            previous["profesor"] = section["profesor"]

    for path in paths:
        detected, source, sections = parse_snapshot(path)
        if expected_period and detected != expected_period:
            raise ValueError(f"{path.name}: se esperaba {expected_period}, pero la captura corresponde a {detected}.")
        if period and detected != period:
            raise ValueError(f"{path.name}: el lote mezcla {period} y {detected}. Separa los semestres antes de continuar.")
        period = detected
        for section, mode in sections:
            add(section, path.name, mode, source["escuela"])
        sources.append(source)
        print(f'{path.name}: {detected} · {source["escuela"]} · {source["filas"]} filas.', flush=True)

    html_rows = sum(source["filas"] for source in sources)
    html_unique = len(catalog)
    archived_base = BASES / f"{period}.json"
    baseline = archived_base if archived_base.is_file() else ACTIVE / f"{period}.json"
    baseline_rows = []
    if include_baseline and baseline.is_file():
        original = json.loads(baseline.read_text(encoding="utf-8"))
        if original["semestre"] != period:
            raise ValueError(f"El período de {baseline.name} no coincide con el lote {period}.")
        baseline_rows = original["secciones"]
        for section in baseline_rows:
            add(section, baseline.relative_to(ROOT).as_posix())

    result = {"semestre": period, "secciones": list(catalog.values())}
    report = {
        "semestre": period,
        "archivos": sources,
        "filasHTML": html_rows,
        "nrcUnicosHTML": html_unique,
        "duplicadosEntreHTML": html_rows - html_unique,
        "nrcYaPresentesEnCatalogo": html_unique + len(baseline_rows) - len(catalog),
        "nrcUnicosConsolidados": len(catalog),
        "siglasUnicas": len({item["sigla"] for item in catalog.values()}),
        "horariosIncompletos": sum(item["horarioIncompleto"] for item in catalog.values()),
        "camposDistintosEntreCapturas": dict(sorted(differences.items())),
        "origenPorNrc": {nrc: {key: sorted(values) for key, values in info.items()} for nrc, info in origins.items()},
    }
    if campus_conflicts:
        report["campusResueltos"] = {
            nrc: {"captura": campus_authorities[nrc], "campus": catalog[nrc]["campus"], "campusDescartados": sorted(discarded)}
            for nrc, discarded in sorted(campus_conflicts.items())
        }
    return result, report


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("html", type=Path, nargs="*", help="Capturas específicas que se leen directamente desde disco.")
    cli.add_argument("--input-dir", type=Path, default=WORKSPACE / "escuelas")
    cli.add_argument("--expected-period", choices=sorted(TERMS))
    cli.add_argument("--captures-only", action="store_true", help="Usa solo las capturas, sin incorporar el catálogo activo.")
    cli.add_argument("--check", action="store_true", help="Compara las salidas sin reescribirlas.")
    cli.add_argument("--install-local", action="store_true", help="Verifica o escribe también el JSON que consume la app. No publica datos en Supabase.")
    cli.add_argument("--prefer-capture", action="append", default=[], metavar="NOMBRE.html",
                     help="Autoriza esta captura a resolver diferencias de campus. Se puede repetir.")
    args = cli.parse_args()
    try:
        folder = args.input_dir.resolve()
        if not args.html and not folder.is_relative_to(WORKSPACE.resolve()):
            raise ValueError("La carpeta de entrada debe estar dentro de buscacursos_tav_2026.")
        paths = sorted(set(path.resolve() for path in args.html)) if args.html else sorted(
            path for path in folder.iterdir() if path.is_file() and path.suffix.lower() in CAPTURE_EXTENSIONS
        )
        if not paths:
            raise ValueError(f"No hay HTML en {folder}.")
        catalog, report = merge(paths, include_baseline=not args.captures_only, expected_period=args.expected_period,
                                preferred_captures=args.prefer_capture)
        period = catalog["semestre"]
        output = WORKSPACE / "catalogos"
        artifacts = {
            output / f"{period}.json": json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n",
            output / f"{period}.origen.json": json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        }
        if args.install_local:
            artifacts[ACTIVE / f"{period}.json"] = artifacts[output / f"{period}.json"]
        if args.check:
            for path, contents in artifacts.items():
                if path.read_text(encoding="utf-8") != contents:
                    raise ValueError(f"La salida {path.name} difiere de las capturas actuales.")
        else:
            output.mkdir(parents=True, exist_ok=True)
            for path, contents in artifacts.items():
                path.write_text(contents, encoding="utf-8", newline="\n")
        print(json.dumps({key: value for key, value in report.items()
                          if key not in {"archivos", "origenPorNrc"}}, ensure_ascii=False))
    except (OSError, ValueError, KeyError) as error:
        cli.exit(1, f"Error: {error}\n")


if __name__ == "__main__":
    main()

