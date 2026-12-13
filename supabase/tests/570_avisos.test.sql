-- C-43: avisos del gimnasio — segmentos, alcance por rol, límite diario e historial (design D4; spec avisos-del-gimnasio).
begin;
\ir _helpers.psql
\ir _metricas.psql
\ir _notif.psql

select plan(28);

select tests.persona('jefe', :cadena, 'jefe_admin', 400);
select tests.persona('admin.a', :cadena, 'admin_sede', 400, array[:sede_a]::uuid[]);
select tests.persona('admin.b', :cadena, 'admin_sede', 400, array[:sede_b]::uuid[]);
select tests.persona('entrenador', :cadena, 'entrenador', 400, array[:sede_a]::uuid[]);
-- Sede A: dos socios al día y uno en riesgo (20 días); sede B: uno al día y uno en riesgo; uno de baja.
select tests.persona('a1', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.entreno('a1', :cadena, tests.dia(1) + time '10:00');
select tests.persona('a2', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.entreno('a2', :cadena, tests.dia(2) + time '10:00');
select tests.persona('ar', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.entreno('ar', :cadena, tests.dia(20) + time '10:00');
select tests.persona('b1', :cadena, 'socio', 100, array[:sede_b]::uuid[]);
select tests.entreno('b1', :cadena, tests.dia(1) + time '10:00');
select tests.persona('br', :cadena, 'socio', 100, array[:sede_b]::uuid[]);
select tests.entreno('br', :cadena, tests.dia(30) + time '10:00');
select tests.persona('baja', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.baja('baja', 3);
select tests.persona('otra', :nueva, 'socio', 100, array[:sede_n]::uuid[]);
-- Dispositivos: a1 tiene uno; a2 no tiene; ar tiene y apagó los avisos.
select tests.dispositivo('a1', :cadena);
select tests.dispositivo('ar', :cadena);
insert into public.preferencia_notificacion (usuario_id, gimnasio_id, avisos) values (tests.uid('ar'), :cadena, false);

-- Alcance (cuántos lo recibirían)
select tests.como('jefe@ejemplo.test');
select is(public.alcance_de_aviso(:cadena, null, false), 5, 'Toda la cadena: los 5 socios activos, no el de baja ni los de otra cadena');
select is(public.alcance_de_aviso(:cadena, :sede_a, false), 3, 'La sede A tiene 3 socios activos');
select is(public.alcance_de_aviso(:cadena, null, true), 2, 'En riesgo en toda la cadena: 2');
select is(public.alcance_de_aviso(:cadena, :sede_b, true), 1, 'En riesgo en la sede B: 1');
select tests.como('admin.a@ejemplo.test');
select is(public.alcance_de_aviso(:cadena, :sede_a, false), 3, 'El admin de la sede A cuenta los de su sede');
select throws_ok(format($$ select public.alcance_de_aviso(%L, null, false) $$, :cadena), 'P0001', 'SIN_PERMISO',
  'El admin de sede no manda a toda la cadena');
select throws_ok(format($$ select public.crear_aviso(%L, null, false, 'Hola', 'Todos') $$, :cadena), 'P0001', 'SIN_PERMISO',
  'El admin de sede no crea un aviso para toda la cadena');
select throws_ok(format($$ select public.crear_aviso(%L, %L, false, 'Hola', 'B') $$, :cadena, :sede_b), 'P0001', 'SIN_PERMISO',
  'El admin de la sede A no manda a la sede B');
select tests.como('entrenador@ejemplo.test');
select throws_ok(format($$ select public.crear_aviso(%L, %L, false, 'Hola', 'A') $$, :cadena, :sede_a), 'P0001', 'SIN_PERMISO',
  'El entrenador no manda avisos');
select tests.como('a1@ejemplo.test');
select throws_ok(format($$ select public.crear_aviso(%L, %L, false, 'Hola', 'A') $$, :cadena, :sede_a), 'P0001', 'SIN_PERMISO',
  'El socio no manda avisos');
select tests.como('otra@ejemplo.test');
select throws_ok(format($$ select public.alcance_de_aviso(%L, null, false) $$, :cadena), 'P0001', 'SIN_PERMISO',
  'Un socio de otra cadena no consulta el alcance');

-- Crear
select tests.como('jefe@ejemplo.test');
select results_eq(format($$ select (x ->> 'destinatarios')::int from public.crear_aviso(%L, null, true, 'Te extrañamos', 'Volvé cuando puedas') x $$, :cadena),
  $$ values (2) $$, 'El aviso a los socios en riesgo llega a 2');
select is(tests.notifs('ar', 'aviso'), 1::bigint, 'El socio en riesgo A tiene su notificación');
select is(tests.notifs('br', 'aviso'), 1::bigint, 'El socio en riesgo B también');
select is(tests.notifs('a1', 'aviso'), 0::bigint, 'Quien entrena al día no la recibe');
select is(tests.notifs('ar', 'aviso', 'omitida'), 1::bigint, 'Con los avisos apagados la push se omite');
select is(tests.notifs('br', 'aviso', 'omitida'), 1::bigint, 'Sin dispositivo la push se omite');
select public.crear_aviso(:cadena, :sede_a, false, 'Clase', 'Sábado a las 10');
select is(tests.notifs('a1', 'aviso', 'pendiente'), 1::bigint, 'Con dispositivo y avisos encendidos queda pendiente');
select is(tests.notifs('b1', 'aviso'), 0::bigint, 'La sede B no recibió el de la sede A');

-- Validaciones
select throws_ok(format($$ select public.crear_aviso(%L, null, false, %L, 'x') $$, :cadena, repeat('t', 61)), 'P0001', 'DATOS_INVALIDOS',
  'Un título de 61 caracteres se rechaza');
select throws_ok(format($$ select public.crear_aviso(%L, null, false, 'x', %L) $$, :cadena, repeat('c', 301)), 'P0001', 'DATOS_INVALIDOS',
  'Un texto de 301 caracteres se rechaza');
select throws_ok(format($$ select public.crear_aviso(%L, null, false, '  ', 'x') $$, :cadena), 'P0001', 'DATOS_INVALIDOS',
  'Un título vacío se rechaza');
select throws_ok(format($$ select public.crear_aviso(%L, %L, true, 'x', 'y') $$, :nueva, :sede_n), 'P0001', 'SIN_PERMISO',
  'El Jefe de una cadena no manda a otra');

-- Historial y límite diario
select results_eq(format($$ select titulo, destinatarios from public.avisos_del_panel(%L) order by titulo $$, :cadena),
  $$ values ('Clase', 3), ('Te extrañamos', 2) $$, 'El historial trae título y cantidad, sin quiénes');
select is(public.avisos_restantes_hoy(:cadena), 3, 'Quedan 3 de 5');
select public.crear_aviso(:cadena, null, false, 'Tres', 'x');
select public.crear_aviso(:cadena, null, false, 'Cuatro', 'x');
select public.crear_aviso(:cadena, null, false, 'Cinco', 'x');
select throws_ok(format($$ select public.crear_aviso(%L, null, false, 'Seis', 'x') $$, :cadena), 'P0001', 'LIMITE_DIARIO',
  'El sexto aviso del día se rechaza');
select tests.como('admin.b@ejemplo.test');
select is((select count(*) from public.avisos_del_panel(:cadena) where titulo in ('Clase')), 0::bigint,
  'El admin de la sede B no ve en el historial el aviso de la sede A');
select is((select count(*) from public.avisos_del_panel(:cadena) where titulo = 'Cinco'), 1::bigint,
  'Sí ve los de toda la cadena');

select * from finish();
rollback;
