-- C-54: spec baja-de-cadena, «Exportación para el gimnasio» y «Nada personal en la exportación».
begin;
\ir _helpers.psql

select plan(8);

\set norte '''b0000000-0000-4000-8000-000000000001'''

select tests.como('superadmin@ejemplo.test');
select throws_ok(format($$ select public.admin_plataforma_datos_cadena(%L) $$, :norte), 'ESTADO_INVALIDO', 'cadena activa: no');
select public.admin_plataforma_dar_de_baja_cadena(:norte, 'cadena-norte');

select tests.como('jefe.norte@ejemplo.test');
select throws_ok(format($$ select public.admin_plataforma_datos_cadena(%L) $$, :norte), 'SIN_PERMISO', 'ni el Jefe de la cadena');

select tests.como('superadmin@ejemplo.test');
create temp table exportado as select public.admin_plataforma_datos_cadena(:norte) as d;
reset role;

select set_eq(
  $$ select jsonb_object_keys(d) from exportado $$,
  array['slug', 'sedes', 'personal', 'socios', 'ejercicios', 'maquinas', 'rutinas', 'desafios', 'metricas'],
  'un apartado por tema y ninguno más');
select is(
  (select jsonb_array_length(d -> 'socios') from exportado),
  (select count(*)::integer from public.membresia where gimnasio_id = :norte and rol = 'socio' and estado = 'activa'),
  'todos los socios activos');
select set_eq(
  $$ select distinct k from exportado, jsonb_array_elements((d -> 'socios') || (d -> 'personal')) f, jsonb_object_keys(f) k $$,
  array['nombre', 'email', 'rol', 'sedes', 'alta'],
  'de las personas solo salen los datos de alta');
select is(
  (select count(*)::integer from exportado, jsonb_array_elements(d -> 'socios') f where f ->> 'email' = 'socio.sur@ejemplo.test'),
  0, 'nada de otra cadena');
select is(
  (select jsonb_array_length(d -> 'metricas') from exportado),
  (select 12 * count(*)::integer from public.sede where gimnasio_id = :norte),
  '12 meses por sede');
select is(
  (select count(*)::integer from public.accion_plataforma where gimnasio_id = :norte and accion = 'exportar_cadena'),
  1, 'queda en el registro');

select * from finish();
rollback;
