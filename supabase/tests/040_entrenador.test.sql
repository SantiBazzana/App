-- Spec roles-y-alcance-por-sede: socios visibles para un entrenador (C-02).
-- Hasta C-06 no existen consentimientos: tiene_consentimiento() devuelve false y
-- ningún entrenador ve socios. C-06 agrega acá los casos "con consentimiento".
begin;
\ir _helpers.psql

select plan(4);

select tests.como('entrenador.centro@ejemplo.test');
select ok(
  not exists (select 1 from public.socios_visibles_entrenador('b0000000-0000-4000-8000-000000000001')
               where usuario_id = tests.id('socio.centro@ejemplo.test')),
  'Sin consentimiento: el socio de Centro no aparece'
);
select is_empty(
  $$ select 1 from public.membresia where rol = 'socio' and usuario_id <> (select auth.uid()) $$,
  'Sin consentimiento: tampoco por la tabla de membresías'
);
select ok(
  not exists (select 1 from public.socios_visibles_entrenador('b0000000-0000-4000-8000-000000000001')
               where usuario_id = tests.id('socio.norte@ejemplo.test')),
  'Otra sede: el socio de Norte no aparece para una entrenadora de Centro'
);
select is_empty(
  $$ select 1 from public.perfil where id = tests.id('socio.centro@ejemplo.test') $$,
  'El entrenador nunca lee el perfil completo de un socio'
);

select * from finish();
rollback;
