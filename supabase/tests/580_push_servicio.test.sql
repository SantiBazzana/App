-- C-43: funciones de servicio de enviar-push — cola, reintentos y tokens muertos (design D2).
begin;
\ir _helpers.psql
\ir _metricas.psql
\ir _notif.psql

select plan(14);

select tests.persona('jefe', :cadena, 'jefe_admin', 400);
select tests.persona('ana', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.persona('beto', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.dispositivo('ana', :cadena, 'ExponentPushToken[ana-1]');
select tests.dispositivo('ana', :cadena, 'ExponentPushToken[ana-2]');
select tests.dispositivo('beto', :cadena, 'ExponentPushToken[beto-1]');

insert into public.aviso (id, gimnasio_id, titulo, cuerpo, creado_por, enviado_en, destinatarios)
values ('e4300000-0000-4000-8000-000000000001', :cadena, 'Aviso', 'Cuerpo', tests.uid('jefe'), now(), 2);
insert into public.notificacion (id, usuario_id, gimnasio_id, tipo, aviso_id, push_estado) values
  ('e4300000-0000-4000-8000-0000000000f1', tests.uid('ana'), :cadena, 'aviso', 'e4300000-0000-4000-8000-000000000001', 'pendiente'),
  ('e4300000-0000-4000-8000-0000000000f2', tests.uid('beto'), :cadena, 'aviso', 'e4300000-0000-4000-8000-000000000001', 'pendiente'),
  ('e4300000-0000-4000-8000-0000000000f3', tests.uid('beto'), :cadena, 'aviso', 'e4300000-0000-4000-8000-000000000001', 'omitida');

-- Solo el servicio.
select tests.como('jefe@ejemplo.test');
select throws_ok($$ select * from public.push_pendientes(10) $$, '42501', null, 'Un admin no llama a push_pendientes');
select tests.como('ana@ejemplo.test');
select throws_ok($$ select public.push_registrar_resultado('[]'::jsonb) $$, '42501', null, 'Un socio no registra resultados');
select tests.anonimo();
select throws_ok($$ select * from public.push_pendientes(10) $$, '42501', null, 'Sin sesión tampoco');
reset role;

-- Cola: una fila por notificación y dispositivo; las omitidas no salen.
select is((select count(*) from public.push_pendientes(10)), 3::bigint, 'Ana (2 dispositivos) y Beto (1): 3 mensajes');
select is((select push_intentos from public.notificacion where id = 'e4300000-0000-4000-8000-0000000000f1'), 1::smallint,
  'Reclamar cuenta un intento');
select is((select count(*) from public.push_pendientes(10)), 0::bigint, 'Lo reclamado no se entrega dos veces');

-- Resultados
select public.push_registrar_resultado(jsonb_build_array(
  jsonb_build_object('id', 'e4300000-0000-4000-8000-0000000000f1', 'estado', 'enviada', 'tokensMuertos', jsonb_build_array('ExponentPushToken[ana-2]')),
  jsonb_build_object('id', 'e4300000-0000-4000-8000-0000000000f2', 'estado', 'reintentar', 'tokensMuertos', '[]'::jsonb)));
select is((select push_estado::text from public.notificacion where id = 'e4300000-0000-4000-8000-0000000000f1'), 'enviada', 'Enviada');
select is((select count(*) from public.dispositivo_push where expo_token = 'ExponentPushToken[ana-2]'), 0::bigint, 'El token muerto se borró');
select is((select count(*) from public.dispositivo_push where expo_token = 'ExponentPushToken[ana-1]'), 1::bigint, 'El otro dispositivo sigue');
select is((select push_estado::text from public.notificacion where id = 'e4300000-0000-4000-8000-0000000000f2'), 'pendiente', 'Reintentar la deja pendiente');
select is((select count(*) from public.push_pendientes(10)), 1::bigint, 'Y se vuelve a reclamar en la corrida siguiente');
-- Tercer intento fallido: queda fallida.
select public.push_registrar_resultado(jsonb_build_array(
  jsonb_build_object('id', 'e4300000-0000-4000-8000-0000000000f2', 'estado', 'reintentar', 'tokensMuertos', '[]'::jsonb)));
select public.push_pendientes(10);
select public.push_registrar_resultado(jsonb_build_array(
  jsonb_build_object('id', 'e4300000-0000-4000-8000-0000000000f2', 'estado', 'reintentar', 'tokensMuertos', '[]'::jsonb)));
select is((select push_estado::text from public.notificacion where id = 'e4300000-0000-4000-8000-0000000000f2'), 'fallida',
  'Al tercer intento fallido queda fallida');
select is((select push_intentos from public.notificacion where id = 'e4300000-0000-4000-8000-0000000000f2'), 3::smallint, 'Con 3 intentos');
select ok(not exists (select 1 from public.push_pendientes(10)), 'No hay nada más para entregar');

select * from finish();
rollback;
