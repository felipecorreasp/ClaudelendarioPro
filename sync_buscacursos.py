"""Generate the local UC TAV catalog, optionally audit or publish it in Supabase."""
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

PERIOD = "2026-3"
DATASET = Path(__file__).resolve().parent / "src/data/buscacursos/2026-3.json"


def parse_catalog(path):
    soup = BeautifulSoup(path.read_text(encoding="utf-8-sig"), "html.parser")
    term = soup.select_one('select[name="cxml_semestre"] option[selected]')
    if not term or term.get("value") != PERIOD:
        raise ValueError(f"El HTML debe corresponder a {PERIOD}.")
    rows = soup.select(ROW_SELECTOR)
    catalog = {}
    for index, row in enumerate(rows, start=1):
        cells = direct_cells(row)
        get = lambda field: cell_text(cells, CURRENT_COLUMNS[field])
        sigla, nombre, nrc = get("sigla"), get("nombre"), get("nrc")
        if (len(cells) != 18 or not re.fullmatch(r"[0-9]+", nrc)
                or not sigla or not nombre or label(cell_text(cells, 7)) != "presencial"
                or f"semestre={PERIOD}&" not in cells[1].get("rel", "")):
            raise ValueError(f"Fila {index} incompatible con la oferta presencial de {PERIOD}.")
        section = read_section(cells, CURRENT_COLUMNS)
        record = {"sigla": sigla, "nombre": nombre, **section}
        if nrc in catalog and catalog[nrc] != record:
            raise ValueError(f"El NRC {nrc} aparece con datos contradictorios.")
        catalog[nrc] = record
    campuses = Counter(section["campus"] for section in catalog.values())
    if not campuses["Villarrica"] or not rows or get("campus") != "Villarrica":
        raise ValueError("El HTML debe incluir la última sección de Villarrica.")
    return list(catalog.values()), len(rows), campuses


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
            page = (client.table("course_sections").select("nrc").eq("period", PERIOD)
                    .order("nrc").range(start, start + page_size - 1).execute().data)
            ids.update(str(row["nrc"]) for row in page)
            if len(page) < page_size:
                return ids
        raise ValueError("El catálogo supera el límite de auditoría.")

    remote = remote_nrcs()
    stale = remote - catalog_nrcs
    print(f"Supabase: {len(remote)} NRC en {PERIOD}. Fuera del HTML: {', '.join(sorted(stale)) or 'ninguno'}.")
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
    parser.add_argument("html", type=Path)
    parser.add_argument("--check", action="store_true", help="Verifica el dataset sin reescribirlo.")
    cloud = parser.add_mutually_exclusive_group()
    cloud.add_argument("--audit-cloud", action="store_true")
    cloud.add_argument("--publish", action="store_true")
    parser.add_argument("--remove-stale-nrc", action="append", default=[], metavar="NRC")
    args = parser.parse_args()
    if args.remove_stale_nrc and not args.publish:
        parser.error("--remove-stale-nrc requiere --publish")
    try:
        sections, count, campuses = parse_catalog(args.html)
        serialized = json.dumps({"semestre": PERIOD, "secciones": sections}, ensure_ascii=False, separators=(",", ":")) + "\n"
        if args.check:
            if DATASET.read_text(encoding="utf-8") != serialized:
                raise ValueError("El dataset no coincide con el HTML.")
        else:
            DATASET.parent.mkdir(parents=True, exist_ok=True)
            DATASET.write_text(serialized, encoding="utf-8", newline="\n")
        print(f"{PERIOD} Presencial · UTF-8 · {count} filas · {len(sections)} NRC únicos · {count - len(sections)} duplicados")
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

