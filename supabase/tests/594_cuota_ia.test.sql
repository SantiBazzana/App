-- C-27: spec fotos-de-comida-con-ia — cuota diaria y registro de cada análisis (design D2, D3, D4).
-- Tope fijo de 3 por socio, cadena y día; el día es el de la cadena; los errores devuelven el
-- lugar; los reintentos no consumen; solo el servidor reserva y registra.
begin;
\ir _helpers.psql

select plan(33);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set f1 '''c2700000-0000-4000-8000-000000000301'''
\set f2 '''c2700000-0000-4000-8000-000000000302'''
\set f3 '''c2700000-0000-4000-8000-000000000303'''
\set f4 '''c2700000-0000-4000-8000-000000000304'''
\set f5 '''c2700000-0000-4000-8000-000000000305'''
\set d_n1 '''c2700000-0000-4000-8000-000000000311'''
\set d_n2 '''c2700000-0000-4000-8000-000000000312'''
\set d_n3 '''c2700000-0000-4000-8000-000000000313'''
\set d_n4 '''c2700000-0000-4000-8000-000000000314'''
\set d_s1 '''c2700000-0000-4000-8000-000000000321'''
\set s_aj '''c2700000-0000-4000-8000-000000000331'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.norte@ejemplo.test') as sabrina \gset
select tests.id('socio.dos.cadenas@ejemplo.test') as dos \gset

update public.gimnasio set ia_habilitada = true where id in (:norte, :sur);
delete from public.consentimiento where tipo in ('registro_nutricional', 'fotos_ia');
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
select u, g, t, 'v-test'
  from (values (:'centro'::uuid), (:'sabrina'::uuid)) a(u)
  cross join (values (:norte::uuid)) b(g)
  cross join (values ('registro_nutricional'::public.tipo_consentimiento), ('fotos_ia'::public.tipo_consentimiento)) c(t);
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
select :'dos', g, t, 'v-test'
  from (values (:norte::uuid), (:sur::uuid)) b(g)
  cross join (values ('registro_nutricional'::public.tipo_consentimiento), ('fotos_ia'::public.tipo_consentimiento)) c(t);
insert into public.foto_comida (id, usuario_id, gimnasio_id)
values (:f1, :'centro', :norte), (:f2, :'centro', :norte), (:f3, :'centro', :norte), (:f4, :'centro', :norte),
       (:f5, :'centro', :norte), (:d_n1, :'dos', :norte), (:d_n2, :'dos', :norte), (:d_n3, :'dos', :norte),
       (:d_n4, :'dos', :norte), (:d_s1, :'dos', :sur), (:s_aj, :'sabrina', :norte);

-- -----------------------------------------------------------------------------
-- Tope, día de la cadena y quién puede ejecutar
-- -----------------------------------------------------------------------------
select is(privado.analisis_ia_por_socio_dia(), 3, 'el tope fijo es 3');
select is(privado.dia_cadena(:norte, timestamptz '2026-12-14 02:30:00+00'), date '2026-12-13',
  'a las 02:30 UTC todavía es el día anterior en Buenos Aires');
select is(privado.dia_cadena(:norte, timestamptz '2026-12-14 03:10:00+00'), date '2026-12-14',
  'a las 03:10 UTC ya es el día siguiente en Buenos Aires');
update public.gimnasio set zona_horaria = 'Asia/Tokyo' where id = :norte;
select is(privado.dia_cadena(:norte, timestamptz '2026-12-14 02:30:00+00'), date '2026-12-14',
  'el día sigue la zona horaria de la cadena');
update public.gimnasio set zona_horaria = 'America/Argentina/Buenos_Aires' where id = :norte;

select ok(has_function_privilege('service_role', 'public.reservar_analisis_ia(uuid, uuid)', 'execute')
      and has_function_privilege('service_role', 'public.registrar_resultado_analisis_ia(uuid, public.estado_analisis_ia, text, jsonb, integer, integer, numeric, text, timestamptz)', 'execute'),
  'el servidor puede reservar y registrar');
select ok(not has_function_privilege('authenticated', 'public.reservar_analisis_ia(uuid, uuid)', 'execute')
      and not has_function_privilege('anon', 'public.reservar_analisis_ia(uuid, uuid)', 'execute')
      and not has_function_privilege('authenticated', 'public.registrar_resultado_analisis_ia(uuid, public.estado_analisis_ia, text, jsonb, integer, integer, numeric, text, timestamptz)', 'execute'),
  'el teléfono no puede reservar ni registrar');

-- -----------------------------------------------------------------------------
-- Reserva y tope (como el servidor)
-- -----------------------------------------------------------------------------
reset role;
select privado.dia_cadena(:norte) as hoy \gset
set local role service_role;
select (public.reservar_analisis_ia(:'centro', :f1)).id as a1 \gset
select (public.reservar_analisis_ia(:'centro', :f2)).id as a2 \gset
select is((select estado::text || '/' || intentos from public.analisis_ia where id = :'a1'), 'pendiente/0', 'la reserva queda pendiente, sin intentos');
select is((select dia_cadena from public.analisis_ia where id = :'a1'), :'hoy'::date, 'guarda el día de la cadena');
select is((public.reservar_analisis_ia(:'centro', :f1)).id, :'a1'::uuid, 'pedir otra vez la misma foto devuelve el mismo análisis');
select is((select count(*)::integer from public.analisis_ia where usuario_id = :'centro'), 2, 'y no consume otro lugar');
select (public.reservar_analisis_ia(:'centro', :f3)).id as a3 \gset
select throws_ok(format($$ select public.reservar_analisis_ia(%L, %L) $$, :'centro', :f4),
  'P0001', 'CUOTA_AGOTADA', 'el cuarto análisis del día se rechaza');

-- Un error devuelve el lugar.
select public.registrar_resultado_analisis_ia(:'a2', 'error', 'modelo-de-prueba', null, 1300, 0, 0.0002, 'MODELO_NO_RESPONDE', null);
select lives_ok(format($$ select public.reservar_analisis_ia(%L, %L) $$, :'centro', :f4),
  'un análisis terminado en error no cuenta para la cuota');
select throws_ok(format($$ select public.reservar_analisis_ia(%L, %L) $$, :'centro', :f5),
  'P0001', 'CUOTA_AGOTADA', 'con 3 vigentes vuelve a rechazar');

-- Un análisis de ayer no cuenta.
update public.analisis_ia set dia_cadena = dia_cadena - 1 where id = :'a1';
select lives_ok(format($$ select public.reservar_analisis_ia(%L, %L) $$, :'centro', :f5),
  'los análisis de días anteriores no cuentan');

-- Cuota por cadena: la persona de dos cadenas tiene 3 en cada una.
select public.reservar_analisis_ia(:'dos', :d_n1);
select public.reservar_analisis_ia(:'dos', :d_n2);
select public.reservar_analisis_ia(:'dos', :d_n3);
select throws_ok(format($$ select public.reservar_analisis_ia(%L, %L) $$, :'dos', :d_n4),
  'P0001', 'CUOTA_AGOTADA', 'agota la cuota en Norte');
select lives_ok(format($$ select public.reservar_analisis_ia(%L, %L) $$, :'dos', :d_s1),
  'pero en Sur tiene la suya');

-- -----------------------------------------------------------------------------
-- Rechazos con código
-- -----------------------------------------------------------------------------
select throws_ok(format($$ select public.reservar_analisis_ia(%L, %L) $$, :'centro', :s_aj),
  'P0001', 'FOTO_AJENA', 'no analiza la foto de otra persona');
select throws_ok(format($$ select public.reservar_analisis_ia(%L, %L) $$, :'centro', 'c2700000-0000-4000-8000-0000000003ff'),
  'P0001', 'FOTO_AJENA', 'no analiza una foto que no existe');
reset role;
update public.gimnasio set ia_habilitada = false where id = :norte;
set local role service_role;
select throws_ok(format($$ select public.reservar_analisis_ia(%L, %L) $$, :'sabrina', :s_aj),
  'P0001', 'IA_DESHABILITADA', 'con la IA apagada se rechaza');
reset role;
update public.gimnasio set ia_habilitada = true, estado = 'suspendido' where id = :norte;
set local role service_role;
select throws_ok(format($$ select public.reservar_analisis_ia(%L, %L) $$, :'sabrina', :s_aj),
  'P0001', 'CADENA_INACTIVA', 'con la cadena suspendida se rechaza');
reset role;
update public.gimnasio set estado = 'activo' where id = :norte;
update public.consentimiento set retirado_en = now() where usuario_id = :'sabrina' and tipo = 'fotos_ia';
set local role service_role;
select throws_ok(format($$ select public.reservar_analisis_ia(%L, %L) $$, :'sabrina', :s_aj),
  'P0001', 'SIN_CONSENTIMIENTO', 'sin fotos_ia se rechaza');
reset role;
update public.consentimiento set retirado_en = now() where usuario_id = :'sabrina' and tipo = 'registro_nutricional';
set local role service_role;
select throws_ok(format($$ select public.reservar_analisis_ia(%L, %L) $$, :'sabrina', :s_aj),
  'P0001', 'SIN_CONSENTIMIENTO', 'sin registro_nutricional se rechaza');

-- -----------------------------------------------------------------------------
-- Registro del resultado: transiciones, intentos y costo acumulado
-- -----------------------------------------------------------------------------
select public.registrar_resultado_analisis_ia(:'a3', 'reintentando', 'modelo-de-prueba', null, 1300, 0, 0.0002, 'TIMEOUT', now());
select is((select estado::text || '/' || intentos || '/' || tokens_entrada || '/' || costo_estimado_usd from public.analisis_ia where id = :'a3'),
  'reintentando/1/1300/0.000200', 'el primer intento fallido deja reintentando con sus tokens y costo');
select public.registrar_resultado_analisis_ia(:'a3', 'ok', 'modelo-de-prueba', '{"items": []}', 1300, 500, 0.0004, null, null);
select is((select estado::text || '/' || intentos || '/' || tokens_entrada || '/' || tokens_salida || '/' || costo_estimado_usd
           from public.analisis_ia where id = :'a3'),
  'ok/2/2600/500/0.000600', 'el segundo intento suma intentos, tokens y costo');
select is((select respuesta_json from public.analisis_ia where id = :'a3'), '{"items": []}'::jsonb, 'guarda la respuesta');
select throws_ok(format($$ select public.registrar_resultado_analisis_ia(%L, 'error', 'm', null, 0, 0, 0, 'X', null) $$, :'a3'),
  'P0001', 'ANALISIS_FINAL', 'un análisis terminado no cambia');
select throws_ok(format($$ select public.registrar_resultado_analisis_ia(%L, 'pendiente', 'm', null, 0, 0, 0, null, null) $$, :'a1'),
  'P0001', 'ESTADO_INVALIDO', 'el resultado no puede ser pendiente');

-- Máximo 3 intentos.
select public.registrar_resultado_analisis_ia(:'a1', 'reintentando', 'm', null, 100, 0, 0.0001, 'TIMEOUT', now());
select public.registrar_resultado_analisis_ia(:'a1', 'reintentando', 'm', null, 100, 0, 0.0001, 'TIMEOUT', now());
select public.registrar_resultado_analisis_ia(:'a1', 'reintentando', 'm', null, 100, 0, 0.0001, 'TIMEOUT', now());
select throws_ok(format($$ select public.registrar_resultado_analisis_ia(%L, 'ok', 'm', null, 100, 0, 0.0001, null, null) $$, :'a1'),
  'P0001', 'INTENTOS_AGOTADOS', 'no hay un cuarto intento');

-- -----------------------------------------------------------------------------
-- Cuota visible para la app
-- -----------------------------------------------------------------------------
reset role;
select tests.como('socio.dos.cadenas@ejemplo.test');
select is((select habilitada || '/' || tope || '/' || usados || '/' || restantes from public.mi_cuota_ia(:sur)),
  'true/3/1/2', 'la persona de dos cadenas ve su cuota de Sur: 1 usado de 3');
select tests.como('socio.centro@ejemplo.test');
select is((select habilitada || '/' || tope || '/' || usados || '/' || restantes from public.mi_cuota_ia(:norte)),
  'true/3/3/0', 'el socio con la cuota agotada ve 0 restantes');
select tests.como('socio.norte@ejemplo.test');
select is((select habilitada || '/' || restantes from public.mi_cuota_ia(:norte)),
  'false/0', 'sin consentimientos no tiene análisis disponibles');
reset role;
update public.gimnasio set ia_habilitada = false where id = :sur;
select tests.como('socio.dos.cadenas@ejemplo.test');
select is((select habilitada || '/' || restantes from public.mi_cuota_ia(:sur)),
  'false/0', 'con la IA apagada no tiene análisis disponibles');
select tests.anonimo();
select throws_ok($$ select * from public.mi_cuota_ia('b0000000-0000-4000-8000-000000000001') $$,
  '42501', null, 'el anónimo no consulta la cuota');

select * from finish();
rollback;
