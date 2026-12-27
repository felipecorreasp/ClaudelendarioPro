create table if not exists public.course_sections (
  period text not null,
  nrc text not null,
  sigla text not null,
  section integer not null,
  name text not null,
  professor text,
  campus text,
  credits integer,
  schedule_text text
);

alter table public.course_sections add column if not exists details jsonb;
alter table public.course_sections enable row level security;
create unique index if not exists course_sections_period_nrc_uidx
  on public.course_sections (period, nrc);
grant select, insert, update, delete on public.course_sections to service_role;

create or replace function public.publish_uc_tav_2026(p_sections jsonb, p_stale text[])
returns integer
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  section_count integer;
  current_stale text[];
begin
  if jsonb_typeof(p_sections) is distinct from 'array' then
    raise exception 'Se requiere un arreglo de secciones';
  end if;
  section_count := jsonb_array_length(p_sections);
  if section_count = 0
    or (select count(distinct item->>'nrc') from jsonb_array_elements(p_sections) item) <> section_count
    or exists (select 1 from jsonb_array_elements(p_sections) item
      where coalesce(item->>'nrc', '') !~ '^[0-9]+$')
    or not exists (select 1 from jsonb_array_elements(p_sections) item where item->>'campus' = 'Villarrica')
  then
    raise exception 'Se requiere un catálogo completo con NRC únicos y Villarrica';
  end if;

  lock table public.course_sections in share row exclusive mode;

  select array(select cs.nrc::text from public.course_sections cs
    where cs.period = '2026-3' and not exists (
      select 1 from jsonb_array_elements(p_sections) item where item->>'nrc' = cs.nrc::text
    ) order by cs.nrc::text)
  into current_stale;

  if current_stale is distinct from p_stale then
    raise exception 'Cambió la lista de NRC sobrantes; vuelve a auditar el período';
  end if;

  insert into public.course_sections
    (period, nrc, sigla, section, name, professor, campus, credits, schedule_text, details)
  select projected.period, projected.nrc, projected.sigla, projected.section, projected.name,
         projected.professor, projected.campus, projected.credits, projected.schedule_text, projected.details
  from jsonb_array_elements(p_sections) item
  cross join lateral jsonb_populate_record(null::public.course_sections, jsonb_build_object(
    'period', '2026-3', 'nrc', item->>'nrc', 'sigla', item->>'sigla',
    'section', item->>'seccion', 'name', item->>'nombre', 'professor', item->>'profesor',
    'campus', item->>'campus', 'credits', item->'creditos', 'details', item,
    'schedule_text', coalesce((
      select string_agg(concat_ws(' ', module.value->>'modulos', module.value->>'tipo', module.value->>'sala'), ' | ' order by module.seq)
      from jsonb_array_elements(item->'modulos') with ordinality module(value, seq)
    ), '')
  )) projected
  on conflict (period, nrc) do update set
    sigla = excluded.sigla, section = excluded.section, name = excluded.name,
    professor = excluded.professor, campus = excluded.campus, credits = excluded.credits,
    schedule_text = excluded.schedule_text, details = excluded.details;

  delete from public.course_sections
  where period = '2026-3' and nrc::text = any(p_stale);

  return section_count;
end;
$$;

revoke all on function public.publish_uc_tav_2026(jsonb, text[]) from public, anon, authenticated;
grant execute on function public.publish_uc_tav_2026(jsonb, text[]) to service_role;

