-- Test de humo de la base local: confirma que pgTAP corre y que el esquema base existe.
-- Los tests reales de RLS (acceso cruzado entre gimnasios y roles) llegan con C-02 (regla dura 1).
begin;

create extension if not exists pgtap with schema extensions;

select plan(3);

select has_extension('pgtap', 'la extensión pgTAP está disponible');
select has_schema('public', 'existe el esquema public');
select has_schema('auth', 'existe el esquema auth de Supabase');

select * from finish();

rollback;
