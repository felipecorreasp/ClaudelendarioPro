# Project memory

## Product intent & audience

- **Claudelendario**: academic organization + personal calendar web app for Chilean students transitioning from secondary school (colegio) to university.
- Core modules: Calendar (day/week/month), Académico (Escolar & Universitario tabs), Ajustes.
- Escolar: grades by semester/year (I°–IV° Medio), weighted/grouped areas ("áreas"), grade-removal assistant that simulates which grade(s) to drop and shows resulting average gains, NEM calculation, PAES score simulator (C. Lectora, M1, M2, Ciencias, Historia) + NEM/Ranking, cutoff-score comparator against Chilean universities/careers (mock data + search/filter).
- Universitario: semester grade tabs with credit-weighted averages (PGA, credits taken/passed), per-ramo evaluation tables (I1, I2, Lab, Tarea, Examen…) with % weights validated to sum 100%, Chilean grade scale (decimal e.g. 6.5 or 65), 5- and 10-credit ramos, curriculum map (Cursado/Pendiente/En curso), schedule + room builder (manual `L-W-V:3` modules or CSV/JSON import) synced to Calendar.
- Placeholder button for future "Sincronizar con BuscaCursos UC" integration (backend/scraper later).
- First iteration shipped with realistic Chilean mock data (school subjects, cutoff scores, university semesters with credits/rooms).

## Brand personality & voice

- Clean, focused, not "cookie cutter"; inspired by Notion Calendar + Google Calendar clarity + Amie airiness.
- Product name used in UI: Claudelendario. Spanish-language UI throughout.

## Visual design & UX direction

- Minimalist: subtle borders, Inter typography, thin Lucide icons, generous whitespace.
- Compact collapsible left sidebar (~220px expanded / ~60px icon-only) with only: Calendario, Académico, Ajustes (fixed at bottom).
- Theming via CSS variables (`:root` and `[data-theme]`): light/dark modes plus palette presets — "Limpio" (default: white/#191919 bg, #F7F7F5/#202020 sidebar, #E6E6E4/#2F2F2F borders, accent #E14A3B or #1A73E8), "Claudelendario Clásico", and custom hex accent color in Ajustes.
- Pastel per-subject colors; intense red `#D93025` reserved for critical evaluations/tests.
- Optional "Modo Celebración" toggle for achievements.
- Responsive desktop + mobile; right-side panel or modal for event create/edit/delete; quick nav (Hoy, <, >); mini month calendar and calendar filters (Clases, Evaluaciones, Personal) in left panel.

## Decisions, constraints & rationale

- Stack: React + TypeScript + Vite + Tailwind CSS + lucide-react only; `@/` path alias to `src/` (per `.bolt/prompt`).
- Persistence currently in `localStorage` with auto-save; data layer structured to later connect Supabase Auth (Google + email login) with `user_id`-scoped tables.
- Session/profile is local for now; Google login button is visual-only placeholder.
- Componentization: `Sidebar`, `CalendarView`, `SchoolGrades`, `PaesSimulator`, `UniGrades`, `CurriculumMap`, `SettingsModal`.
- Monthly grid day-order bug outside current month was found and fixed; type-checking and build pass.

## Open questions & assumptions

- Real Supabase auth + remote persistence not yet wired; schema for `user_id` isolation TBD.
- BuscaCursos UC sync (and Plazip / Mallas Ing) requires a future backend/scraper (Edge Function or Modal); API details unknown.
- University cutoff-score dataset is mock/reference; needs a real, maintained data source.
- Whether grade scale should be configurable per institution (decimal vs. x10) is assumed but not confirmed.
- "Claudelendario Clásico" palette colors not yet pinned beyond the name.