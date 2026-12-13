-- C-43: tablas de notificaciones, RLS y quién lee qué (design D1; specs notificaciones-push y avisos-del-gimnasio).
begin;
\ir _helpers.psql
\ir _metricas.psql
\ir _notif.psql

select plan(27);

select tests.persona('jefe', :cadena, 'jefe_admin', 400);
select tests.persona('admin.a', :cadena, 'admin_sede', 400, array[:sede_a]::uuid[]);
select tests.persona('entrenador', :cadena, 'entrenador', 400, array[:sede_a]::uuid[]);
select tests.persona('ana', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.persona('beto', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.persona('otra', :nueva, 'socio', 100, array[:sede_n]::uuid[]);
select tests.persona('super', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
update public.perfil set es_superadmin = true where id = tests.uid('super');

select tests.dispositivo('ana', :cadena);
select tests.dispositivo('beto', :cadena);
insert into public.preferencia_notificacion (usuario_id, gimnasio_id, resumen)
select tests.uid(e), :cadena, false from unnest(array['ana', 'beto']) e;

-- Un aviso a toda la cadena y otro solo a la sede B.
insert into public.aviso (id, gimnasio_id, sede_id, titulo, cuerpo, creado_por, enviado_en, destinatarios) values
  ('e4300000-0000-4000-8000-000000000001', :cadena, null, 'Horarios', 'Cerramos a las 18', tests.uid('jefe'), now(), 2),
  ('e4300000-0000-4000-8000-000000000002', :cadena, :sede_b, 'Solo B', 'Clase en B', tests.uid('jefe'), now(), 0);
insert into public.notificacion (usuario_id, gimnasio_id, tipo, aviso_id, push_estado)
select tests.uid(e), :cadena, 'aviso', 'e4300000-0000-4000-8000-000000000001', 'enviada' from unnest(array['ana', 'beto']) e;

select ok((select relrowsecurity from pg_class where oid = 'public.dispositivo_push'::regclass), 'dispositivo_push tiene RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.preferencia_notificacion'::regclass), 'preferencia_notificacion tiene RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.aviso'::regclass), 'aviso tiene RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.notificacion'::regclass), 'notificacion tiene RLS');

-- El socio lee lo suyo y nada más.
select tests.como('ana@ejemplo.test');
select is((select count(*) from public.notificacion), 1::bigint, 'El socio lee solo sus notificaciones');
select is((select count(*) from public.dispositivo_push), 1::bigint, 'El socio lee solo sus dispositivos');
select is((select count(*) from public.preferencia_notificacion), 1::bigint, 'El socio lee solo sus preferencias');
select is((select resumen from public.preferencia_notificacion), false, 'Trae su preferencia');
select is((select count(*) from public.aviso), 0::bigint, 'El socio no lee avisos de la tabla');

-- Personal de la cadena: nada de socios.
select tests.como('jefe@ejemplo.test');
select is((select count(*) from public.notificacion), 0::bigint, 'El Jefe no lee notificaciones de socios');
select is((select count(*) from public.dispositivo_push), 0::bigint, 'El Jefe no lee dispositivos');
select is((select count(*) from public.preferencia_notificacion), 0::bigint, 'El Jefe no lee preferencias');
select is((select count(*) from public.aviso), 2::bigint, 'El Jefe lee todos los avisos de su cadena');

select tests.como('admin.a@ejemplo.test');
select is((select count(*) from public.notificacion), 0::bigint, 'El admin de sede no lee notificaciones');
select is((select count(*) from public.dispositivo_push), 0::bigint, 'El admin de sede no lee dispositivos');
select is((select count(*) from public.preferencia_notificacion), 0::bigint, 'El admin de sede no lee preferencias');
select results_eq($$ select titulo from public.aviso $$, $$ values ('Horarios') $$,
  'El admin de la sede A ve el aviso de toda la cadena y no el de la sede B');

select tests.como('entrenador@ejemplo.test');
select is((select count(*) from public.notificacion) + (select count(*) from public.dispositivo_push)
  + (select count(*) from public.preferencia_notificacion) + (select count(*) from public.aviso), 0::bigint,
  'El entrenador no lee nada de esto');

-- El superadmin tampoco (aunque tenga membresía de socio en la cadena de prueba).
select tests.como('super@ejemplo.test');
select is((select count(*) from public.dispositivo_push), 0::bigint, 'El superadmin no lee dispositivos de otros');
select is((select count(*) from public.aviso), 0::bigint, 'El superadmin no lee avisos de una cadena');

-- Otra cadena: nada.
select tests.como('otra@ejemplo.test');
select is((select count(*) from public.notificacion) + (select count(*) from public.aviso), 0::bigint,
  'Un socio de otra cadena no ve nada');

-- Escrituras directas: ninguna. Todo va por RPC.
select tests.como('ana@ejemplo.test');
select throws_ok($$ insert into public.dispositivo_push (usuario_id, gimnasio_id, expo_token, plataforma)
  values (tests.uid('ana'), 'e4200000-0000-4000-8000-000000000001', 'ExponentPushToken[x]', 'ios') $$,
  '42501', null, 'No se inserta un dispositivo a mano');
select throws_ok($$ update public.notificacion set leida_en = now() $$, '42501', null, 'No se actualiza una notificación a mano');
select throws_ok($$ insert into public.preferencia_notificacion (usuario_id, gimnasio_id)
  values (tests.uid('ana'), 'e4200000-0000-4000-8000-000000000001') $$, '42501', null, 'No se inserta una preferencia a mano');
select tests.como('jefe@ejemplo.test');
select throws_ok($$ insert into public.aviso (gimnasio_id, titulo, cuerpo)
  values ('e4200000-0000-4000-8000-000000000001', 'x', 'y') $$, '42501', null, 'No se inserta un aviso a mano');
select throws_ok($$ delete from public.aviso $$, '42501', null, 'No se borra un aviso');
select throws_ok($$ update public.aviso set titulo = 'otro' $$, '42501', null, 'No se edita un aviso enviado');

select * from finish();
rollback;
