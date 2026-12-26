from unittest import TestCase
from unittest.mock import patch

import httpx
from fastapi import HTTPException

from api.buscacursos import BROWSER_HEADERS, SOURCE, LayoutError, fetch_courses, parse_results, search_courses


HTML = """
<select name="cxml_semestre"><option selected value="2027-1">2027 Primer Semestre</option></select>
<table>
  <tr><td rowspan="2">NRC</td><td rowspan="2">Sigla</td><td rowspan="2">Sec.</td>
      <td rowspan="2">Nombre</td><td rowspan="2">Profesor</td><td rowspan="2">Campus</td>
      <td rowspan="2">Créd.</td><td colspan="3">Vacantes</td><td rowspan="2">Horario</td></tr>
  <tr><td>Total</td><td>Disponibles</td><td>Reservadas</td></tr>
  <tr class="resultadosRowPar"><td>12345</td><td>IEE2103</td><td>1</td><td>Señales y Sistemas</td>
      <td>Ana Pérez</td><td>San Joaquín</td><td>10</td><td>50</td><td>4</td><td></td>
      <td><table><tr><td>L-W:1,2</td><td>CLAS</td><td>A101</td></tr>
          <tr><td>M:3</td><td>LAB</td><td>SIN SALA</td></tr></table></td></tr>
</table>
"""


class BuscaCursosTests(TestCase):
    def test_grouped_headers_and_nested_activities(self):
        result = parse_results(HTML.encode("latin-1"), "2027-1", "IEE2103", "latin-1")
        self.assertEqual(result["nombre"], "Señales y Sistemas")
        section, = result["secciones"]
        self.assertEqual(section["vacantes"], {"ofrecidas": 50, "disponibles": 4})
        self.assertEqual(section["campus"], "San Joaquín")
        self.assertEqual(section["modulos"], [
            {"tipo": "Cátedra", "modulos": "L-W:1,2", "sala": "A101"},
            {"tipo": "Laboratorio", "modulos": "M:3", "sala": ""},
        ])
        self.assertFalse(section["horarioIncompleto"])

    def test_missing_official_module_requires_review(self):
        result = parse_results(HTML.replace("M:3", "-"), "2027-1", "IEE2103")
        section, = result["secciones"]
        self.assertTrue(section["horarioIncompleto"])
        self.assertEqual(len(section["modulos"]), 1)

    def test_empty_result_is_distinct_from_unknown_layout_or_period(self):
        empty = parse_results("<p>La búsqueda no produjo resultados.</p>", "2027-1", "IEE2103")
        self.assertEqual(empty["secciones"], [])
        with self.assertRaises(LayoutError):
            parse_results("<title>Just a moment...</title>", "2027-1", "IEE2103")
        with self.assertRaises(LayoutError):
            parse_results(HTML, "2026-2", "IEE2103")

    def test_upstream_access_denial_is_reported(self):
        def forbidden(request):
            self.assertEqual(str(request.url), SOURCE)
            return httpx.Response(403)

        with httpx.Client(transport=httpx.MockTransport(forbidden)) as client, patch(
            "api.buscacursos.upstream_client", return_value=client
        ):
            with self.assertRaises(HTTPException) as error:
                search_courses("2027-1", "IEE2103")
        self.assertEqual(error.exception.status_code, 502)
        self.assertIn("403", error.exception.detail)

    def test_landing_cookies_are_sent_with_the_search_and_cache_is_reused(self):
        requests = []

        def handler(request):
            requests.append(request)
            if not request.url.params:
                return httpx.Response(200, headers={"Set-Cookie": "session=abc; Path=/; Secure"})
            return httpx.Response(200, headers={"Content-Type": "text/html; charset=iso-8859-1"}, content=HTML.encode("latin-1"))

        fetch_courses.cache_clear()
        self.addCleanup(fetch_courses.cache_clear)
        with httpx.Client(headers=BROWSER_HEADERS, transport=httpx.MockTransport(handler)) as client, patch(
            "api.buscacursos.upstream_client", return_value=client
        ):
            result = fetch_courses("2027-1", "IEE2103", 0)
            self.assertEqual(result["nombre"], "Señales y Sistemas")
            self.assertIs(result, fetch_courses("2027-1", "IEE2103", 0))
        landing, search = requests
        self.assertEqual(str(landing.url), SOURCE)
        self.assertEqual(dict(search.url.params), {"cxml_semestre": "2027-1", "cxml_sigla": "IEE2103"})
        self.assertEqual(search.headers["Cookie"], "session=abc")
        for name, value in BROWSER_HEADERS.items():
            self.assertEqual(landing.headers[name], value)
            self.assertEqual(search.headers[name], value)
