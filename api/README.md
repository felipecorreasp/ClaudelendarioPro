# Proxy de BuscaCursos UC

El endpoint `GET /api/buscacursos?semestre=2026-2&sigla=IEE2103` consulta la oferta pública de BuscaCursos. Devuelve las secciones, vacantes ofrecidas y disponibles, y las actividades con sus módulos y salas. Un horario incompleto se marca para que puedas revisarlo antes de generar combinaciones.

## Desarrollo local

Desde la raíz del proyecto, en PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r api/requirements.txt
.\.venv\Scripts\python.exe -m uvicorn api.buscacursos:app --host 127.0.0.1 --port 8000
```

Agrega la URL completa a `.env.local` y reinicia Vite.

```dotenv
VITE_BUSCACURSOS_API_URL=http://127.0.0.1:8000/api/buscacursos
```

Con la variable vacía, el generador admite secciones manuales e importaciones JSON y CSV. El proxy permite por defecto los orígenes locales de Vite en los puertos 5173 y 4173. Para publicar el backend, configura `BUSCACURSOS_ALLOWED_ORIGINS` con el origen HTTPS de la app, o con varios orígenes separados por comas. Configura la URL HTTPS del endpoint en Vite antes de compilar.

## Respuestas

- Una búsqueda sin coincidencias devuelve `200` con `secciones: []`.
- Un semestre o sigla inválidos devuelven `422`.
- Si BuscaCursos devuelve un rechazo, limita el acceso o cambia el formato, el endpoint informa el problema con `502`. Si agota el tiempo de espera, devuelve `504`.

Las búsquedas exitosas se reutilizan durante hasta un minuto. Las vacantes corresponden a la oferta consultada y pueden cambiar.
# Catálogo local 2026 TAV presencial

La sección Horarios usa `src/data/buscacursos/2026-3.json` para el período `2026-3`. Las vacantes corresponden al HTML guardado.

Desde la raíz del proyecto, configura el entorno de Python e importa el archivo local:

```powershell
.venv/Scripts/python.exe -m pip install -r requirements-sync-buscacursos.txt
$archivoTav = 'C:/ruta/Buscador de Cursos UC - Presencial TAV.html'
.venv/Scripts/python.exe -X utf8 sync_buscacursos.py $archivoTav
.venv/Scripts/python.exe -X utf8 sync_buscacursos.py $archivoTav --check
```

Para publicar también en Supabase, aplica la migración `20261227000100_uc_tav_catalog.sql` con el flujo habitual del proyecto y configura `SUPABASE_URL` y `SUPABASE_SERVICE_KEY` en el entorno local. La clave de servicio se usa solo en el importador. Si el índice único detecta duplicados preexistentes, revisa esas filas antes de aplicar la migración.

```powershell
.venv/Scripts/python.exe -X utf8 sync_buscacursos.py $archivoTav --check --audit-cloud
```

La auditoría lista los NRC de `2026-3` que no aparecen en el HTML. Si no hay sobrantes, ejecuta el mismo comando con `--publish` en lugar de `--audit-cloud`. Si todos los sobrantes son filas de prueba o están obsoletos, incluye `--remove-stale-nrc NRC` por cada uno. Si alguno pertenece a otra modalidad vigente, conserva esa fila y deja pendiente la publicación del reemplazo. El catálogo local puede seguir usándose.
