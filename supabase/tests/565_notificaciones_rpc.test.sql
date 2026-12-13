-- C-43: registro de dispositivos, preferencias, bandeja y push de comentarios (design D1, D3, D9).
begin;
\ir _helpers.psql
\ir _metricas.psql
\ir _notif.psql

select plan(24);

select tests.persona('jefe', :cadena, 'jefe_admin', 400);
select tests.persona('entrenador', :cadena, 'entrenador', 400, array[:sede_a]::uuid[]);
select tests.persona('ana', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.persona('beto', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.persona('ex', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.baja('ex', 5);

-- Registro de dispositivo
select tests.como('ana@ejemplo.test');
select lives_ok(format($$ select public.registrar_dispositivo(%L, 'ExponentPushToken[abc123def]', 'ios') $$, :cadena),
  'El socio registra su dispositivo');
select is((select count(*) from public.dispositivo_push), 1::bigint, 'Queda un dispositivo suyo');
select lives_ok(format($$ select public.registrar_dispositivo(%L, 'ExponentPushToken[abc123def]', 'ios') $$, :cadena),
  'Registrar de nuevo el mismo token no falla');
select is((select count(*) from public.dispositivo_push), 1::bigint, 'No se duplica');
select throws_ok(format($$ select public.registrar_dispositivo(%L, 'cualquier-cosa', 'ios') $$, :cadena),
  'P0001', 'DATOS_INVALIDOS', 'Un token con formato inválido se rechaza');
select throws_ok(format($$ select public.registrar_dispositivo(%L, 'ExponentPushToken[otro]', 'ios') $$, :nueva),
  'P0001', 'SIN_PERMISO', 'No se registra un dispositivo en una cadena donde no es miembro');
select tests.como('ex@ejemplo.test');
select throws_ok(format($$ select public.registrar_dispositivo(%L, 'ExponentPushToken[ex1234567]', 'ios') $$, :cadena),
  'P0001', 'SIN_PERMISO', 'Con la membresía de baja no se registra');

-- Mismo teléfono, otra cuenta: el token cambia de dueño.
select tests.como('beto@ejemplo.test');
select public.registrar_dispositivo(:cadena, 'ExponentPushToken[abc123def]', 'ios');
select is((select count(*) from public.dispositivo_push), 1::bigint, 'El token pasó a Beto');
select tests.como('ana@ejemplo.test');
select is((select count(*) from public.dispositivo_push), 0::bigint, 'Ana ya no lo tiene');

-- Baja del dispositivo al cerrar sesión: solo el propio.
select public.registrar_dispositivo(:cadena, 'ExponentPushToken[ana-uno-1]', 'android');
select public.quitar_dispositivo('ExponentPushToken[abc123def]');
select is((select count(*) from tests.dispositivos_de('beto')), 1::bigint, 'Quitar un token ajeno no lo borra');
select public.quitar_dispositivo('ExponentPushToken[ana-uno-1]');
select is((select count(*) from public.dispositivo_push), 0::bigint, 'Quita el propio');

-- Preferencias
select lives_ok(format($$ select public.guardar_preferencias_notificacion(%L, false, true, true) $$, :cadena),
  'Guarda sus preferencias');
select results_eq($$ select avisos, comentarios, resumen from public.preferencia_notificacion $$,
  $$ values (false, true, true) $$, 'Quedan como las eligió');
select lives_ok(format($$ select public.guardar_preferencias_notificacion(%L, true, false, true) $$, :cadena),
  'Las cambia');
select results_eq($$ select avisos, comentarios, resumen from public.preferencia_notificacion $$,
  $$ values (true, false, true) $$, 'Una sola fila por cadena');
select tests.como('jefe@ejemplo.test');
select throws_ok(format($$ select public.guardar_preferencias_notificacion(%L, true, true, true) $$, :nueva),
  'P0001', 'SIN_PERMISO', 'No guarda preferencias en una cadena ajena');

-- Push de un comentario del entrenador (design D3): sin el texto, y respeta la preferencia.
select tests.dispositivo('beto', :cadena);
select tests.dispositivo('ana', :cadena);
select tests.entreno('beto', :cadena, tests.dia(2) + time '10:00') as entreno_beto \gset
select tests.entreno('ana', :cadena, tests.dia(2) + time '11:00') as entreno_ana \gset
reset role;
insert into public.comentario (entrenamiento_id, autor_id, texto) values (:'entreno_beto', tests.uid('entrenador'), 'Muy bien esa sentadilla');
insert into public.comentario (entrenamiento_id, autor_id, texto) values (:'entreno_ana', tests.uid('entrenador'), 'Cuidá la espalda');
select is(tests.notifs('beto', 'comentario', 'pendiente'), 1::bigint, 'El comentario genera una push pendiente para Beto');
select is(tests.notifs('ana', 'comentario', 'omitida'), 1::bigint, 'Ana tiene los comentarios apagados: queda en la bandeja y la push se omite');
update public.comentario set texto = 'Muy bien la sentadilla' where entrenamiento_id = :'entreno_beto';
select is(tests.notifs('beto', 'comentario'), 1::bigint, 'Editar el comentario no crea otra notificación');

-- Bandeja
select tests.como('beto@ejemplo.test');
select results_eq($$ select tipo, autor_nombre, texto, leida_en is null from public.mis_notificaciones(
  'e4200000-0000-4000-8000-000000000001') $$,
  $$ values ('comentario', 'entrenador', 'Muy bien la sentadilla', true) $$,
  'La bandeja muestra el texto vigente del comentario y el entrenador');
select is(public.notificaciones_sin_leer(:cadena), 1::bigint, 'Cuenta una sin leer');
select public.marcar_notificacion_leida((select id from public.mis_notificaciones(:cadena) limit 1));
select is(public.notificaciones_sin_leer(:cadena), 0::bigint, 'Al abrirla queda leída');
select tests.como('ana@ejemplo.test');
select is((select count(*) from public.mis_notificaciones(:cadena)), 1::bigint, 'Con la push apagada la ve igual en la bandeja');
select throws_ok(format($$ select public.marcar_notificacion_leida(%L) $$,
  (select id from tests.notif_de('beto') limit 1)), 'P0001', 'SIN_PERMISO', 'No marca una notificación ajena');

select * from finish();
rollback;
