"""Generate a local presencial UC catalog from one or more saved HTML files."""
import argparse
from collections import Counter
import json
import os
from pathlib import Path
import re

from bs4 import BeautifulSoup
from dotenv import load_dotenv
from api.buscacursos import (
    CURRENT_COLUMNS, ROW_SELECTOR, cell_text, direct_cells, label, read_section,
)

load_dotenv(".env.local", override=False)

TAV_PERIOD = "2026-3"
DATASETS = Path(__file__).resolve().parent / "src/data/buscacursos"


def parse_catalog(path, period):
    html = path.read_text(encoding="utf-8-sig")
    if "\ufffd" in html:
        raise ValueError(f"{path.name} contiene caracteres de reemplazo Unicode.")
    soup = BeautifulSoup(html, "html.parser")
    term = soup.select_one('select[name="cxml_semestre"] option[selected]')
    if not term or term.get("value") != period:
        raise ValueError(f"{path.name} debe corresponder a {period}.")
    rows = soup.select(ROW_SELECTOR)
    if not rows:
        raise ValueError(f"{path.name} no contiene filas de resultados.")
    limit = re.search(r"primeros\s+(\d+)\s+resultados", soup.get_text(" ", strip=True), re.IGNORECASE)
    if limit:
        print(f"Aviso: {path.name} está limitado a los primeros {limit[1]} resultados de origen.")
    sections = []
    for index, row in enumerate(rows, start=1):
        cells = direct_cells(row)
        get = lambda field: cell_text(cells, CURRENT_COLUMNS[field])
        sigla, nombre, nrc = get("sigla"), get("nombre"), get("nrc")
        if (len(cells) != 18 or not re.fullmatch(r"[0-9]+", nrc)
                or not sigla or not nombre or label(cell_text(cells, 7)) != "presencial"
                or f"semestre={period}&" not in cells[1].get("rel", "")):
            raise ValueError(f"{path.name}: fila {index} incompatible con la oferta presencial de {period}.")
        section = read_section(cells, CURRENT_COLUMNS)
        sections.append({"sigla": sigla, "nombre": nombre, **section})
    return sections


def sync_cloud(sections, publish, stale_nrcs):
    from supabase import create_client

    url = os.environ.get("SUPABASE_URL")
    key = os.environ.get("SUPABASE_SERVICE_KEY")
    if not url or not key:
        raise ValueError("Configura SUPABASE_URL y SUPABASE_SERVICE_KEY en el entorno.")
    client = create_client(url, key)
    catalog_nrcs = {section["nrc"] for section in sections}

    def remote_nrcs():
        ids = set()
        page_size = 500
        for start in range(0, 1_000_000, page_size):
            page = (client.table("course_sections").select("nrc").eq("period", TAV_PERIOD)
                    .order("nrc").range(start, start + page_size - 1).execute().data)
            ids.update(str(row["nrc"]) for row in page)
            if len(page) < page_size:
                return ids
        raise ValueError("El catálogo supera el límite de auditoría.")

    remote = remote_nrcs()
    stale = remote - catalog_nrcs
    print(f"Supabase: {len(remote)} NRC en {TAV_PERIOD}. Fuera del HTML: {', '.join(sorted(stale)) or 'ninguno'}.")
    if not publish:
        return
    if stale_nrcs != stale:
        raise ValueError("Para publicar, confirma los NRC sobrantes con --remove-stale-nrc (repetible). "
                         "No confirmes secciones de otras modalidades que deban conservarse.")
    result = client.rpc("publish_uc_tav_2026", {"p_sections": sections, "p_stale": sorted(stale)}).execute()
    if remote_nrcs() != catalog_nrcs:
        raise ValueError("El catálogo publicado no coincide con el conjunto de NRC del HTML.")
    print(f"Publicación verificada: {result.data} secciones.")


def redact_secret_values(message):
    for variable in ("SUPABASE_SERVICE_KEY", "SUPABASE_SECRET_KEY", "VITE_SUPABASE_ANON_KEY"):
        value = os.environ.get(variable)
        if value:
            message = message.replace(value, "[REDACTED]")
    return message


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("html", type=Path, nargs="+")
    parser.add_argument("--period", choices=("2026-2", TAV_PERIOD), default=TAV_PERIOD)
    parser.add_argument("--check", action="store_true", help="Verifica el dataset sin reescribirlo.")
    cloud = parser.add_mutually_exclusive_group()
    cloud.add_argument("--audit-cloud", action="store_true")
    cloud.add_argument("--publish", action="store_true")
    parser.add_argument("--remove-stale-nrc", action="append", default=[], metavar="NRC")
    args = parser.parse_args()
    if args.remove_stale_nrc and not args.publish:
        parser.error("--remove-stale-nrc requiere --publish")
    if args.period != TAV_PERIOD and (args.audit_cloud or args.publish):
        parser.error("2026-2 solo se importa localmente.")
    try:
        unique = {}
        count = 0
        for path in args.html:
            records = parse_catalog(path, args.period)
            count += len(records)
            for record in records:
                nrc = record["nrc"]
                if nrc in unique and unique[nrc] != record:
                    raise ValueError(f"{path.name}: el NRC {nrc} aparece con datos contradictorios.")
                unique[nrc] = record
            print(f"{path.name}: {len(records)} filas.")
        sections = list(unique.values())
        campuses = Counter(section["campus"] for section in sections)
        if args.period == TAV_PERIOD and sections[-1]["campus"] != "Villarrica":
            raise ValueError("El catálogo TAV debe incluir la última sección de Villarrica.")
        dataset = DATASETS / f"{args.period}.json"
        serialized = json.dumps({"semestre": args.period, "secciones": sections}, ensure_ascii=False, separators=(",", ":")) + "\n"
        if args.check:
            if dataset.read_text(encoding="utf-8") != serialized:
                raise ValueError("El dataset no coincide con el HTML.")
        else:
            dataset.parent.mkdir(parents=True, exist_ok=True)
            dataset.write_text(serialized, encoding="utf-8", newline="\n")
        codes = len({section["sigla"] for section in sections})
        incomplete = sum(section["horarioIncompleto"] for section in sections)
        print(f"{args.period} Presencial · UTF-8 · {count} filas · {len(sections)} secciones · "
              f"{codes} siglas · {count - len(sections)} NRC duplicados · {incomplete} horarios incompletos")
        for campus, total in sorted(campuses.items()):
            print(f"  {campus or 'Campus sin informar'}: {total}")
        if args.audit_cloud or args.publish:
            try:
                sync_cloud(sections, args.publish, set(args.remove_stale_nrc))
            except Exception as error:
                parser.exit(1, f"Error al sincronizar con Supabase: {redact_secret_values(str(error))}\n")
    except (ValueError, OSError) as error:
        parser.exit(1, f"Error: {redact_secret_values(str(error))}\n")


if __name__ == "__main__":
    main()

