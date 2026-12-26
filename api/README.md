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
