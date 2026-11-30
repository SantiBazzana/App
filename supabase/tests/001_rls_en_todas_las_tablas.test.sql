-- Regla dura 1: ninguna tabla de `public` puede existir sin RLS activado.
begin;
\ir _helpers.psql

select plan(1);

select is_empty(
  $$ select c.relname::text
       from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public'
        and c.relkind = 'r'
        and not c.relrowsecurity $$,
  'todas las tablas de public tienen RLS activado'
);

select * from finish();
rollback;
