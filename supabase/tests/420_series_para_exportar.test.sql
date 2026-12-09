-- C-19: spec exportacion-del-historial — series para exportar (design D1).
-- series_para_exportar: una fila por serie completada y no borrada, de entrenamientos terminados y
-- no borrados, del socio y de la cadena pedida. Incluye calentamiento. Nada sin sesión.
begin;
\ir _helpers.psql

select plan(11);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set banca     '''f1000000-0000-4000-8000-000000000001'''
\set plancha   '''f1000000-0000-4000-8000-000000000007'''
\set cinta     '''f1000000-0000-4000-8000-000000000009'''
\set curl      '''f1000000-0000-4000-8000-000000000008'''
\set remo      '''f1000000-0000-4000-8000-000000000201'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.dos.cadenas@ejemplo.test') as dolores \gset

delete from public.entrenamiento;

-- Como postgres: los datos de prueba. Los entrenamientos se insertan fuera de orden a propósito.
insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, fin, version, borrado_en)
values
  ('e1900000-0000-4000-8000-000000000002', :'centro', :norte, 't2', 'Pecho; "pesado"', '2026-12-07 21:42+00', '2026-12-07 22:40+00', 1, null),
  ('e1900000-0000-4000-8000-000000000001', :'centro', :norte, 't1', 'Cardio suave',    '2026-12-05 11:10+00', '2026-12-05 11:40+00', 1, null),
  ('e1900000-0000-4000-8000-000000000003', :'centro', :norte, 't3', 'Borrado',         '2026-12-06 11:00+00', '2026-12-06 12:00+00', 1, now()),
  ('e1900000-0000-4000-8000-000000000004', :'centro', :norte, 't4', 'En curso',        now() - interval '10 minutes', null, 1, null),
  ('e1900000-0000-4000-8000-000000000005', :'dolores', :norte, 't5', 'De Dolores',     '2026-12-04 11:00+00', '2026-12-04 12:00+00', 1, null),
  ('e1900000-0000-4000-8000-000000000006', :'dolores', :sur,   't6', 'Otra cadena',    '2026-12-03 11:00+00', '2026-12-03 12:00+00', 1, null);

insert into public.ejercicio_de_entrenamiento (id, entrenamiento_id, ejercicio_id, orden)
values
  ('e1900000-0000-4000-8000-000000000101', 'e1900000-0000-4000-8000-000000000002', :plancha, 2),
  ('e1900000-0000-4000-8000-000000000102', 'e1900000-0000-4000-8000-000000000002', :banca, 1),
  ('e1900000-0000-4000-8000-000000000103', 'e1900000-0000-4000-8000-000000000002', :remo, 3),
  ('e1900000-0000-4000-8000-000000000104', 'e1900000-0000-4000-8000-000000000001', :cinta, 1),
  ('e1900000-0000-4000-8000-000000000105', 'e1900000-0000-4000-8000-000000000003', :banca, 1),
  ('e1900000-0000-4000-8000-000000000106', 'e1900000-0000-4000-8000-000000000004', :banca, 1),
  ('e1900000-0000-4000-8000-000000000107', 'e1900000-0000-4000-8000-000000000005', :banca, 1),
  ('e1900000-0000-4000-8000-000000000108', 'e1900000-0000-4000-8000-000000000006', :curl, 1);

insert into public.serie_registrada (ejercicio_entrenamiento_id, numero, tipo_serie, peso_kg, reps, duracion_s, distancia_m, rpe, rir, completada, completada_en, borrada_en)
values
  -- Banca: calentamiento, una con RPE, una al fallo con RIR, una sin marcar y una borrada
  ('e1900000-0000-4000-8000-000000000102', 3, 'fallo', 62.5, 8, null, null, null, 0, true, now(), null),
  ('e1900000-0000-4000-8000-000000000102', 1, 'calentamiento', 40, 12, null, null, null, null, true, now(), null),
  ('e1900000-0000-4000-8000-000000000102', 2, 'normal', 60, 10, null, null, 8.5, null, true, now(), null),
  ('e1900000-0000-4000-8000-000000000102', 4, 'normal', 60, 6, null, null, null, null, false, null, null),
  ('e1900000-0000-4000-8000-000000000102', 5, 'normal', 60, 5, null, null, null, null, true, now(), now()),
  -- Plancha 45 s; remo personal (después se da de baja)
  ('e1900000-0000-4000-8000-000000000101', 1, 'normal', null, null, 45, null, null, null, true, now(), null),
  ('e1900000-0000-4000-8000-000000000103', 1, 'normal', null, 15, null, null, null, null, true, now(), null),
  -- Cinta 1500 m en 600 s
  ('e1900000-0000-4000-8000-000000000104', 1, 'normal', null, null, 600, 1500, null, null, true, now(), null),
  -- Borrado, en curso, de otra socia y de otra cadena
  ('e1900000-0000-4000-8000-000000000105', 1, 'normal', 140, 1, null, null, null, null, true, now(), null),
  ('e1900000-0000-4000-8000-000000000106', 1, 'normal', 90, 5, null, null, null, null, true, now(), null),
  ('e1900000-0000-4000-8000-000000000107', 1, 'normal', 40, 10, null, null, null, null, true, now(), null),
  ('e1900000-0000-4000-8000-000000000108', 1, 'normal', 20, 12, null, null, null, null, true, now(), null);

-- El socio dio de baja su ejercicio personal después de entrenarlo.
update public.ejercicio set borrado_en = now() where id = :remo;

select tests.como('socio.centro@ejemplo.test');

-- Requirement: Una fila por serie
select results_eq(
  format('select titulo, ejercicio_nombre, numero::int, tipo_serie::text from public.series_para_exportar(%L)', :norte),
  $$ values
       ('Cardio suave'::text, 'Cinta de correr'::text, 1, 'normal'::text),
       ('Pecho; "pesado"', 'Press de banca', 1, 'calentamiento'),
       ('Pecho; "pesado"', 'Press de banca', 2, 'normal'),
       ('Pecho; "pesado"', 'Press de banca', 3, 'fallo'),
       ('Pecho; "pesado"', 'Plancha', 1, 'normal'),
       ('Pecho; "pesado"', 'Remo con banda en casa', 1, 'normal') $$,
  'En orden por inicio, ejercicio y serie; con calentamiento; sin sin marcar, borradas, borrados ni en curso');
select results_eq(
  format('select entrenamiento_id, inicio, ejercicio_orden::int from public.series_para_exportar(%L) limit 2', :norte),
  $$ values ('e1900000-0000-4000-8000-000000000001'::uuid, '2026-12-05 11:10+00'::timestamptz, 1),
            ('e1900000-0000-4000-8000-000000000002', '2026-12-07 21:42+00', 1) $$,
  'Informa el entrenamiento, su inicio y el orden del ejercicio');

-- Requirement: Columnas del archivo
select results_eq(
  format($q$select tipo_ejercicio::text, peso_kg, reps::int, duracion_s, distancia_m, rpe, rir::int
              from public.series_para_exportar(%L) where ejercicio_nombre = 'Press de banca' and numero = 2$q$, :norte),
  $$ values ('peso_reps'::text, 60::numeric, 10, null::int, null::numeric, 8.5::numeric, null::int) $$,
  'Serie de peso y repeticiones con RPE');
select results_eq(
  format($q$select tipo_ejercicio::text, peso_kg, reps::int, duracion_s, distancia_m
              from public.series_para_exportar(%L) where ejercicio_nombre = 'Cinta de correr'$q$, :norte),
  $$ values ('distancia_duracion'::text, null::numeric, null::int, 600, 1500::numeric) $$,
  'Serie de distancia y duración');
select results_eq(
  format($q$select rir::int from public.series_para_exportar(%L) where tipo_serie = 'fallo'$q$, :norte),
  $$ values (0) $$,
  'RIR 0 no se pierde');
select is(
  (select count(*)::int from public.series_para_exportar(:norte) where ejercicio_nombre = 'Remo con banda en casa'),
  1,
  'Un ejercicio dado de baja conserva su nombre');

-- Otra cadena y otras personas
select is_empty(format('select 1 from public.series_para_exportar(%L)', :sur), 'Otra cadena: el socio no tiene nada ahí');

select tests.como('socio.dos.cadenas@ejemplo.test');
select results_eq(
  format('select titulo, peso_kg from public.series_para_exportar(%L)', :norte),
  $$ values ('De Dolores'::text, 40::numeric) $$,
  'Solo lo propio');
select results_eq(
  format('select titulo from public.series_para_exportar(%L)', :sur),
  $$ values ('Otra cadena'::text) $$,
  'En otra cadena, solo lo de esa cadena');

select tests.como('entrenador.centro@ejemplo.test');
select is_empty(format('select 1 from public.series_para_exportar(%L)', :norte), 'El entrenador no recibe series de sus socios');

select tests.anonimo();
select throws_ok(format('select public.series_para_exportar(%L)', :norte), '42501', null, 'Sin sesión: se rechaza');

select * from finish();
rollback;
