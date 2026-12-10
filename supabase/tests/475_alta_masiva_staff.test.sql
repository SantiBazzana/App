-- C-36: alta masiva, lotes, reenvío y revocación abiertos al Jefe y a los admins de sede
-- (specs alta-masiva-de-socios e invitaciones-a-la-cadena).
begin;
\ir _helpers.psql

select plan(22);

\set norte  '''b0000000-0000-4000-8000-000000000001'''
\set sur    '''b0000000-0000-4000-8000-000000000002'''
\set centro '''c0000000-0000-4000-8000-000000000001'''
\set sede_norte '''c0000000-0000-4000-8000-000000000002'''
\set unica  '''c0000000-0000-4000-8000-000000000003'''

-- -----------------------------------------------------------------------------
-- Quién puede invitar
-- -----------------------------------------------------------------------------
select tests.como('jefe.norte@ejemplo.test');
select ok(privado.puede_invitar_socios(:norte, :sede_norte), 'El jefe invita en cualquier sede de su cadena');
select ok(not privado.puede_invitar_socios(:sur, :unica), 'El jefe no invita en otra cadena');
select tests.como('admin.centro1@ejemplo.test');
select ok(privado.puede_invitar_socios(:norte, :centro), 'La admin de Centro invita en Centro');
select ok(not privado.puede_invitar_socios(:norte, :sede_norte), 'La admin de Centro no invita en Norte');
select ok(privado.puede_invitar_socios(:norte, null), 'La admin de Centro puede usar el alta masiva de su cadena');
select tests.como('entrenador.centro@ejemplo.test');
select ok(not privado.puede_invitar_socios(:norte, :centro), 'La entrenadora no invita socios');

-- -----------------------------------------------------------------------------
-- Alta masiva de la admin de sede
-- -----------------------------------------------------------------------------
select tests.como('admin.centro1@ejemplo.test');
select results_eq(
  format($$ select email, motivo from public.revisar_alta_masiva(%L, array['socio.centro@ejemplo.test', 'libre@ejemplo.test']) $$, :norte),
  $$ values ('socio.centro@ejemplo.test'::text, 'YA_ES_SOCIO'::text) $$,
  'La admin revisa el listado antes de confirmar');

select public.alta_masiva(:norte, 'centro.csv', jsonb_build_array(
    jsonb_build_object('nombre', 'Ana Ejemplo', 'email', 'ana.ejemplo@ejemplo.test', 'sedeId', :centro),
    jsonb_build_object('nombre', 'Marcos Prueba', 'email', 'marcos.prueba@ejemplo.test', 'sedeId', :sede_norte)
  ), 0) as resultado \gset
select is((:'resultado'::jsonb ->> 'invitadas')::int, 1, 'Solo se invita la fila de su sede');
select results_eq(
  format($$ select s ->> 'email', s ->> 'motivo' from jsonb_array_elements(%L::jsonb -> 'salteadas') s $$, :'resultado'),
  $$ values ('marcos.prueba@ejemplo.test'::text, 'SEDE_FUERA_DE_ALCANCE'::text) $$,
  'La fila de otra sede vuelve con SEDE_FUERA_DE_ALCANCE');
select (:'resultado'::jsonb ->> 'loteId') as lote_admin \gset

select results_eq(
  format($$ select id, invitadas from public.lotes_de_alta(%L) $$, :norte),
  format($$ values (%L::uuid, 1) $$, :'lote_admin'),
  'La admin ve los lotes que creó');
select is((select count(*)::int from public.lote_alta), 1, 'La política de lote_alta le deja ver su lote');

select id as inv_ana from public.invitacion where email = 'ana.ejemplo@ejemplo.test' \gset
select lives_ok(format($$ select public.registrar_envios(array[%L]::uuid[], null) $$, :'inv_ana'),
  'La admin registra el envío del mail');
select is_empty(format($$ select * from public.preparar_reenvio(array[%L]::uuid[]) $$, :'inv_ana'),
  'Reenviar respeta los 10 minutos');

-- Un lote del jefe con filas de Centro y de Norte.
select tests.como('jefe.norte@ejemplo.test');
select public.alta_masiva(:norte, 'norte.csv', jsonb_build_array(
    jsonb_build_object('nombre', 'Lucía Demo', 'email', 'lucia.demo@ejemplo.test', 'sedeId', :centro),
    jsonb_build_object('nombre', 'Marcos Prueba', 'email', 'marcos.prueba@ejemplo.test', 'sedeId', :sede_norte)
  ), 0) ->> 'loteId' as lote_jefe \gset
select is((select count(*)::int from public.lotes_de_alta(:norte)), 2, 'El jefe ve todos los lotes de la cadena');
select is((select count(*)::int from public.lote_alta), 2, 'La política de lote_alta le deja ver los lotes de su cadena');

select tests.como('admin.centro1@ejemplo.test');
select results_eq(
  format($$ select email from public.invitaciones_del_lote(%L) $$, :'lote_jefe'),
  $$ values ('lucia.demo@ejemplo.test'::text) $$,
  'Dentro de un lote ajeno, la admin ve solo las filas de sus sedes');
select is((select count(*)::int from public.lotes_de_alta(:norte)), 1, 'La admin no lista los lotes de otros');

-- -----------------------------------------------------------------------------
-- Revocar
-- -----------------------------------------------------------------------------
reset role;
select id as inv_marcos from public.invitacion where email = 'marcos.prueba@ejemplo.test' \gset
select tests.como('admin.centro1@ejemplo.test');
select throws_ok(format($$ select public.revocar_invitacion(%L) $$, :'inv_marcos'),
  'P0001', 'SIN_PERMISO', 'La admin no revoca invitaciones de otra sede');
select lives_ok(format($$ select public.revocar_invitacion(%L) $$, :'inv_ana'), 'La admin revoca una de su sede');
reset role;
select ok((select revocada_en is not null from public.invitacion where id = :'inv_ana'), 'Queda revocada');

select tests.como('jefe.sur@ejemplo.test');
select throws_ok(format($$ select * from public.lotes_de_alta(%L) $$, :norte),
  'P0001', 'SIN_PERMISO', 'Otra cadena no lista los lotes');
select tests.como('entrenador.centro@ejemplo.test');
select throws_ok(format($$ select public.alta_masiva(%L, 'x.csv', '[]'::jsonb, 0) $$, :norte),
  'P0001', 'SIN_PERMISO', 'La entrenadora no usa el alta masiva');

select * from finish();
rollback;
