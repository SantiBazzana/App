-- C-41: spec logros y requisito "Una falla en desafíos no pierde un entrenamiento" (design D4, D5).
begin;
\ir _helpers.psql
\ir _desafios.psql

select plan(25);

\set reto  '''d5400000-0000-4000-8000-000000000001'''
\set reto2 '''d5400000-0000-4000-8000-000000000002'''
\set e1 '''e5400000-0000-4000-8000-000000000001'''
\set e2 '''e5400000-0000-4000-8000-000000000002'''
\set e3 '''e5400000-0000-4000-8000-000000000003'''
\set d1 '''e5400000-0000-4000-8000-000000000101'''
\set d2 '''e5400000-0000-4000-8000-000000000102'''
\set d3 '''e5400000-0000-4000-8000-000000000103'''
\set s1 '''e5400000-0000-4000-8000-000000000201'''
\set s2 '''e5400000-0000-4000-8000-000000000202'''
\set s3 '''e5400000-0000-4000-8000-000000000203'''

create function tests.logros(p_usuario uuid) returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(l.clave order by l.orden), '{}') from public.logro_usuario u join public.logro l on l.clave = u.logro
   where u.usuario_id = p_usuario;
$$;
grant execute on function tests.logros(uuid) to authenticated;

select tests.desafio(:reto, 'cantidad_entrenamientos', 2, 10, 10);
select tests.anotar(:reto, :'centro', 'La Topo');

-- Primer entrenamiento, por sincronización
select tests.como('socio.centro@ejemplo.test');
select public.sync_entrenamiento(tests.pedido(:e1, 1, jsonb_build_array(
  tests.ej(:d1, :banca, 1, jsonb_build_array(tests.serie(:s1, 1, 75, 5)))))) as r \gset
select is(:'r'::jsonb -> 'logrosNuevos', '["primer_entrenamiento"]'::jsonb,
  'El primer entrenamiento otorga su logro y la primera marca no es récord nuevo');
select public.sync_entrenamiento(tests.pedido(:e1, 1, jsonb_build_array(
  tests.ej(:d1, :banca, 1, jsonb_build_array(tests.serie(:s1, 1, 75, 5)))))) as r \gset
select is(:'r'::jsonb -> 'logrosNuevos', '["primer_entrenamiento"]'::jsonb, 'El reintento informa lo mismo');
select is(cardinality(tests.logros(:'centro')), 1, 'Sin duplicar');

-- Segundo: supera la marca y cumple el desafío
select public.sync_entrenamiento(tests.pedido(:e2, 1, jsonb_build_array(
  tests.ej(:d2, :banca, 1, jsonb_build_array(tests.serie(:s2, 1, 80, 5)))),
  jsonb_build_object('inicio', date_trunc('minute', now()) - interval '1 day', 'fin', date_trunc('minute', now()) - interval '23 hours'))) as r \gset
select is(:'r'::jsonb -> 'logrosNuevos', '["nuevo_record", "desafio_cumplido"]'::jsonb, 'Récord nuevo y desafío cumplido');
select is((select progreso from public.participacion_desafio where desafio_id = :reto), 2::numeric,
  'La sincronización actualiza el progreso');

-- Borrar no quita logros
select public.sync_entrenamiento(tests.pedido(:e2, 2, '[]'::jsonb, '{"borrado": true}'));
select is((select progreso from public.participacion_desafio where desafio_id = :reto), 1::numeric, 'Borrar baja el progreso');
select is(cardinality(tests.logros(:'centro')), 3, 'Los logros ganados se conservan');

-- Falla forzada en desafíos: el entrenamiento se guarda igual
reset role;
select pg_get_functiondef('privado.actualizar_desafios(uuid, uuid)'::regprocedure) as original \gset
create or replace function privado.actualizar_desafios(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql security definer set search_path = '' as $$ begin raise exception 'falla de prueba'; end; $$;
select tests.como('socio.centro@ejemplo.test');
select lives_ok(format($$ select public.sync_entrenamiento(tests.pedido(%L, 1, jsonb_build_array(
  tests.ej(%L, %L, 1, jsonb_build_array(tests.serie(%L, 1, 90, 3)))))) $$, :e3, :d3, :banca, :s3),
  'Una falla en desafíos no rompe la sincronización');
select is((select volumen_kg from public.entrenamiento where id = :e3), 270::numeric, 'El entrenamiento queda con su volumen');
select isnt_empty(format($$ select 1 from public.record_personal where entrenamiento_id = %L $$, :e3), 'Y con sus récords');

-- Métricas y umbrales
reset role;
:original;
select tests.entreno_hace(:'snorte', g) from generate_series(1, 9) g;
select privado.otorgar_logros(:'snorte', :norte, null);
select is(tests.logros(:'snorte'), array['primer_entrenamiento'], '9 entrenamientos: todavía no los 10 (mismo peso: sin récord)');
select tests.entreno_hace(:'snorte', 10);
select privado.otorgar_logros(:'snorte', :norte, null);
select ok('sesiones_10' = any (tests.logros(:'snorte')), 'El décimo otorga "10 entrenamientos"');
select ok(not 'racha_4' = any (tests.logros(:'snorte')), '10 días seguidos no son 4 semanas');
select tests.entreno_hace(:'snorte', g * 7) from generate_series(2, 5) g;
select privado.otorgar_logros(:'snorte', :norte, null);
select ok('racha_4' = any (tests.logros(:'snorte')), '4 semanas seguidas');

-- Pantalla Logros y marcar vistos
select tests.como('socio.norte@ejemplo.test');
select is((select count(*)::integer from public.mis_logros(:norte)), 10, 'mis_logros devuelve todo el catálogo');
select results_eq(
  format($$ select avance, obtenido_en is not null from public.mis_logros(%L) where clave in ('sesiones_10', 'sesiones_50') order by orden $$, :norte),
  $$ values (10::numeric, true), (14::numeric, false) $$, 'Avance hacia los que faltan, topeado en el umbral');
select public.marcar_logros_vistos(:norte, array['sesiones_10']);
select results_eq(
  format($$ select clave from public.mis_logros(%L) where obtenido_en is not null and visto_en is null order by orden $$, :norte),
  $$ values ('primer_entrenamiento'), ('racha_4') $$, 'Marca vistos solo los pedidos');

-- Privacidad y cadenas
select tests.como('jefe.norte@ejemplo.test');
select is((select count(*)::integer from public.logro_usuario), 0, 'El Jefe no lee logros ajenos');
select tests.como('superadmin@ejemplo.test');
select is((select count(*)::integer from public.logro_usuario), 0, 'El superadmin tampoco');
select tests.como('socio.sur@ejemplo.test');
select throws_ok(format($$ select * from public.mis_logros(%L) $$, :norte), 'P0001', 'SIN_PERMISO', 'Ni otra cadena');
reset role;
select tests.entreno_hace(:'dos', 2);
select privado.otorgar_logros(:'dos', :norte, null);
select tests.como('socio.dos.cadenas@ejemplo.test');
select is((select count(*)::integer from public.mis_logros(:sur) where obtenido_en is not null), 0, 'Logros por cadena');
select is((select count(*)::integer from public.mis_logros(:norte) where obtenido_en is not null), 1, 'En Norte sí lo ve');

-- Desafío cumplido al sumarse
reset role;
select tests.desafio(:reto2, 'cantidad_entrenamientos', 1, 10, 10);
select tests.como('socio.dos.cadenas@ejemplo.test');
select public.participar_en_desafio(:reto2, 'Dos');
select ok('desafio_cumplido' = any (tests.logros(:'dos')), 'Llega al objetivo al sumarse');

-- Historial anterior: es el mismo otorgamiento, sin entrenamiento
reset role;
select tests.entreno_hace(:'ssur', g, '{"gimnasio": "b0000000-0000-4000-8000-000000000002"}') from generate_series(1, 60) g;
select privado.otorgar_logros(:'ssur', :sur, null);
select ok(tests.logros(:'ssur') @> array['primer_entrenamiento', 'sesiones_10', 'sesiones_50'], '60 entrenamientos: los tres');
select ok(not 'sesiones_100' = any (tests.logros(:'ssur')), 'Pero no el de 100');

select * from finish();
rollback;
