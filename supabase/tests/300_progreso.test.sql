-- C-18: spec entrenamientos-y-sincronizacion — historial propio para el progreso (design D2).
-- entrenamientos_para_progreso: lista liviana de entrenamientos terminados y no borrados.
-- series_de_ejercicio: series que cuentan de cada sesión de un ejercicio.
-- Solo lo propio y de la cadena pedida; nada sin sesión.
begin;
\ir _helpers.psql

select plan(14);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set banca      '''f1000000-0000-4000-8000-000000000001'''
\set dominadas  '''f1000000-0000-4000-8000-000000000004'''
\set plancha    '''f1000000-0000-4000-8000-000000000007'''
\set curl       '''f1000000-0000-4000-8000-000000000008'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.dos.cadenas@ejemplo.test') as dolores \gset

delete from public.entrenamiento;

-- Como postgres: los datos de prueba. volumen_kg lo guarda el servidor al sincronizar; acá va fijo.
insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, fin, version, borrado_en, volumen_kg, peso_corporal_kg)
values
  ('e1800000-0000-4000-8000-000000000001', :'centro', :norte, 't1', 'Empuje',   '2026-11-19 11:10+00', '2026-11-19 12:15+00', 1, null, 1600, 80),
  ('e1800000-0000-4000-8000-000000000002', :'centro', :norte, 't2', 'Core',     '2026-11-26 11:00+00', '2026-11-26 11:30+00', 1, null, 0, null),
  ('e1800000-0000-4000-8000-000000000003', :'centro', :norte, 't3', 'Borrado',  '2026-11-27 11:00+00', '2026-11-27 12:00+00', 1, now(), 500, null),
  ('e1800000-0000-4000-8000-000000000004', :'centro', :norte, 't4', 'En curso', now() - interval '10 minutes', null, 1, null, 0, null),
  ('e1800000-0000-4000-8000-000000000005', :'dolores', :norte, 't5', 'De Dolores', '2026-11-20 11:00+00', '2026-11-20 12:00+00', 1, null, 400, null),
  ('e1800000-0000-4000-8000-000000000006', :'dolores', :sur, 't6', 'Otra cadena', '2026-11-21 11:00+00', '2026-11-21 12:00+00', 1, null, 480, null);

insert into public.ejercicio_de_entrenamiento (id, entrenamiento_id, ejercicio_id, orden)
values
  ('e1800000-0000-4000-8000-000000000101', 'e1800000-0000-4000-8000-000000000001', :banca, 1),
  ('e1800000-0000-4000-8000-000000000102', 'e1800000-0000-4000-8000-000000000001', :dominadas, 2),
  ('e1800000-0000-4000-8000-000000000103', 'e1800000-0000-4000-8000-000000000001', :curl, 3),
  ('e1800000-0000-4000-8000-000000000104', 'e1800000-0000-4000-8000-000000000002', :plancha, 1),
  ('e1800000-0000-4000-8000-000000000105', 'e1800000-0000-4000-8000-000000000003', :banca, 1),
  ('e1800000-0000-4000-8000-000000000106', 'e1800000-0000-4000-8000-000000000004', :banca, 1),
  ('e1800000-0000-4000-8000-000000000107', 'e1800000-0000-4000-8000-000000000005', :banca, 1),
  ('e1800000-0000-4000-8000-000000000108', 'e1800000-0000-4000-8000-000000000006', :curl, 1);

insert into public.serie_registrada (ejercicio_entrenamiento_id, numero, tipo_serie, peso_kg, reps, duracion_s, completada, completada_en, borrada_en)
values
  -- Empuje: banca con calentamiento, dos completadas, una sin marcar y una borrada
  ('e1800000-0000-4000-8000-000000000101', 1, 'calentamiento', 40, 12, null, true, now(), null),
  ('e1800000-0000-4000-8000-000000000101', 2, 'normal', 100, 5, null, true, now(), null),
  ('e1800000-0000-4000-8000-000000000101', 3, 'fallo', 90, 8, null, true, now(), null),
  ('e1800000-0000-4000-8000-000000000101', 4, 'normal', 100, 4, null, false, null, null),
  ('e1800000-0000-4000-8000-000000000101', 5, 'normal', 100, 3, null, true, now(), now()),
  -- Empuje: dominadas 10 reps; curl solo con una serie sin marcar (no aparece en ejercicios)
  ('e1800000-0000-4000-8000-000000000102', 1, 'normal', null, 10, null, true, now(), null),
  ('e1800000-0000-4000-8000-000000000103', 1, 'normal', 12, 10, null, false, null, null),
  -- Core: plancha 60 s y 45 s (sin repeticiones)
  ('e1800000-0000-4000-8000-000000000104', 1, 'normal', null, null, 60, true, now(), null),
  ('e1800000-0000-4000-8000-000000000104', 2, 'normal', null, null, 45, true, now(), null),
  -- Borrado, en curso, de otra socia y de otra cadena
  ('e1800000-0000-4000-8000-000000000105', 1, 'normal', 140, 1, null, true, now(), null),
  ('e1800000-0000-4000-8000-000000000106', 1, 'normal', 90, 5, null, true, now(), null),
  ('e1800000-0000-4000-8000-000000000107', 1, 'normal', 40, 10, null, true, now(), null),
  ('e1800000-0000-4000-8000-000000000108', 1, 'normal', 20, 12, null, true, now(), null);

select tests.como('socio.centro@ejemplo.test');

-- Requirement: Lista de entrenamientos propios para el progreso
select results_eq(
  format('select id, titulo from public.entrenamientos_para_progreso(%L) order by inicio', :norte),
  $$ values ('e1800000-0000-4000-8000-000000000001'::uuid, 'Empuje'::text), ('e1800000-0000-4000-8000-000000000002'::uuid, 'Core'::text) $$,
  'Borrados y en curso: no aparecen');
select results_eq(
  format('select duracion_s, volumen_kg, reps, series from public.entrenamientos_para_progreso(%L) order by inicio', :norte),
  $$ values (3900, 1600::numeric, 23::bigint, 3::bigint), (1800, 0::numeric, 0::bigint, 2::bigint) $$,
  'Duración, volumen del servidor, repeticiones y series que cuentan');
select is(
  (select ejercicios from public.entrenamientos_para_progreso(:norte) where titulo = 'Empuje'),
  format('[{"ejercicioId": "%s", "series": 2}, {"ejercicioId": "%s", "series": 1}]', :banca, :dominadas)::jsonb,
  'Series que cuentan por ejercicio, en orden, sin los ejercicios que no tienen ninguna');
select is(
  (select inicio from public.entrenamientos_para_progreso(:norte) where titulo = 'Core'),
  '2026-11-26 11:00+00'::timestamptz,
  'Informa el inicio');

-- Requirement: Series propias de un ejercicio
select results_eq(
  format('select entrenamiento_id, tipo_ejercicio::text, peso_corporal_kg from public.series_de_ejercicio(%L, %L)', :norte, :banca),
  $$ values ('e1800000-0000-4000-8000-000000000001'::uuid, 'peso_reps'::text, 80::numeric) $$,
  'Una sesión por entrenamiento terminado, con tipo y peso corporal; sin borrados ni en curso');
select is(
  (select jsonb_agg(jsonb_build_array(x ->> 'tipoSerie', (x ->> 'pesoKg')::numeric, (x ->> 'reps')::int))
     from public.series_de_ejercicio(:norte, :banca) u, jsonb_array_elements(u.series) x),
  '[["normal", 100, 5], ["fallo", 90, 8]]'::jsonb,
  'Series de un ejercicio: sin calentamiento, sin marcar ni borradas');
select is(
  (select series from public.series_de_ejercicio(:norte, :plancha)),
  '[{"tipoSerie": "normal", "pesoKg": null, "reps": null, "duracionS": 60, "distanciaM": null}, {"tipoSerie": "normal", "pesoKg": null, "reps": null, "duracionS": 45, "distanciaM": null}]'::jsonb,
  'Forma de cada serie');
select is_empty(
  format('select 1 from public.series_de_ejercicio(%L, %L)', :norte, :curl),
  'Un ejercicio sin series que cuentan no devuelve sesiones');
select is_empty(
  format('select 1 from public.entrenamientos_para_progreso(%L)', :sur),
  'Otra cadena: el socio no tiene nada ahí');

select tests.como('socio.dos.cadenas@ejemplo.test');
select results_eq(
  format('select titulo from public.entrenamientos_para_progreso(%L)', :norte),
  $$ values ('De Dolores'::text) $$,
  'Solo lo propio');
select results_eq(
  format('select titulo from public.entrenamientos_para_progreso(%L)', :sur),
  $$ values ('Otra cadena'::text) $$,
  'Otra cadena: solo lo de esa cadena');
select results_eq(
  format('select (series -> 0 ->> ''pesoKg'')::numeric from public.series_de_ejercicio(%L, %L)', :norte, :banca),
  $$ values (40::numeric) $$,
  'Series de otro socio: no aparecen');

select tests.como('entrenador.centro@ejemplo.test');
select is_empty(format('select 1 from public.entrenamientos_para_progreso(%L)', :norte), 'El entrenador no recibe el historial de sus socios');

select tests.anonimo();
select throws_ok(format('select public.entrenamientos_para_progreso(%L)', :norte), '42501', null, 'Sin sesión: se rechaza');

select * from finish();
rollback;
