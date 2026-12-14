-- C-28: spec analisis-de-comida-con-ia — cola de reintentos (design D8) y aviso al terminar (D9).
-- Un análisis se reclama antes de procesarlo (dos procesos no lo toman a la vez); los fallos
-- reintentables guardan la hora del próximo intento; terminar después de la cola crea una
-- notificación `analisis_ia` sin datos de la comida.
begin;
\ir _helpers.psql

select plan(27);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set f1 '''c2800000-0000-4000-8000-000000000101'''
\set f2 '''c2800000-0000-4000-8000-000000000102'''
\set f3 '''c2800000-0000-4000-8000-000000000103'''
\set f4 '''c2800000-0000-4000-8000-000000000104'''

select tests.id('socio.centro@ejemplo.test') as centro \gset

update public.gimnasio set ia_habilitada = true where id = :norte;
delete from public.consentimiento where tipo in ('registro_nutricional', 'fotos_ia') and usuario_id = :'centro';
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'centro', :norte, 'registro_nutricional', 'v-test'), (:'centro', :norte, 'fotos_ia', 'v-test');
insert into public.foto_comida (id, usuario_id, gimnasio_id)
values (:f1, :'centro', :norte), (:f2, :'centro', :norte), (:f3, :'centro', :norte);
delete from public.analisis_ia where usuario_id = :'centro';
delete from public.dispositivo_push where usuario_id = :'centro' and gimnasio_id = :norte;
insert into public.dispositivo_push (usuario_id, gimnasio_id, expo_token, plataforma)
values (:'centro', :norte, 'ExponentPushToken[c28-prueba]', 'android');

-- -----------------------------------------------------------------------------
-- Permisos
-- -----------------------------------------------------------------------------
select ok(has_function_privilege('service_role', 'public.reclamar_analisis_ia(uuid)', 'execute')
      and has_function_privilege('service_role', 'public.reclamar_analisis_ia_pendientes(integer)', 'execute')
      and has_function_privilege('service_role',
            'public.registrar_resultado_analisis_ia(uuid, public.estado_analisis_ia, text, jsonb, integer, integer, numeric, text, timestamptz)', 'execute'),
  'el servidor reclama y registra');
select ok(not has_function_privilege('authenticated', 'public.reclamar_analisis_ia(uuid)', 'execute')
      and not has_function_privilege('authenticated', 'public.reclamar_analisis_ia_pendientes(integer)', 'execute')
      and not has_function_privilege('authenticated',
            'public.registrar_resultado_analisis_ia(uuid, public.estado_analisis_ia, text, jsonb, integer, integer, numeric, text, timestamptz)', 'execute'),
  'el teléfono no');
select hasnt_function('public', 'registrar_resultado_analisis_ia',
  array['uuid', 'estado_analisis_ia', 'text', 'jsonb', 'integer', 'integer', 'numeric', 'text'],
  'la versión sin hora del próximo intento ya no existe');

-- -----------------------------------------------------------------------------
-- Reclamar un análisis
-- -----------------------------------------------------------------------------
set local role service_role;
select (public.reservar_analisis_ia(:'centro', :f1)).id as a1 \gset
select is(public.reclamar_analisis_ia(:'a1'), true, 'un análisis pendiente se puede reclamar');
select is(public.reclamar_analisis_ia(:'a1'), false, 'un segundo proceso no lo toma mientras está reclamado');
reset role;
update public.analisis_ia set reclamado_en = now() - interval '6 minutes' where id = :'a1';
set local role service_role;
select is(public.reclamar_analisis_ia(:'a1'), true, 'un reclamo de más de 5 minutos se considera muerto');

-- -----------------------------------------------------------------------------
-- Reintentando: hora del próximo intento obligatoria
-- -----------------------------------------------------------------------------
select throws_ok(
  format($$ select public.registrar_resultado_analisis_ia(%L, 'reintentando', 'simulado/simulado', null, 10, 0, 0, 'TIMEOUT', null) $$, :'a1'),
  'P0001', 'DATOS_INVALIDOS', 'reintentando sin hora del próximo intento se rechaza');
select throws_ok(
  format($$ select public.registrar_resultado_analisis_ia(%L, 'ok', 'simulado/simulado', '{}', 10, 0, 0, null, now()) $$, :'a1'),
  'P0001', 'DATOS_INVALIDOS', 'un estado final con hora del próximo intento se rechaza');

select public.registrar_resultado_analisis_ia(:'a1', 'reintentando', 'simulado/simulado', null, 1300, 0, 0.0002, 'TIMEOUT',
  now() + interval '1 minute');
select is((select estado::text || '/' || intentos || '/' || error_codigo || '/' || (reclamado_en is null)
             from public.analisis_ia where id = :'a1'),
  'reintentando/1/TIMEOUT/true', 'queda reintentando, con un intento, la causa y el reclamo liberado');
select is((select count(*)::integer from public.notificacion where usuario_id = :'centro' and tipo = 'analisis_ia'), 0,
  'pasar a la cola no avisa');

-- -----------------------------------------------------------------------------
-- La cola toma solo los vencidos
-- -----------------------------------------------------------------------------
select is_empty($$ select 1 from public.reclamar_analisis_ia_pendientes(10) $$,
  'antes de la hora del próximo intento no se toma');
reset role;
update public.analisis_ia set proximo_intento_en = now() - interval '1 second' where id = :'a1';
set local role service_role;
select results_eq($$ select id from public.reclamar_analisis_ia_pendientes(10) $$,
  format($$ values (%L::uuid) $$, :'a1'), 'vencido, se toma');
select is_empty($$ select 1 from public.reclamar_analisis_ia_pendientes(10) $$,
  'y queda reclamado: otra corrida no lo vuelve a tomar');

-- Un pendiente abandonado (la función murió antes de registrar) también vuelve a la cola.
select (public.reservar_analisis_ia(:'centro', :f2)).id as a2 \gset
select is_empty($$ select 1 from public.reclamar_analisis_ia_pendientes(10) $$,
  'un pendiente recién creado no es de la cola');
reset role;
update public.analisis_ia set creado_en = now() - interval '6 minutes' where id = :'a2';
set local role service_role;
select results_eq($$ select id from public.reclamar_analisis_ia_pendientes(10) $$,
  format($$ values (%L::uuid) $$, :'a2'), 'un pendiente abandonado hace más de 5 minutos se retoma');

-- -----------------------------------------------------------------------------
-- Terminar después de la cola avisa (D9); terminar en el primer intento no
-- -----------------------------------------------------------------------------
select public.registrar_resultado_analisis_ia(:'a1', 'ok', 'simulado/simulado', '{"version": 1}', 1400, 400, 0.0003, null, null);
select is((select estado::text || '/' || intentos || '/' || coalesce(error_codigo, '-') || '/' || (proximo_intento_en is null)
             from public.analisis_ia where id = :'a1'),
  'ok/2/-/true', 'ok con dos intentos, sin causa ni próxima hora');
select is((select tipo::text || '/' || push_estado::text from public.notificacion
            where usuario_id = :'centro' and analisis_id = :'a1'),
  'analisis_ia/pendiente', 'crea una notificación de análisis con push pendiente');

select public.registrar_resultado_analisis_ia(:'a2', 'ok', 'simulado/simulado', '{"version": 1}', 1300, 400, 0.0003, null, null);
select is((select count(*)::integer from public.notificacion where analisis_id = :'a2'), 0,
  'un análisis que terminó en el primer intento no avisa');

select (public.reservar_analisis_ia(:'centro', :f3)).id as a3 \gset
select public.registrar_resultado_analisis_ia(:'a3', 'reintentando', 'simulado/simulado', null, 0, 0, 0, 'SERVIDOR', now());
select public.registrar_resultado_analisis_ia(:'a3', 'reintentando', 'simulado/simulado', null, 0, 0, 0, 'SERVIDOR', now());
select public.registrar_resultado_analisis_ia(:'a3', 'error', 'simulado/simulado', null, 0, 0, 0, 'REINTENTOS_AGOTADOS', null);
select is((select estado::text || '/' || intentos || '/' || error_codigo from public.analisis_ia where id = :'a3'),
  'error/3/REINTENTOS_AGOTADOS', 'el tercer fallo termina en error');
select is((select count(*)::integer from public.notificacion where analisis_id = :'a3'), 1,
  'y también avisa');

-- La push sale sin datos de la comida, con el resultado del análisis.
select results_eq(
  format($$ select tipo, aviso_titulo, aviso_cuerpo, referencia_id, analisis_ok from public.push_pendientes(50)
             where referencia_id in (%L, %L) order by analisis_ok desc $$, :'a1', :'a3'),
  format($$ values ('analisis_ia'::text, null::text, null::text, %L::uuid, true), ('analisis_ia', null, null, %L::uuid, false) $$, :'a1', :'a3'),
  'push_pendientes trae el análisis, si salió bien y nada de la comida'
);

-- Sin dispositivo, la notificación queda pero la push se omite.
reset role;
delete from public.dispositivo_push where usuario_id = :'centro' and gimnasio_id = :norte;
insert into public.foto_comida (id, usuario_id, gimnasio_id) values (:f4, :'centro', :norte);
update public.analisis_ia set dia_cadena = dia_cadena - 1 where usuario_id = :'centro';
set local role service_role;
select (public.reservar_analisis_ia(:'centro', :f4)).id as a4 \gset
select public.registrar_resultado_analisis_ia(:'a4', 'reintentando', 'simulado/simulado', null, 0, 0, 0, 'RED', now());
select public.registrar_resultado_analisis_ia(:'a4', 'ok', 'simulado/simulado', '{"version": 1}', 0, 0, 0, null, null);
select is((select push_estado::text from public.notificacion where analisis_id = :'a4'), 'omitida',
  'sin dispositivo la push se omite');

-- -----------------------------------------------------------------------------
-- La bandeja de la app todavía no muestra los análisis (C-29)
-- -----------------------------------------------------------------------------
reset role;
select tests.como('socio.centro@ejemplo.test');
select is_empty(format($$ select 1 from public.mis_notificaciones(%L) where tipo = 'analisis_ia' $$, :norte),
  'mis_notificaciones no trae análisis todavía');
select is((select public.notificaciones_sin_leer(:norte)),
  (select count(*) from public.notificacion where usuario_id = :'centro' and gimnasio_id = :norte
      and tipo <> 'analisis_ia' and leida_en is null and creada_en >= now() - interval '60 days'),
  'ni los cuenta como no leídos');
select is_empty(
  format($$ select 1 from public.notificacion where analisis_id is not null and usuario_id <> %L $$, :'centro'),
  'el socio solo ve sus notificaciones');

-- -----------------------------------------------------------------------------
-- Tarea de pg_cron
-- -----------------------------------------------------------------------------
reset role;
select is((select schedule from cron.job where jobname = 'reintentar-analisis-ia'), '* * * * *',
  'pg_cron pide reintentos cada minuto');
select lives_ok($$ select privado.pedir_reintentos_ia() $$, 'sin secretos en Vault la tarea no hace nada y no falla');

select * from finish();
rollback;
