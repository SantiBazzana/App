-- C-15: spec entrenamientos-y-sincronizacion — últimas series por ejercicio (design D11), para la
-- columna "Anterior" de un teléfono nuevo: la sesión terminada más reciente, sin calentamientos, sin
-- series sin completar o borradas, sin entrenamientos borrados o en curso, solo lo propio y de la cadena.
begin;
\ir _helpers.psql

select plan(9);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set banca      '''f1000000-0000-4000-8000-000000000001'''
\set sentadilla '''f1000000-0000-4000-8000-000000000002'''
\set curl       '''f1000000-0000-4000-8000-000000000008'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.dos.cadenas@ejemplo.test') as dolores \gset

delete from public.entrenamiento;

-- Como postgres: los datos de prueba.
insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, fin, version, borrado_en)
values
  ('e1500000-0000-4000-8000-000000000001', :'centro', :norte, 't1', 'Hace 3 días', now() - interval '3 days', now() - interval '3 days', 1, null),
  ('e1500000-0000-4000-8000-000000000002', :'centro', :norte, 't2', 'Ayer',        now() - interval '1 day',  now() - interval '1 day',  1, null),
  ('e1500000-0000-4000-8000-000000000003', :'centro', :norte, 't3', 'Borrado',     now() - interval '2 hours', now() - interval '1 hour', 1, now()),
  ('e1500000-0000-4000-8000-000000000004', :'centro', :norte, 't4', 'En curso',    now() - interval '10 minutes', null, 1, null),
  ('e1500000-0000-4000-8000-000000000005', :'dolores', :norte, 't5', 'De Dolores', now() - interval '1 hour', now(), 1, null),
  ('e1500000-0000-4000-8000-000000000006', :'dolores', :sur, 't6', 'Otra cadena',   now() - interval '1 hour', now(), 1, null);

insert into public.ejercicio_de_entrenamiento (id, entrenamiento_id, ejercicio_id, orden)
values
  ('e1500000-0000-4000-8000-000000000101', 'e1500000-0000-4000-8000-000000000001', :banca, 1),
  ('e1500000-0000-4000-8000-000000000102', 'e1500000-0000-4000-8000-000000000001', :sentadilla, 2),
  ('e1500000-0000-4000-8000-000000000103', 'e1500000-0000-4000-8000-000000000002', :banca, 1),
  ('e1500000-0000-4000-8000-000000000104', 'e1500000-0000-4000-8000-000000000003', :sentadilla, 1),
  ('e1500000-0000-4000-8000-000000000105', 'e1500000-0000-4000-8000-000000000004', :banca, 1),
  ('e1500000-0000-4000-8000-000000000106', 'e1500000-0000-4000-8000-000000000005', :banca, 1),
  ('e1500000-0000-4000-8000-000000000107', 'e1500000-0000-4000-8000-000000000006', :curl, 1);

insert into public.serie_registrada (ejercicio_entrenamiento_id, numero, tipo_serie, peso_kg, reps, completada, completada_en, borrada_en)
values
  -- hace 3 días: banca 75 × 5; sentadilla con calentamiento, dos normales, una sin completar y una borrada
  ('e1500000-0000-4000-8000-000000000101', 1, 'normal', 75, 5, true, now(), null),
  ('e1500000-0000-4000-8000-000000000102', 1, 'calentamiento', 60, 10, true, now(), null),
  ('e1500000-0000-4000-8000-000000000102', 2, 'normal', 100, 5, true, now(), null),
  ('e1500000-0000-4000-8000-000000000102', 3, 'normal', 100, 4, false, null, null),
  ('e1500000-0000-4000-8000-000000000102', 4, 'normal', 90, 3, true, now(), now()),
  ('e1500000-0000-4000-8000-000000000102', 5, 'fallo', 100, 3, true, now(), null),
  -- ayer: banca 80 × 5
  ('e1500000-0000-4000-8000-000000000103', 1, 'normal', 80, 5, true, now(), null),
  -- borrado, en curso, de otro socio y de otra cadena: no cuentan
  ('e1500000-0000-4000-8000-000000000104', 1, 'normal', 140, 1, true, now(), null),
  ('e1500000-0000-4000-8000-000000000105', 1, 'normal', 90, 5, true, now(), null),
  ('e1500000-0000-4000-8000-000000000106', 1, 'normal', 40, 10, true, now(), null),
  ('e1500000-0000-4000-8000-000000000107', 1, 'normal', 20, 12, true, now(), null);

select tests.como('socio.centro@ejemplo.test');

-- Requirement: Últimas series por ejercicio
select results_eq(
  format('select ejercicio_id, entrenamiento_id from public.ultimas_series_por_ejercicio(%L) order by ejercicio_id', :norte),
  format($$ values (%L::uuid, 'e1500000-0000-4000-8000-000000000002'::uuid), (%L::uuid, 'e1500000-0000-4000-8000-000000000001'::uuid) $$,
    :banca, :sentadilla),
  'Un registro por ejercicio, de la sesión terminada más reciente; sin borrados ni en curso');
select is(
  (select series from public.ultimas_series_por_ejercicio(:norte) where ejercicio_id = :banca),
  '[{"numero": 1, "tipoSerie": "normal", "pesoKg": 80, "reps": 5, "duracionS": null, "distanciaM": null, "rpe": null, "rir": null}]'::jsonb,
  'La sesión más reciente: press de banca 80 × 5');
select is(
  (select jsonb_agg(jsonb_build_array((x ->> 'numero')::int, x ->> 'tipoSerie', (x ->> 'pesoKg')::numeric, (x ->> 'reps')::int))
     from public.ultimas_series_por_ejercicio(:norte) u, jsonb_array_elements(u.series) x
    where u.ejercicio_id = :sentadilla),
  '[[1, "normal", 100, 5], [2, "fallo", 100, 3]]'::jsonb,
  'Sin calentamientos, sin series sin completar ni borradas, renumeradas en orden');
select ok(
  (select inicio from public.ultimas_series_por_ejercicio(:norte) where ejercicio_id = :banca) > now() - interval '1 day 1 minute',
  'Informa el inicio de la sesión');
select is_empty(
  format('select 1 from public.ultimas_series_por_ejercicio(%L) where ejercicio_id = %L', :norte, :curl),
  'Lo de otra cadena no aparece');

select tests.como('socio.dos.cadenas@ejemplo.test');
select results_eq(
  format($$ select (series -> 0 ->> 'pesoKg')::numeric from public.ultimas_series_por_ejercicio(%L) $$, :norte),
  $$ values (40::numeric) $$,
  'Cada socio ve solo lo suyo');
select results_eq(
  format('select ejercicio_id from public.ultimas_series_por_ejercicio(%L)', :sur),
  format('values (%L::uuid)', :curl),
  'En la otra cadena, solo lo de esa cadena');

select tests.como('entrenador.centro@ejemplo.test');
select is_empty(format('select 1 from public.ultimas_series_por_ejercicio(%L)', :norte), 'El entrenador no recibe las series de sus socios');

select tests.anonimo();
select throws_ok(format('select public.ultimas_series_por_ejercicio(%L)', :norte), '42501', null, 'Sin sesión: no puede pedirlas');

select * from finish();
rollback;
