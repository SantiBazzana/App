-- C-26 (D8): controles de la revisión de seguridad que se pueden dejar como test, para que no se
-- rompan después del lanzamiento (docs/lanzamiento/revision-seguridad.md).
begin;
\ir _helpers.psql

select plan(5);

select is_empty(
  $$ select n.nspname || '.' || p.proname
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'privado') and p.prosecdef
        and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%') $$,
  'toda función security definer fija su search_path'
);

select set_eq(
  $$ select p.proname::text
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute') $$,
  array['estado_servicio', 'fin_de_servicio'],
  'sin sesión solo se consultan el estado del servicio de una cadena y cuándo termina'
);

select is_empty(
  $$ select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relforcerowsecurity $$,
  'todas las tablas de public fuerzan RLS también para su dueño'
);

select ok(not has_schema_privilege('anon', 'privado', 'usage'),
  'sin sesión no se puede usar el esquema privado');

select is_empty(
  $$ select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('v', 'm') $$,
  'no hay vistas en public (una vista se saltearía la RLS de sus tablas)'
);

select * from finish();
rollback;
