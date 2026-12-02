-- C-14: spec entrenamientos-y-sincronizacion — récords personales recalculados por el
-- servidor: por tipo de ejercicio, calentamiento excluido, más de 12 repeticiones, empate,
-- recálculo al borrar o corregir, y récords nuevos en la respuesta (D7).
begin;
\ir _helpers.psql

select plan(17);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set banca      '''f1000000-0000-4000-8000-000000000001'''
\set sentadilla '''f1000000-0000-4000-8000-000000000002'''
\set plancha    '''f1000000-0000-4000-8000-000000000007'''
\set curl       '''f1000000-0000-4000-8000-000000000008'''
\set ea '''e1450000-0000-4000-8000-000000000001'''
\set eb '''e1450000-0000-4000-8000-000000000002'''
\set ec '''e1450000-0000-4000-8000-000000000003'''
\set ed '''e1450000-0000-4000-8000-000000000004'''
\set sa '''e1450000-0000-4000-8000-000000000201'''
\set sb '''e1450000-0000-4000-8000-000000000202'''
\set sc '''e1450000-0000-4000-8000-000000000203'''
\set sd '''e1450000-0000-4000-8000-000000000204'''

select tests.id('socio.centro@ejemplo.test') as centro \gset

create function tests.record(p_ejercicio uuid, p_tipo text) returns numeric
language sql security definer set search_path = '' as $$
  select valor from public.record_personal
   where usuario_id = tests.id('socio.centro@ejemplo.test') and gimnasio_id = 'b0000000-0000-4000-8000-000000000001'
     and ejercicio_id = p_ejercicio and tipo_record = p_tipo::public.tipo_record;
$$;
create function tests.serie_del_record(p_ejercicio uuid, p_tipo text) returns uuid
language sql security definer set search_path = '' as $$
  select serie_id from public.record_personal
   where usuario_id = tests.id('socio.centro@ejemplo.test') and ejercicio_id = p_ejercicio
     and tipo_record = p_tipo::public.tipo_record;
$$;
grant execute on function tests.record(uuid, text), tests.serie_del_record(uuid, text) to authenticated;

-- Sin los entrenamientos del seed: los récords salen solo de este test.
delete from public.entrenamiento;

select tests.como('socio.centro@ejemplo.test');

-- Entrenamiento A (hace 4 días): press de banca 75 × 5, con un calentamiento de 100 × 5 que no cuenta.
select public.sync_entrenamiento(tests.pedido(:ea, 1, jsonb_build_array(
  tests.ej(gen_random_uuid(), :banca, 1, jsonb_build_array(
    tests.serie(gen_random_uuid(), 1, 100, 5, '{"tipoSerie": "calentamiento"}'),
    tests.serie(:sa, 2, 75, 5)))))
  || jsonb_build_object('inicio', now() - interval '4 days', 'fin', now() - interval '4 days' + interval '1 hour')) as r \gset
select is(tests.record(:banca, 'mayor_peso'), 75::numeric, 'Récord de mayor peso: 75 kg (el calentamiento no cuenta)');
select is(tests.record(:banca, 'mejor_1rm'), 87.5::numeric, '1RM estimado con Epley: 87,5 kg');
select is(tests.record(:banca, 'mayor_volumen_serie'), 375::numeric, 'Mayor volumen en una serie: 375 kg');

-- Requirement: Nuevo récord de peso (entrenamiento B, hace 3 días: 80 × 5)
select public.sync_entrenamiento(tests.pedido(:eb, 1, jsonb_build_array(
  tests.ej(gen_random_uuid(), :banca, 1, jsonb_build_array(tests.serie(:sb, 1, 80, 5)))))
  || jsonb_build_object('inicio', now() - interval '3 days', 'fin', now() - interval '3 days' + interval '1 hour')) as r \gset
select is(tests.record(:banca, 'mayor_peso'), 80::numeric, 'El récord de mayor peso pasa a 80 kg');
select ok(
  exists (select 1 from jsonb_array_elements(:'r'::jsonb -> 'recordsNuevos') x
           where x ->> 'tipoRecord' = 'mayor_peso' and (x ->> 'valor')::numeric = 80 and (x ->> 'ejercicioId')::uuid = :banca),
  'La respuesta lo informa como récord nuevo');
select is(tests.serie_del_record(:banca, 'mayor_peso'), :sb::uuid, 'El récord guarda la serie que lo logró');

-- Empate: el récord sigue siendo el más antiguo (sentadilla 100 × 3 en C y en D)
select public.sync_entrenamiento(tests.pedido(:ec, 1, jsonb_build_array(
  tests.ej(gen_random_uuid(), :sentadilla, 1, jsonb_build_array(tests.serie(:sc, 1, 100, 3)))))
  || jsonb_build_object('inicio', now() - interval '2 days', 'fin', now() - interval '2 days' + interval '1 hour')) as r \gset
select public.sync_entrenamiento(tests.pedido(:ed, 1, jsonb_build_array(
  tests.ej(gen_random_uuid(), :sentadilla, 1, jsonb_build_array(
    tests.serie(:sd, 1, 100, 3, jsonb_build_object('completadaEn', now() - interval '1 day'))))))
  || jsonb_build_object('inicio', now() - interval '1 day', 'fin', now() - interval '1 day' + interval '1 hour')) as r \gset
select is(tests.serie_del_record(:sentadilla, 'mayor_peso'), :sc::uuid, 'Empate: el récord sigue siendo el más antiguo');
select is(jsonb_array_length(:'r'::jsonb -> 'recordsNuevos'), 0, 'Empate: no informa récords nuevos');

-- Más de 12 repeticiones
select public.sync_entrenamiento(tests.pedido(gen_random_uuid(), 1, jsonb_build_array(
  tests.ej(gen_random_uuid(), :curl, 1, jsonb_build_array(tests.serie(gen_random_uuid(), 1, 50, 15)))),
  '{"dispositivoId": "telefono-2"}')) as r \gset
select is(tests.record(:curl, 'mejor_1rm'), null::numeric, 'Más de 12 repeticiones: sin récord de 1RM estimado');
select is(tests.record(:curl, 'mas_reps'), 15::numeric, 'Más de 12 repeticiones: cuenta para más repeticiones');

-- Requirement: Plancha más larga
select public.sync_entrenamiento(tests.pedido(gen_random_uuid(), 1, jsonb_build_array(
  tests.ej(gen_random_uuid(), :plancha, 1, jsonb_build_array(tests.serie(gen_random_uuid(), 1, null, null, '{"duracionS": 60}')))),
  '{"dispositivoId": "telefono-3"}')) as r \gset
select is(tests.record(:plancha, 'mayor_duracion'), 60::numeric, 'Plancha: récord de 60 segundos');
select public.sync_entrenamiento(tests.pedido(gen_random_uuid(), 1, jsonb_build_array(
  tests.ej(gen_random_uuid(), :plancha, 1, jsonb_build_array(tests.serie(gen_random_uuid(), 1, null, null, '{"duracionS": 75}')))),
  '{"dispositivoId": "telefono-4"}')) as r \gset
select is(tests.record(:plancha, 'mayor_duracion'), 75::numeric, 'Plancha más larga: el récord pasa a 75 segundos');
select is(tests.record(:plancha, 'mayor_peso'), null::numeric, 'Plancha: sin récord de peso');

-- Requirement: Borrar un entrenamiento — el récord vuelve al anterior
select public.sync_entrenamiento(tests.pedido(:eb, 2, '[]', '{"borrado": true}')
  || jsonb_build_object('inicio', now() - interval '3 days', 'fin', now() - interval '3 days' + interval '1 hour')) as r \gset
select is(tests.record(:banca, 'mayor_peso'), 75::numeric, 'Borrado el entrenamiento de 80 kg, el récord pasa a 75 kg');

-- Corregir una serie también recalcula
select public.sync_entrenamiento(tests.pedido(:ea, 2, jsonb_build_array(
  tests.ej(gen_random_uuid(), :banca, 1, jsonb_build_array(tests.serie(:sa, 1, 70, 5)))))
  || jsonb_build_object('inicio', now() - interval '4 days', 'fin', now() - interval '4 days' + interval '1 hour')) as r \gset
select is(tests.record(:banca, 'mayor_peso'), 70::numeric, 'Corregida la serie a 70 kg, el récord se recalcula');

-- Los récords son del socio en la cadena
select is((select count(*)::integer from public.record_personal where usuario_id <> tests.id('socio.centro@ejemplo.test')), 0,
  'El socio solo ve sus récords');
select ok((select count(*) from public.record_personal) > 0, 'El socio ve sus récords');

select * from finish();
rollback;
