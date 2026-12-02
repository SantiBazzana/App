-- C-14: spec entrenamientos-y-sincronizacion — reglas de datos (checks, campos por tipo de
-- ejercicio, RPE y RIR, límites, sesión en curso y momento de la suspensión). Se prueba como
-- postgres: son checks y triggers que valen para cualquiera; los permisos van en 240.
begin;
\ir _helpers.psql

select plan(36);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set banca    '''f1000000-0000-4000-8000-000000000001'''
\set plancha  '''f1000000-0000-4000-8000-000000000007'''
\set g_norte  '''f1000000-0000-4000-8000-000000000101'''
\set p_centro '''f1000000-0000-4000-8000-000000000201'''
\set p_dos    '''f1000000-0000-4000-8000-000000000202'''
\set e1 '''e1400000-0000-4000-8000-000000000001'''
\set e2 '''e1400000-0000-4000-8000-000000000002'''
\set d1 '''e1400000-0000-4000-8000-000000000101'''
\set d2 '''e1400000-0000-4000-8000-000000000102'''

select tests.id('socio.centro@ejemplo.test') as centro \gset

-- Requirement: Entrenamientos del socio por cadena
insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, fin, version)
values (:e1, :'centro', :norte, 'telefono-1', 'Torso', '2026-12-01 18:00Z', '2026-12-01 19:05Z', 1);
select is((select duracion_s from public.entrenamiento where id = :e1), 3900, 'Duración calculada: 3900 segundos');
select is((select visible_entrenador from public.entrenamiento where id = :e1), false, 'Visibilidad para el entrenador: apagada por defecto');
select is((select volumen_kg from public.entrenamiento where id = :e1), 0::numeric, 'Volumen inicial en cero');

select throws_ok(
  format($$ insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, fin, version)
            values (gen_random_uuid(), %L, %L, 'telefono-1', 'Mal', '2026-12-01 18:00Z', '2026-12-01 17:00Z', 1) $$, :'centro', :norte),
  '23514', null, 'Fin anterior al inicio: rechazado');
select throws_ok(
  format($$ insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, version)
            values (gen_random_uuid(), %L, %L, 'telefono-9', '', now(), 1) $$, :'centro', :norte),
  '23514', null, 'Título vacío: rechazado');
select throws_ok(
  format($$ insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, version)
            values (gen_random_uuid(), %L, %L, 'telefono-9', repeat('x', 121), now(), 1) $$, :'centro', :norte),
  '23514', null, 'Título de más de 120 caracteres: rechazado');
select throws_ok(
  format($$ insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, version)
            values (gen_random_uuid(), %L, %L, 'telefono-9', 'Cero', now(), 0) $$, :'centro', :norte),
  '23514', null, 'Versión cero: rechazada');
select throws_ok(
  format($$ insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, version)
            values (gen_random_uuid(), %L, %L, '', 'Sin dispositivo', now(), 1) $$, :'centro', :norte),
  '23514', null, 'Dispositivo vacío: rechazado');
select throws_ok(
  format($$ insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, notas, inicio, version)
            values (gen_random_uuid(), %L, %L, 'telefono-9', 'Notas', repeat('x', 2001), now(), 1) $$, :'centro', :norte),
  '23514', null, 'Notas de más de 2000 caracteres: rechazadas');

-- Requirement: Una sesión en curso por dispositivo
insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, version)
values (:e2, :'centro', :norte, 'telefono-1', 'En curso', now(), 1);
select throws_ok(
  format($$ insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, version)
            values (gen_random_uuid(), %L, %L, 'telefono-1', 'Otra', now(), 1) $$, :'centro', :norte),
  '23505', null, 'Segunda sesión en curso en el mismo teléfono: rechazada');
select lives_ok(
  format($$ insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, version)
            values (gen_random_uuid(), %L, %L, 'tablet-1', 'Tablet', now(), 1) $$, :'centro', :norte),
  'Sesión en curso en otro dispositivo: aceptada');
select lives_ok(
  format($$ insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, fin, version)
            values (gen_random_uuid(), %L, %L, 'telefono-1', 'Terminada', now() - interval '2 hours', now() - interval '1 hour', 1) $$, :'centro', :norte),
  'Una sesión terminada en el mismo teléfono: aceptada');

-- Requirement: Ejercicios permitidos en un entrenamiento
select lives_ok(
  format($$ insert into public.ejercicio_de_entrenamiento (id, entrenamiento_id, ejercicio_id, orden) values (%L, %L, %L, 1) $$, :d1, :e1, :banca),
  'Ejercicio global: aceptado');
select lives_ok(
  format($$ insert into public.ejercicio_de_entrenamiento (id, entrenamiento_id, ejercicio_id, orden) values (%L, %L, %L, 2) $$, :d2, :e1, :plancha),
  'Plancha: aceptada');
select lives_ok(
  format($$ insert into public.ejercicio_de_entrenamiento (entrenamiento_id, ejercicio_id, orden) values (%L, %L, 3), (%L, %L, 4) $$, :e1, :g_norte, :e1, :p_centro),
  'Ejercicio del gimnasio y personal propio: aceptados');
select throws_ok(
  format($$ insert into public.ejercicio_de_entrenamiento (entrenamiento_id, ejercicio_id, orden) values (%L, %L, 5) $$, :e1, :p_dos),
  'P0001', 'EJERCICIO_NO_PERMITIDO', 'Ejercicio personal de otro socio: rechazado');
update public.ejercicio set borrado_en = now() where id = :g_norte;
select throws_ok(
  format($$ insert into public.ejercicio_de_entrenamiento (entrenamiento_id, ejercicio_id, orden) values (%L, %L, 6) $$, :e2, :g_norte),
  'P0001', 'EJERCICIO_NO_PERMITIDO', 'Ejercicio borrado: rechazado');
select lives_ok(
  format($$ update public.ejercicio_de_entrenamiento set ejercicio_id = ejercicio_id, orden = 7 where entrenamiento_id = %L and ejercicio_id = %L $$, :e1, :g_norte),
  'Un entrenamiento viejo con un ejercicio después borrado se puede seguir editando');
update public.ejercicio set borrado_en = null where id = :g_norte;
set constraints all immediate;
select throws_ok(
  format($$ insert into public.ejercicio_de_entrenamiento (entrenamiento_id, ejercicio_id, orden) values (%L, %L, 1) $$, :e1, :banca),
  '23505', null, 'Orden repetido en el entrenamiento: rechazado');
select throws_ok(
  format($$ insert into public.ejercicio_de_entrenamiento (entrenamiento_id, ejercicio_id, orden)
            select %L, %L, n from generate_series(1, 51) n $$, :e2, :banca),
  'P0001', 'DATOS_INVALIDOS', 'Más de 50 ejercicios: rechazado');

-- Requirement: Series válidas según el tipo de ejercicio
select throws_ok(
  format($$ insert into public.serie_registrada (ejercicio_entrenamiento_id, numero, duracion_s) values (%L, 1, 30) $$, :d1),
  'P0001', 'CAMPO_NO_PERMITIDO', 'Duración en Press de banca: rechazada');
select throws_ok(
  format($$ insert into public.serie_registrada (ejercicio_entrenamiento_id, numero, distancia_m) values (%L, 1, 0) $$, :d1),
  'P0001', 'CAMPO_NO_PERMITIDO', 'Un campo que no corresponde se rechaza aunque venga en cero');
select lives_ok(
  format($$ insert into public.serie_registrada (ejercicio_entrenamiento_id, numero, duracion_s, completada, completada_en) values (%L, 1, 45, true, now()) $$, :d2),
  'Serie de plancha con 45 segundos: aceptada');
select throws_ok(
  format($$ insert into public.serie_registrada (ejercicio_entrenamiento_id, numero, peso_kg, reps, rpe, rir) values (%L, 1, 60, 8, 8, 2) $$, :d1),
  '23514', null, 'RPE y RIR juntos: rechazados');
select throws_ok(
  format($$ insert into public.serie_registrada (ejercicio_entrenamiento_id, numero, peso_kg, reps, rpe) values (%L, 1, 60, 8, 7.3) $$, :d1),
  '23514', null, 'RPE fuera de los pasos de 0,5: rechazado');
select throws_ok(
  format($$ insert into public.serie_registrada (ejercicio_entrenamiento_id, numero, peso_kg, reps, completada) values (%L, 1, 60, 8, true) $$, :d1),
  '23514', null, 'Serie completada sin hora: rechazada');
select throws_ok(
  format($$ insert into public.serie_registrada (ejercicio_entrenamiento_id, numero, peso_kg, reps) values (%L, 1, 1001, 8) $$, :d1),
  '23514', null, 'Peso de más de 1000 kg: rechazado');
select throws_ok(
  format($$ insert into public.serie_registrada (ejercicio_entrenamiento_id, numero, peso_kg, reps) values (%L, 1, 60, -1) $$, :d1),
  '23514', null, 'Repeticiones negativas: rechazadas');
select lives_ok(
  format($$ insert into public.serie_registrada (ejercicio_entrenamiento_id, numero, tipo_serie, peso_kg, reps, rpe, completada, completada_en)
            values (%L, 1, 'calentamiento', 40, 10, 6.5, true, now()) $$, :d1),
  'Serie de calentamiento con RPE 6,5: aceptada');
select throws_ok(
  format($$ insert into public.serie_registrada (ejercicio_entrenamiento_id, numero, peso_kg, reps)
            select %L, least(n, 50), 60, 8 from generate_series(1, 50) n $$, :d1),
  'P0001', 'DATOS_INVALIDOS', 'Más de 50 series en un ejercicio: rechazado');

-- Campos por tipo, igual que packages/shared (D2; la comparación completa la hace Vitest).
select is(privado.campos_de_tipo('duracion'), array['duracion_s'], 'campos_de_tipo de duración');

-- Comentarios y récords
select throws_ok(
  format($$ insert into public.comentario (entrenamiento_id, autor_id, texto) values (%L, %L, '  ') $$, :e1, tests.id('entrenador.centro@ejemplo.test')),
  '23514', null, 'Comentario vacío: rechazado');
select throws_ok(
  format($$ insert into public.record_personal (usuario_id, gimnasio_id, ejercicio_id, tipo_record, valor, serie_id, entrenamiento_id, logrado_en)
            select %L, %L, %L, 'mayor_peso', 0, s.id, %L, now() from public.serie_registrada s limit 1 $$, :'centro', :norte, :banca, :e1),
  '23514', null, 'Récord con valor cero: rechazado');

-- Requirement: Cadena suspendida — se guarda el momento de la suspensión (D9)
update public.gimnasio set estado = 'suspendido' where id = :norte;
select ok((select suspendida_en is not null from public.gimnasio where id = :norte), 'Al suspender se guarda el momento');
update public.gimnasio set estado = 'activo' where id = :norte;
select ok((select suspendida_en is null from public.gimnasio where id = :norte), 'Al reactivar se borra el momento');
select throws_ok(
  format($$ update public.gimnasio set suspendida_en = now() where id = %L $$, :norte),
  '23514', null, 'Momento de suspensión con la cadena activa: rechazado');

select * from finish();
rollback;
