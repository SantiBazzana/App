-- C-14: spec entrenamientos-y-sincronizacion — RPC sync_entrenamiento: crear, reintento
-- idempotente, versiones mayor y menor, fusión de series, borrado, entrenamiento ajeno,
-- sesión en curso, validaciones, volumen y cadena suspendida o dada de baja (D3, D4, D8, D9).
begin;
\ir _helpers.psql

select plan(48);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set banca   '''f1000000-0000-4000-8000-000000000001'''
\set fondos  '''f1000000-0000-4000-8000-000000000006'''
\set plancha '''f1000000-0000-4000-8000-000000000007'''
\set p_dos   '''f1000000-0000-4000-8000-000000000202'''
\set e1 '''e1430000-0000-4000-8000-000000000001'''
\set e2 '''e1430000-0000-4000-8000-000000000002'''
\set e3 '''e1430000-0000-4000-8000-000000000003'''
\set e4 '''e1430000-0000-4000-8000-000000000004'''
\set e5 '''e1430000-0000-4000-8000-000000000005'''
\set e6 '''e1430000-0000-4000-8000-000000000006'''
\set d1 '''e1430000-0000-4000-8000-000000000101'''
\set d2 '''e1430000-0000-4000-8000-000000000102'''
\set d3 '''e1430000-0000-4000-8000-000000000103'''
\set s1 '''e1430000-0000-4000-8000-000000000201'''
\set s2 '''e1430000-0000-4000-8000-000000000202'''
\set s3 '''e1430000-0000-4000-8000-000000000203'''
\set s4 '''e1430000-0000-4000-8000-000000000204'''
\set s5 '''e1430000-0000-4000-8000-000000000205'''
\set s6 '''e1430000-0000-4000-8000-000000000206'''

-- Requirement: Sincronización idempotente — crear
select tests.como('socio.centro@ejemplo.test');
select public.sync_entrenamiento(tests.pedido(:e1, 1, jsonb_build_array(
  tests.ej(:d1, :banca, 1, jsonb_build_array(
    tests.serie(:s1, 1, 40, 10, '{"tipoSerie": "calentamiento"}'),
    tests.serie(:s2, 2, 60, 8))),
  tests.ej(:d2, :plancha, 2, jsonb_build_array(
    tests.serie(:s5, 1, null, null, '{"duracionS": 45}')))))) as r \gset
select is((:'r'::jsonb ->> 'aplicado')::boolean, true, 'Crear: aplica los cambios');
select is((:'r'::jsonb ->> 'volumenKg')::numeric, 480::numeric, 'Calentamiento excluido: volumen 480 kg');
select is((:'r'::jsonb ->> 'seriesTotal')::integer, 2, 'Cuenta las series que no son de calentamiento');
select is((:'r'::jsonb ->> 'duracionS')::integer, 3900, 'Duración de 65 minutos');
select is((:'r'::jsonb ->> 'version')::integer, 1, 'Devuelve la versión guardada');
select is(jsonb_array_length(:'r'::jsonb -> 'ejercicios'), 2, 'Devuelve los ejercicios');
select is((:'r'::jsonb ->> 'visibleEntrenador')::boolean, false, 'Visibilidad por defecto: apagada');

-- Reintento tras perder la respuesta
select public.sync_entrenamiento(tests.pedido(:e1, 1, jsonb_build_array(
  tests.ej(:d1, :banca, 1, jsonb_build_array(
    tests.serie(:s1, 1, 40, 10, '{"tipoSerie": "calentamiento"}'),
    tests.serie(:s2, 2, 60, 8))),
  tests.ej(:d2, :plancha, 2, jsonb_build_array(
    tests.serie(:s5, 1, null, null, '{"duracionS": 45}')))))) as r \gset
select is((:'r'::jsonb ->> 'aplicado')::boolean, false, 'Reintento de la misma versión: no aplica cambios');
select is((:'r'::jsonb ->> 'volumenKg')::numeric, 480::numeric, 'Reintento: devuelve el mismo estado');
select is((select count(*)::integer from public.serie_registrada s join public.ejercicio_de_entrenamiento d on d.id = s.ejercicio_entrenamiento_id
            where d.entrenamiento_id = :e1), 3, 'Reintento: no duplica series');

-- Requirement: Conflictos por versión — versión mayor reemplaza datos y lista de ejercicios
select public.sync_entrenamiento(tests.pedido(:e1, 3, jsonb_build_array(
  tests.ej(:d1, :banca, 1, jsonb_build_array(
    tests.serie(:s2, 1, 62.5, 8),
    tests.serie(:s3, 2, 65, 6)))), '{"titulo": "Torso pesado", "visibleEntrenador": true}')) as r \gset
select is((:'r'::jsonb ->> 'titulo'), 'Torso pesado', 'Versión mayor: título nuevo');
select is((:'r'::jsonb ->> 'version')::integer, 3, 'Versión mayor: guarda la versión 3');
select is((select count(*)::integer from public.ejercicio_de_entrenamiento where entrenamiento_id = :e1), 1,
  'Versión mayor: el ejercicio que no viene se quita');
select is((select count(*)::integer from public.serie_registrada where id = :s1), 1,
  'Versión mayor: la serie que no viene, en un ejercicio que sigue, se conserva');
select is((select peso_kg from public.serie_registrada where id = :s2), 62.5::numeric, 'Versión mayor: la serie se actualiza');
select is((:'r'::jsonb ->> 'volumenKg')::numeric, 890::numeric, 'Versión mayor: recalcula el volumen');

-- Versión vieja con una serie nueva
select public.sync_entrenamiento(tests.pedido(:e1, 2, jsonb_build_array(
  tests.ej(:d1, :banca, 1, jsonb_build_array(
    tests.serie(:s2, 1, 60, 8),
    tests.serie(:s4, 3, 50, 10)))), '{"titulo": "Torso viejo"}')) as r \gset
select is((:'r'::jsonb ->> 'titulo'), 'Torso pesado', 'Versión vieja: conserva los datos de la versión 3');
select is((select peso_kg from public.serie_registrada where id = :s2), 62.5::numeric, 'Versión vieja: no pisa una serie existente');
select is((select count(*)::integer from public.serie_registrada where id = :s4), 1, 'Versión vieja: suma la serie nueva');
select is((:'r'::jsonb ->> 'aplicado')::boolean, true, 'Versión vieja con una serie nueva: aplica');
select is((:'r'::jsonb ->> 'version')::integer, 3, 'Versión vieja: la versión sigue en 3');

-- Serie borrada no revive
select public.sync_entrenamiento(tests.pedido(:e1, 4, jsonb_build_array(
  tests.ej(:d1, :banca, 1, jsonb_build_array(
    tests.serie(:s3, 2, 65, 6, '{"borrada": true}')))), '{"titulo": "Torso pesado"}')) as r \gset
select ok((select borrada_en is not null from public.serie_registrada where id = :s3), 'Serie marcada como borrada');
select is((:'r'::jsonb ->> 'volumenKg')::numeric, 1000::numeric, 'La serie borrada no suma volumen');
select public.sync_entrenamiento(tests.pedido(:e1, 2, jsonb_build_array(
  tests.ej(:d1, :banca, 1, jsonb_build_array(tests.serie(:s3, 2, 65, 6)))))) as r \gset
select ok((select borrada_en is not null from public.serie_registrada where id = :s3), 'Una versión vieja no revive la serie borrada');

-- Requirement: Volumen calculado por el servidor — peso corporal
select public.sync_entrenamiento(tests.pedido(:e3, 1, jsonb_build_array(
  tests.ej(:d3, :fondos, 1, jsonb_build_array(tests.serie(:s6, 1, 10, 10)))),
  '{"pesoCorporalKg": 78, "dispositivoId": "telefono-2"}')) as r \gset
select is((:'r'::jsonb ->> 'volumenKg')::numeric, 880::numeric, 'Fondos con lastre de un socio de 78 kg: 880 kg');
select public.sync_entrenamiento(tests.pedido(:e3, 2, jsonb_build_array(
  tests.ej(:d3, :fondos, 1, jsonb_build_array(tests.serie(:s6, 1, 10, 10)))),
  '{"pesoCorporalKg": null, "dispositivoId": "telefono-2"}')) as r \gset
select is((:'r'::jsonb ->> 'volumenKg')::numeric, 0::numeric, 'Sin peso corporal la serie no suma volumen');

-- Mismo identificador de otro socio
select tests.como('socio.norte@ejemplo.test');
select throws_ok(format('select public.sync_entrenamiento(%L)', tests.pedido(:e1, 9, '[]')),
  'P0001', 'ENTRENAMIENTO_AJENO', 'Mismo identificador de otro socio: rechazado');

-- Requirement: Una sesión en curso por dispositivo
select tests.como('socio.centro@ejemplo.test');
select lives_ok(format('select public.sync_entrenamiento(%L)', tests.pedido(:e4, 1, '[]', '{"fin": null}')),
  'Sesión en curso en el teléfono: aceptada');
select throws_ok(format('select public.sync_entrenamiento(%L)', tests.pedido(:e5, 1, '[]', '{"fin": null}')),
  'P0001', 'SESION_EN_CURSO', 'Segunda sesión en curso en el mismo teléfono: rechazada');
select lives_ok(format('select public.sync_entrenamiento(%L)', tests.pedido(:e5, 1, '[]', '{"fin": null, "dispositivoId": "tablet-1"}')),
  'Sesión en curso en la tablet: aceptada');

-- Requirement: Ejercicios permitidos y series válidas
select throws_ok(format('select public.sync_entrenamiento(%L)', tests.pedido(:e6, 1, jsonb_build_array(tests.ej(:d1, :p_dos, 1)))),
  'P0001', 'EJERCICIO_NO_PERMITIDO', 'Ejercicio personal de otro socio: rechazado');
select throws_ok(format('select public.sync_entrenamiento(%L)', tests.pedido(:e6, 1, jsonb_build_array(
    tests.ej(gen_random_uuid(), :banca, 1, jsonb_build_array(tests.serie(gen_random_uuid(), 1, 60, 8, '{"duracionS": 30}')))))),
  'P0001', 'CAMPO_NO_PERMITIDO', 'Duración en Press de banca: rechazada');
select throws_ok(format('select public.sync_entrenamiento(%L)', tests.pedido(:e6, 1, jsonb_build_array(
    tests.ej(gen_random_uuid(), :banca, 1, (select jsonb_agg(tests.serie(gen_random_uuid(), least(n, 50), 60, 8)) from generate_series(1, 51) n))))),
  'P0001', 'DATOS_INVALIDOS', 'Un ejercicio con 51 series: rechazado');
select throws_ok(format('select public.sync_entrenamiento(%L)', tests.pedido(:e6, 1, jsonb_build_array(
    tests.ej(gen_random_uuid(), :banca, 1, jsonb_build_array(tests.serie(gen_random_uuid(), 1, 60, 8, '{"rpe": 8, "rir": 2}')))))),
  'P0001', 'DATOS_INVALIDOS', 'RPE y RIR juntos: rechazados');
select throws_ok(format('select public.sync_entrenamiento(%L)',
    tests.pedido(:e6, 1, '[]') || jsonb_build_object('fin', now() - interval '3 days')),
  'P0001', 'DATOS_INVALIDOS', 'Fin anterior al inicio: rechazado');
select throws_ok(format('select public.sync_entrenamiento(%L)', tests.pedido(:e6, 1, '[]', '{"version": "dos"}')),
  'P0001', 'DATOS_INVALIDOS', 'Versión que no es un número: rechazada');
select throws_ok($$ select public.sync_entrenamiento('[1, 2]') $$,
  'P0001', 'DATOS_INVALIDOS', 'Pedido que no es un objeto: rechazado');
select throws_ok(format('select public.sync_entrenamiento(%L)', tests.pedido(:e6, 1, '[]', '{"sedeId": "c0000000-0000-4000-8000-000000000003"}')),
  'P0001', 'DATOS_INVALIDOS', 'Sede de otra cadena: rechazada');
select throws_ok(format('select public.sync_entrenamiento(%L)', tests.pedido(:e6, 1, '[]', jsonb_build_object('gimnasioId', :sur))),
  'P0001', 'SIN_PERMISO', 'Cadena de la que no es socio: rechazada');
select is((select count(*)::integer from public.entrenamiento where id = :e6), 0, 'Los pedidos rechazados no dejan nada guardado');

-- Requirement: Borrar un entrenamiento
select public.sync_entrenamiento(tests.pedido(:e3, 3, '[]', '{"borrado": true, "dispositivoId": "telefono-2"}')) as r \gset
reset role;
select ok((select borrado_en is not null from public.entrenamiento where id = :e3), 'Borrado con una versión mayor');
select tests.como('socio.centro@ejemplo.test');
select public.sync_entrenamiento(tests.pedido(:e3, 4, '[]', '{"dispositivoId": "telefono-2"}')) as r \gset
reset role;
select ok((select borrado_en is not null from public.entrenamiento where id = :e3), 'Un entrenamiento borrado no vuelve');
select is((:'r'::jsonb ->> 'aplicado')::boolean, false, 'Sincronizar un borrado no aplica cambios');

-- Requirement: Cadena suspendida (D9)
reset role;
update public.gimnasio set estado = 'suspendido' where id = :norte;
select tests.como('socio.centro@ejemplo.test');
select lives_ok(format('select public.sync_entrenamiento(%L)', tests.pedido(:e6, 1, '[]', '{"dispositivoId": "telefono-3"}')),
  'Cadena suspendida: un entrenamiento anterior a la suspensión se guarda');
select throws_ok(format('select public.sync_entrenamiento(%L)',
    tests.pedido(gen_random_uuid(), 1, '[]', '{"dispositivoId": "telefono-3", "fin": null}')
      || jsonb_build_object('inicio', now() + interval '1 minute')),
  'P0001', 'CADENA_SUSPENDIDA', 'Cadena suspendida: un entrenamiento posterior a la suspensión se rechaza');
reset role;
update public.gimnasio set estado = 'activo' where id = :norte;
select tests.como('socio.centro@ejemplo.test');
select lives_ok(format('select public.sync_entrenamiento(%L)',
    tests.pedido(gen_random_uuid(), 1, '[]', '{"dispositivoId": "telefono-4", "fin": null}')
      || jsonb_build_object('inicio', now() + interval '1 minute')),
  'Cadena reactivada: el entrenamiento pendiente se guarda');
reset role;
update public.gimnasio set estado = 'baja' where id = :norte;
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format('select public.sync_entrenamiento(%L)', tests.pedido(:e6, 2, '[]', '{"dispositivoId": "telefono-3"}')),
  'P0001', 'CADENA_SUSPENDIDA', 'Cadena dada de baja: no se sincroniza nada');
reset role;
update public.gimnasio set estado = 'activo' where id = :norte;

-- Sin sesión
select tests.anonimo();
select throws_ok(format('select public.sync_entrenamiento(%L)', tests.pedido(gen_random_uuid(), 1, '[]')),
  '42501', null, 'Sin sesión: no puede sincronizar');

select * from finish();
rollback;
