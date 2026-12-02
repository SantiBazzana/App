-- C-13: guardar la rutina completa (guardar_rutina) y leer las rutinas de la app con el
-- nombre del entrenador (rutinas_de_la_app). Specs rutinas-y-plantillas y rutinas-en-la-app.
begin;
\ir _helpers.psql

select plan(35);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set banca '''f1000000-0000-4000-8000-000000000001'''
\set curl  '''f1000000-0000-4000-8000-000000000008'''
\set plat_tpl '''f3000000-0000-4000-8000-000000000001'''
\set z_ej     '''e9500000-0000-4000-8000-000000000099'''
\set z_pers   '''e9500000-0000-4000-8000-000000000098'''
\set r_propia '''e9500000-0000-4000-8000-000000000001'''
\set r_asig   '''e9500000-0000-4000-8000-000000000002'''
\set r_otro   '''e9500000-0000-4000-8000-000000000003'''
\set r_tpl    '''e9500000-0000-4000-8000-000000000004'''
\set r_borr   '''e9500000-0000-4000-8000-000000000005'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.norte@ejemplo.test') as sabrina \gset
select tests.id('entrenador.centro@ejemplo.test') as elena \gset

-- Datos de prueba (como postgres).
insert into public.ejercicio (id, ambito, nombre, equipamiento, musculo_primario, tipo)
values (:z_ej, 'global', 'Zeta borrado', 'barra', 'pecho', 'peso_reps');
insert into public.ejercicio (id, ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo)
values (:z_pers, 'personal', :norte, :'sabrina', 'Zeta personal de Sabrina', 'barra', 'pecho', 'peso_reps');
update public.ejercicio set borrado_en = now() where id = :z_ej;
insert into public.rutina (id, propietario, gimnasio_id, usuario_id, nombre, notas, es_plantilla, borrado_en)
values
  (:r_propia, 'socio',      :norte, :'centro',  'Zeta propia', 'Notas viejas', false, null),
  (:r_asig,   'entrenador', :norte, :'elena',   'Zeta asignada', null, false, null),
  (:r_otro,   'socio',      :norte, :'sabrina', 'Zeta de Sabrina', null, false, null),
  (:r_tpl,    'entrenador', :norte, :'elena',   'Zeta plantilla de Elena', null, true, null),
  (:r_borr,   'socio',      :norte, :'centro',  'Zeta borrada', null, false, now());
insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, orden, series_objetivo)
values (:r_propia, :banca, 1, 3), (:r_propia, :curl, 2, 3), (:r_propia, :banca, 3, 2),
       (:r_asig, :curl, 1, 3), (:r_asig, :banca, 2, 4);
insert into public.asignacion_rutina (gimnasio_id, rutina_id, entrenador_id, socio_id)
values (:norte, :r_asig, :'elena', :'centro');

-- =============================================================================
-- Requirement: Guardar la rutina completa
-- =============================================================================
select has_function('public', 'guardar_rutina', array['uuid', 'uuid', 'text', 'text', 'jsonb'],
  'Existe guardar_rutina');

select tests.como('socio.centro@ejemplo.test');

-- Crear: sin id, nace del socio, con el nombre recortado y los ejercicios en orden.
select lives_ok(format($$ select set_config('tests.nueva', public.guardar_rutina(null, %L, '  Mi rutina nueva  ', null,
  jsonb_build_array(jsonb_build_object('ejercicio_id', %L, 'series_objetivo', 4, 'reps_min', 8, 'reps_max', 12, 'descanso_s', 90),
                    jsonb_build_object('ejercicio_id', %L, 'series_objetivo', 3, 'reps_objetivo', 10, 'peso_objetivo_kg', 12.5)))::text, false) $$,
  :norte, :banca, :curl),
  'Crear una rutina nueva');
select results_eq(
  $$ select propietario::text, usuario_id, nombre, es_plantilla from public.rutina where id = current_setting('tests.nueva')::uuid $$,
  format($$ values ('socio', %L::uuid, 'Mi rutina nueva', false) $$, :'centro'),
  'La rutina nueva es del socio, con el nombre recortado');
select results_eq(
  $$ select ejercicio_id, reps_min, reps_max, reps_objetivo from public.ejercicio_de_rutina
      where rutina_id = current_setting('tests.nueva')::uuid order by orden $$,
  format($$ values (%L::uuid, 8::smallint, 12::smallint, null::smallint), (%L::uuid, null, null, 10::smallint) $$, :banca, :curl),
  'Los ejercicios quedan en el orden enviado, con sus objetivos');

-- Actualizar: reemplaza nombre, notas y la lista completa.
select lives_ok(format($$ select public.guardar_rutina(%L, %L, 'Zeta propia v2', 'Notas nuevas',
  jsonb_build_array(jsonb_build_object('ejercicio_id', %L, 'grupo_superserie', 1),
                    jsonb_build_object('ejercicio_id', %L, 'grupo_superserie', 1))) $$,
  :r_propia, :norte, :curl, :banca),
  'Guardar una rutina propia con dos ejercicios en otro orden');
select results_eq(
  format($$ select ejercicio_id, grupo_superserie from public.ejercicio_de_rutina where rutina_id = %L order by orden $$, :r_propia),
  format($$ values (%L::uuid, 1::smallint), (%L::uuid, 1::smallint) $$, :curl, :banca),
  'La rutina queda con esos dos ejercicios, en ese orden');
select results_eq(
  format($$ select nombre, notas from public.rutina where id = %L $$, :r_propia),
  $$ values ('Zeta propia v2', 'Notas nuevas') $$,
  'Cambian el nombre y las notas');
select lives_ok(format($$ select public.guardar_rutina(%L, %L, 'Zeta propia v2', '   ', '[]'::jsonb) $$, :r_propia, :norte),
  'Guardar sin ejercicios y con notas en blanco');
select results_eq(
  format($$ select notas, (select count(*) from public.ejercicio_de_rutina where rutina_id = %L) from public.rutina where id = %L $$,
         :r_propia, :r_propia),
  $$ values (null::text, 0::bigint) $$,
  'Las notas en blanco quedan vacías y la lista se vacía');
select lives_ok(format($$ select public.guardar_rutina(%L, %L, 'Zeta propia v2', null,
  jsonb_build_array(jsonb_build_object('ejercicio_id', %L), jsonb_build_object('ejercicio_id', %L))) $$,
  :r_propia, :norte, :banca, :curl),
  'Volver a cargar dos ejercicios');

-- Si algo falla, no cambia nada.
select throws_ok(format($$ select public.guardar_rutina(%L, %L, 'Otro nombre', null,
  jsonb_build_array(jsonb_build_object('ejercicio_id', %L), jsonb_build_object('ejercicio_id', %L, 'reps_min', 12, 'reps_max', 8))) $$,
  :r_propia, :norte, :curl, :banca),
  '23514', null, 'Un rango de 12 a 8 repeticiones: rechazado');
select throws_ok(format($$ select public.guardar_rutina(%L, %L, 'Otro nombre', null,
  jsonb_build_array(jsonb_build_object('ejercicio_id', %L))) $$, :r_propia, :norte, :z_pers),
  'P0001', 'EJERCICIO_NO_PERMITIDO', 'Un ejercicio personal ajeno: rechazado');
select throws_ok(format($$ select public.guardar_rutina(%L, %L, 'Otro nombre', null,
  jsonb_build_array(jsonb_build_object('ejercicio_id', %L))) $$, :r_propia, :norte, :z_ej),
  'P0001', 'EJERCICIO_NO_PERMITIDO', 'Un ejercicio borrado: rechazado');
select throws_ok(format($$ select public.guardar_rutina(%L, %L, 'Otro nombre', null,
  (select jsonb_agg(jsonb_build_object('ejercicio_id', %L)) from generate_series(1, 51))) $$, :r_propia, :norte, :banca),
  'P0001', 'DEMASIADOS_EJERCICIOS', 'Más de 50 ejercicios: rechazado');
select throws_ok(format($$ select public.guardar_rutina(%L, %L, 'Otro nombre', null, '{"a": 1}'::jsonb) $$, :r_propia, :norte),
  'P0001', 'DATOS_INVALIDOS', 'Los ejercicios tienen que ser una lista');
select results_eq(
  format($$ select r.nombre, array_agg(d.ejercicio_id order by d.orden) from public.rutina r
              join public.ejercicio_de_rutina d on d.rutina_id = r.id where r.id = %L group by r.nombre $$, :r_propia),
  format($$ values ('Zeta propia v2', array[%L::uuid, %L::uuid]) $$, :banca, :curl),
  'Después de los rechazos, la rutina sigue igual');

-- Solo el dueño, con la cadena activa.
select throws_ok(format($$ select public.guardar_rutina(%L, %L, 'Cambio', null, '[]'::jsonb) $$, :r_asig, :norte),
  'P0001', 'RUTINA_INEXISTENTE', 'Guardar una rutina asignada: rechazado');
select throws_ok(format($$ select public.guardar_rutina(%L, %L, 'Cambio', null, '[]'::jsonb) $$, :r_otro, :norte),
  'P0001', 'RUTINA_INEXISTENTE', 'Guardar la rutina de otro socio: rechazado');
select throws_ok(format($$ select public.guardar_rutina(%L, %L, 'Cambio', null, '[]'::jsonb) $$, :r_borr, :norte),
  'P0001', 'RUTINA_INEXISTENTE', 'Guardar una rutina borrada: rechazado');
select throws_ok(format($$ select public.guardar_rutina(%L, %L, 'Cambio', null, '[]'::jsonb) $$, :r_propia, :sur),
  'P0001', 'SIN_PERMISO', 'Guardar en una cadena de la que no es socio: rechazado');

select tests.como('entrenador.centro@ejemplo.test');
select throws_ok(format($$ select public.guardar_rutina(null, %L, 'Del entrenador', null, '[]'::jsonb) $$, :norte),
  'P0001', 'SIN_PERMISO', 'El entrenador no guarda rutinas de socio con esta función');

reset role;
update public.gimnasio set estado = 'suspendido' where id = :norte;
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ select public.guardar_rutina(%L, %L, 'Cambio', null, '[]'::jsonb) $$, :r_propia, :norte),
  'P0001', 'CADENA_SUSPENDIDA', 'Con la cadena suspendida, guardar se rechaza');
reset role;
update public.gimnasio set estado = 'activo' where id = :norte;

select tests.anonimo();
select throws_ok(format($$ select public.guardar_rutina(null, %L, 'Anónima', null, '[]'::jsonb) $$, :norte),
  '42501', null, 'Sin sesión no se guarda');
reset role;

-- =============================================================================
-- Requirement: Rutinas de la app con el nombre del entrenador
-- =============================================================================
select has_function('public', 'rutinas_de_la_app', array['uuid'], 'Existe rutinas_de_la_app');

select tests.como('socio.centro@ejemplo.test');
select results_eq(
  format($$ select propietario::text, asignada, cantidad_ejercicios, resumen from public.rutinas_de_la_app(%L) where id = %L $$,
         :norte, :r_propia),
  $$ values ('socio', false, 2, array['Press de banca', 'Curl de bíceps con mancuernas']) $$,
  'La rutina propia, con la cantidad y los primeros ejercicios');
select results_eq(
  format($$ select asignada, autor_nombre from public.rutinas_de_la_app(%L) where id = %L $$, :norte, :r_asig),
  $$ values (true, 'Elena E.') $$,
  'La rutina asignada, con el autor "Elena E."');
select results_eq(
  format($$ select asignada, es_plantilla, autor_nombre from public.rutinas_de_la_app(%L) where id = %L $$, :norte, :r_tpl),
  $$ values (false, true, 'Elena E.') $$,
  'La plantilla de un entrenador, con su nombre');
select results_eq(
  format($$ select propietario::text, es_plantilla, autor_nombre from public.rutinas_de_la_app(%L) where id = %L $$, :norte, :plat_tpl),
  $$ values ('plataforma', true, null::text) $$,
  'Las plantillas generales, sin autor');
select is_empty(
  format($$ select 1 from public.rutinas_de_la_app(%L) where id in (%L, %L) $$, :norte, :r_otro, :r_borr),
  'Ni rutinas de otro socio ni borradas');
select is_empty(
  format($$ select 1 from public.rutinas_de_la_app(%L) where gimnasio_id = %L $$, :norte, :sur),
  'Solo rutinas de la cadena pedida');

select tests.como('socio.sur@ejemplo.test');
select is_empty(
  format($$ select 1 from public.rutinas_de_la_app(%L) where gimnasio_id = %L or autor_nombre is not null $$, :norte, :norte),
  'Un socio de otra cadena no obtiene rutinas de esa cadena ni nombres de sus entrenadores');
select is(privado.nombre_de_entrenador(:'elena', :norte), null,
  'Ni pidiendo el nombre directamente');

select tests.como('socio.centro@ejemplo.test');
select is(privado.nombre_de_entrenador(:'sabrina', :norte), null,
  'El nombre solo sale de quien es entrenador en esa cadena');
select is(privado.nombre_de_entrenador(:'elena', :norte), 'Elena E.',
  'Entre miembros activos de la cadena, el nombre con la inicial del apellido');

select tests.anonimo();
select throws_ok(format($$ select * from public.rutinas_de_la_app(%L) $$, :norte),
  '42501', null, 'Sin sesión no se leen');
reset role;

select * from finish();
rollback;
