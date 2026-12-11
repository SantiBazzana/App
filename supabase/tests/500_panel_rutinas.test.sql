-- C-39: specs rutinas-y-plantillas (Asignar una plantilla a varios socios, Solo el entrenador asigna,
-- Guardar una rutina desde el panel, Borrar una rutina para asignar) y rutinas-en-el-panel
-- (Asignaciones de la cadena para los administradores, Permisos de las acciones). Design D1 a D3.
begin;
\ir _helpers.psql

select plan(65);

\set norte    '''b0000000-0000-4000-8000-000000000001'''
\set sur      '''b0000000-0000-4000-8000-000000000002'''
\set centro_s '''c0000000-0000-4000-8000-000000000001'''
\set banca    '''f1000000-0000-4000-8000-000000000001'''
\set sentad   '''f1000000-0000-4000-8000-000000000002'''
\set curl     '''f1000000-0000-4000-8000-000000000008'''
\set g_norte  '''f1000000-0000-4000-8000-000000000101'''
\set personal '''f1000000-0000-4000-8000-000000000201'''
\set r_plat   '''f3000000-0000-4000-8000-000000000006'''
\set r_casa   '''f3000000-0000-4000-8000-000000000101'''
\set r_fuerza '''f3000000-0000-4000-8000-000000000201'''
\set r_plan   '''f3000000-0000-4000-8000-000000000202'''
\set r_propia '''f3000000-0000-4000-8000-000000000301'''

select tests.id('socio.centro@ejemplo.test') as santiago \gset
select tests.id('socio.menor@ejemplo.test') as mateo \gset
select tests.id('socio.dos.cadenas@ejemplo.test') as dolores \gset
select tests.id('socio.norte@ejemplo.test') as sabrina \gset
select tests.id('entrenador.centro@ejemplo.test') as elena \gset

-- Santiago y Dolores (sede Centro) le comparten sus datos a su entrenadora; Mateo (Centro) no.
-- Sabrina comparte, pero es de la sede Norte, donde Elena no trabaja.
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'santiago', :norte, 'compartir_entrenador', 'v-test'),
       (:'dolores', :norte, 'compartir_entrenador', 'v-test'),
       (:'sabrina', :norte, 'compartir_entrenador', 'v-test');

-- Plantilla del gimnasio de Cadena Sur, para probar el cruce entre cadenas.
insert into public.rutina (id, propietario, gimnasio_id, nombre, es_plantilla)
values ('f3500000-0000-4000-8000-000000000001', 'gimnasio', :sur, 'Rutina del Sur', true);

-- -----------------------------------------------------------------------------
-- Requirement: Secciones de Rutinas según el rol (rutinas_del_panel)
-- -----------------------------------------------------------------------------
select tests.como('entrenador.centro@ejemplo.test');
select results_eq(
  format($$ select asignadas, autor from public.rutinas_del_panel(%L) where id = %L $$, :norte, :r_plan),
  $$ values (1, 'Elena E.') $$,
  'La entrenadora ve su rutina para asignar, con su asignación activa y su nombre');
select results_eq(
  format($$ select cantidad, cardinality(primeros) from public.rutinas_del_panel(%L) where id = %L $$, :norte, :r_casa),
  $$ values (3, 3) $$,
  'Cada rutina trae la cantidad de ejercicios y los primeros nombres');
select isnt_empty(format($$ select 1 from public.rutinas_del_panel(%L) where id = %L $$, :norte, :r_plat),
  'Y las plantillas generales');
select tests.como('admin.centro1@ejemplo.test');
select is_empty(format($$ select 1 from public.rutinas_del_panel(%L) where id = %L $$, :norte, :r_plan),
  'La administradora no ve las rutinas para asignar de los entrenadores');
select results_eq(
  format($$ select autor from public.rutinas_del_panel(%L) where id = %L $$, :norte, :r_fuerza),
  $$ values ('Elena E.') $$,
  'Ve las plantillas de los entrenadores con su autor');
select tests.como('jefe.norte@ejemplo.test');
select is_empty(format($$ select 1 from public.rutinas_del_panel(%L) where propietario = 'socio' $$, :norte),
  'Nadie del staff ve las rutinas propias de los socios');
select is_empty(format($$ select 1 from public.rutinas_del_panel(%L) where id = 'f3500000-0000-4000-8000-000000000001' $$, :norte),
  'Ni plantillas de otra cadena');
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ select * from public.rutinas_del_panel(%L) $$, :norte),
  'P0001', 'SIN_PERMISO', 'Un socio no usa el listado del panel');

-- -----------------------------------------------------------------------------
-- Requirement: Asignaciones del entrenador (mis_asignaciones)
-- -----------------------------------------------------------------------------
select tests.como('entrenador.centro@ejemplo.test');
select results_eq(
  format($$ select rutina_nombre, socio_nombre, activa from public.mis_asignaciones(%L) where rutina_id = %L $$, :norte, :r_plan),
  $$ values ('Plan de Santiago · Semana 1', 'Santiago S.', true) $$,
  'La entrenadora ve sus asignaciones con el nombre del socio');
select tests.como('entrenador.dos@ejemplo.test');
select is_empty(format($$ select 1 from public.mis_asignaciones(%L) where rutina_id = %L $$, :norte, :r_plan),
  'Otro entrenador no ve las de Elena');
select tests.como('admin.centro1@ejemplo.test');
select throws_ok(format($$ select * from public.mis_asignaciones(%L) $$, :norte),
  'P0001', 'SIN_PERMISO', 'Una administradora que no es entrenadora no lo usa');

-- -----------------------------------------------------------------------------
-- Requirement: Guardar una rutina desde el panel
-- -----------------------------------------------------------------------------
select tests.como('admin.centro1@ejemplo.test');
select public.guardar_rutina_panel(null, :norte, 'plantilla_gimnasio', '  Principiantes · Semana 1 ', null,
  jsonb_build_array(
    jsonb_build_object('ejercicio_id', :g_norte, 'series_objetivo', 3, 'reps_min', 10, 'reps_max', 12),
    jsonb_build_object('ejercicio_id', :sentad, 'series_objetivo', 3, 'reps_objetivo', 8, 'peso_objetivo_kg', 40))
) as r_nueva \gset
select results_eq(
  format($$ select propietario::text, es_plantilla, nombre from public.rutina where id = %L $$, :'r_nueva'),
  $$ values ('gimnasio', true, 'Principiantes · Semana 1') $$,
  'La administradora crea una plantilla del gimnasio, con el nombre sin espacios en los extremos');
select results_eq(
  format($$ select ejercicio_id, orden from public.ejercicio_de_rutina where rutina_id = %L order by orden $$, :'r_nueva'),
  format($$ values (%L::uuid, 1), (%L::uuid, 2) $$, :g_norte, :sentad),
  'Con sus dos ejercicios en orden');

select lives_ok(format($$ select public.guardar_rutina_panel(%L, %L, 'plantilla_gimnasio', 'Rutina de la casa', 'Nueva versión', %L) $$,
  :r_casa, :norte, jsonb_build_array(jsonb_build_object('ejercicio_id', :banca, 'series_objetivo', 4))),
  'La administradora edita "Rutina de la casa"');
select results_eq(
  format($$ select count(*)::int from public.ejercicio_de_rutina where rutina_id = %L $$, :r_casa),
  $$ values (1) $$,
  'La lista de ejercicios se reemplaza entera');

select throws_ok(format($$ select public.guardar_rutina_panel(null, %L, 'para_asignar', 'X', null, '[]') $$, :norte),
  'P0001', 'SIN_PERMISO', 'Una administradora que no es entrenadora no crea rutinas para asignar');
select throws_ok(format($$ select public.guardar_rutina_panel(null, %L, 'plantilla_gimnasio', 'X', null, '[]') $$, :sur),
  'P0001', 'SIN_PERMISO', 'Ni plantillas en otra cadena');

select tests.como('entrenador.centro@ejemplo.test');
select throws_ok(format($$ select public.guardar_rutina_panel(null, %L, 'plantilla_gimnasio', 'X', null, '[]') $$, :norte),
  'P0001', 'SIN_PERMISO', 'La entrenadora no guarda plantillas del gimnasio');
select throws_ok(format($$ select public.guardar_rutina_panel(%L, %L, 'plantilla_gimnasio', 'X', null, '[]') $$, :r_casa, :norte),
  'P0001', 'SIN_PERMISO', 'Ni edita "Rutina de la casa"');

select public.guardar_rutina_panel(null, :norte, 'para_asignar', 'Cardio intervalado', null,
  jsonb_build_array(jsonb_build_object('ejercicio_id', :banca, 'series_objetivo', 3))) as r_cardio \gset
select results_eq(
  format($$ select propietario::text, es_plantilla, usuario_id from public.rutina where id = %L $$, :'r_cardio'),
  format($$ values ('entrenador', false, %L::uuid) $$, :'elena'),
  'La entrenadora crea una rutina para asignar suya');
select public.guardar_rutina_panel(null, :norte, 'plantilla_entrenador', 'Movilidad de cadera', null, '[]') as r_movil \gset
select results_eq(
  format($$ select propietario::text, es_plantilla from public.rutina where id = %L $$, :'r_movil'),
  $$ values ('entrenador', true) $$,
  'Y una plantilla suya');

select throws_ok(format($$ select public.guardar_rutina_panel(%L, %L, 'para_asignar', 'Fuerza base 3 días', null, '[]') $$, :r_fuerza, :norte),
  'P0001', 'RUTINA_INEXISTENTE', 'No cambia una plantilla a rutina para asignar');
select throws_ok(format($$ select public.guardar_rutina_panel(%L, %L, 'para_asignar', 'Cardio', null, %L) $$,
  :'r_cardio', :norte, jsonb_build_array(jsonb_build_object('ejercicio_id', :personal))),
  'P0001', 'EJERCICIO_NO_PERMITIDO', 'Un ejercicio personal de un socio se rechaza');
select results_eq(
  format($$ select nombre, (select count(*)::int from public.ejercicio_de_rutina where rutina_id = r.id)
             from public.rutina r where r.id = %L $$, :'r_cardio'),
  $$ values ('Cardio intervalado', 1) $$,
  'Y la rutina no cambia');
select throws_ok(format($$ select public.guardar_rutina_panel(%L, %L, 'para_asignar', 'Cardio', null, %L) $$,
  :'r_cardio', :norte, jsonb_build_array(jsonb_build_object('ejercicio_id', :banca, 'reps_min', 12, 'reps_max', 8))),
  '23514', null, 'Un rango invertido se rechaza');
select throws_ok(format($$ select public.guardar_rutina_panel(null, %L, 'otra_cosa', 'X', null, '[]') $$, :norte),
  'P0001', 'DATOS_INVALIDOS', 'Un tipo desconocido se rechaza');

select tests.como('entrenador.dos@ejemplo.test');
select throws_ok(format($$ select public.guardar_rutina_panel(%L, %L, 'plantilla_entrenador', 'Mía', null, '[]') $$, :r_fuerza, :norte),
  'P0001', 'SIN_PERMISO', 'Otro entrenador no edita la plantilla de Elena');

select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ select public.guardar_rutina_panel(null, %L, 'plantilla_entrenador', 'X', null, '[]') $$, :norte),
  'P0001', 'SIN_PERMISO', 'Un socio no guarda rutinas del panel');
select throws_ok(format($$ select public.guardar_rutina_panel(%L, %L, 'para_asignar', 'X', null, '[]') $$, :r_plan, :norte),
  'P0001', 'SIN_PERMISO', 'Ni la rutina que le asignaron');

-- -----------------------------------------------------------------------------
-- Requirement: Asignar una plantilla a varios socios
-- -----------------------------------------------------------------------------
select tests.como('entrenador.centro@ejemplo.test');
create temp table asig as
  select * from public.asignar_rutina(:r_casa, :norte, array[:'santiago', :'dolores']::uuid[]);
select results_eq('select count(*)::int from asig', $$ values (2) $$,
  'Asignar "Rutina de la casa" a dos socios devuelve dos asignaciones');
select results_eq(
  $$ select count(distinct rutina_id)::int from asig $$, $$ values (2) $$,
  'Cada socio recibe una rutina distinta');
select results_eq(
  format($$ select r.nombre from public.rutina r join asig a on a.rutina_id = r.id where a.socio_id = %L $$, :'santiago'),
  $$ values ('Rutina de la casa · Santiago S.') $$,
  'La rutina lleva el nombre de la plantilla y el nombre visible del socio');
select results_eq(
  $$ select bool_and(r.propietario = 'entrenador' and not r.es_plantilla and r.origen_rutina_id = 'f3000000-0000-4000-8000-000000000101'
                     and r.usuario_id = 'a0000000-0000-4000-8000-000000000008')
       from public.rutina r join asig a on a.rutina_id = r.id $$,
  $$ values (true) $$,
  'Son rutinas para asignar de la entrenadora que apuntan a la plantilla');
select results_eq(
  $$ select count(*)::int from public.ejercicio_de_rutina d join asig a on a.rutina_id = d.rutina_id $$,
  $$ values (2) $$,
  'Con los ejercicios de la plantilla (uno por socio)');
select results_eq(
  $$ select bool_and(x.activa and x.entrenador_id = 'a0000000-0000-4000-8000-000000000008')
       from public.asignacion_rutina x join asig a on a.asignacion_id = x.id $$,
  $$ values (true) $$,
  'Y una asignación activa de la entrenadora para cada uno');

select tests.como('socio.centro@ejemplo.test');
select results_eq(
  $$ select r.nombre from public.rutina r where r.nombre like 'Rutina de la casa · %' order by 1 $$,
  $$ values ('Rutina de la casa · Santiago S.') $$,
  'Santiago ve su rutina y no la de Dolores');

-- Ajustar la rutina de un socio no cambia la de otro ni la plantilla.
select tests.como('entrenador.centro@ejemplo.test');
select rutina_id as r_santiago from asig where socio_id = :'santiago' \gset
select lives_ok(format($$ select public.guardar_rutina_panel(%L, %L, 'para_asignar', 'Rutina de la casa · Santiago S.', null, '[]') $$,
  :'r_santiago', :norte), 'La entrenadora ajusta la rutina de Santiago');
select results_eq(
  format($$ select count(*)::int from public.ejercicio_de_rutina d join asig a on a.rutina_id = d.rutina_id where a.socio_id = %L $$, :'dolores'),
  $$ values (1) $$, 'La de Dolores no cambia');
select results_eq(
  format($$ select count(*)::int from public.ejercicio_de_rutina where rutina_id = %L $$, :r_casa),
  $$ values (1) $$, 'Ni la plantilla');

-- Plantilla general, plantilla de otro entrenador y rutina para asignar propia.
select tests.como('entrenador.dos@ejemplo.test');
select results_eq(
  format($$ select count(*)::int from public.asignar_rutina(%L, 'b0000000-0000-4000-8000-000000000001', array[%L]::uuid[]) $$, :r_fuerza, :'sabrina'),
  $$ values (1) $$, 'Otro entrenador asigna la plantilla de Elena a una socia de su sede');
select tests.como('entrenador.centro@ejemplo.test');
select results_eq(
  format($$ select count(*)::int from public.asignar_rutina(%L, 'b0000000-0000-4000-8000-000000000001', array[%L]::uuid[]) $$, :r_plat, :'santiago'),
  $$ values (1) $$, 'Una plantilla general también se asigna');
select results_eq(
  format($$ select rutina_id = %L from public.asignar_rutina(%L, 'b0000000-0000-4000-8000-000000000001', array[%L]::uuid[]) $$, :'r_cardio', :'r_cardio', :'dolores'),
  $$ values (true) $$, 'Una rutina para asignar propia se asigna tal cual, sin copiarla');

-- Todo o nada.
select throws_ok(format($$ select * from public.asignar_rutina(%L, 'b0000000-0000-4000-8000-000000000001', array[%L, %L]::uuid[]) $$, :r_fuerza, :'santiago', :'mateo'),
  'P0001', 'SOCIO_NO_ASIGNABLE', 'Un socio sin consentimiento hace fallar toda la asignación');
select results_eq(
  format($$ select count(*)::int from public.asignacion_rutina where socio_id = %L and entrenador_id = %L
             and rutina_id in (select id from public.rutina where origen_rutina_id = %L) $$, :'santiago', :'elena', :r_fuerza),
  $$ values (0) $$, 'Y no queda ninguna asignación para el que sí podía');
select throws_ok(format($$ select * from public.asignar_rutina(%L, 'b0000000-0000-4000-8000-000000000001', array[%L]::uuid[]) $$, :r_fuerza, :'sabrina'),
  'P0001', 'SOCIO_NO_ASIGNABLE', 'Una socia de otra sede no se puede asignar');
select throws_ok(format($$ select * from public.asignar_rutina(%L, 'b0000000-0000-4000-8000-000000000001', array[%L, %L]::uuid[]) $$, :r_plan, :'dolores', :'santiago'),
  'P0001', 'YA_ASIGNADA', 'Santiago ya tiene "Plan de Santiago · Semana 1": no se asigna a ninguno');
select results_eq(
  format($$ select count(*)::int from public.asignacion_rutina where rutina_id = %L and socio_id = %L $$, :r_plan, :'dolores'),
  $$ values (0) $$, 'Dolores tampoco la recibe');
select throws_ok('select * from public.asignar_rutina(''f3500000-0000-4000-8000-000000000001'', ''b0000000-0000-4000-8000-000000000001'', array[''a0000000-0000-4000-8000-000000000009'']::uuid[])',
  'P0001', 'RUTINA_INEXISTENTE', 'Una plantilla de otra cadena se informa como inexistente');
select throws_ok(format($$ select * from public.asignar_rutina(%L, 'b0000000-0000-4000-8000-000000000001', array[%L]::uuid[]) $$, :r_propia, :'santiago'),
  'P0001', 'RUTINA_INEXISTENTE', 'La rutina propia de un socio también');
select throws_ok(format($$ select * from public.asignar_rutina(%L, 'b0000000-0000-4000-8000-000000000001', '{}'::uuid[]) $$, :r_casa),
  'P0001', 'DATOS_INVALIDOS', 'Sin socios no se asigna');

-- -----------------------------------------------------------------------------
-- Requirement: Solo el entrenador asigna
-- -----------------------------------------------------------------------------
select tests.como('admin.centro1@ejemplo.test');
select throws_ok(format($$ select * from public.asignar_rutina(%L, 'b0000000-0000-4000-8000-000000000001', array[%L]::uuid[]) $$, :r_casa, :'santiago'),
  'P0001', 'SIN_PERMISO', 'La administradora no asigna');
select tests.como('jefe.norte@ejemplo.test');
select throws_ok(format($$ select * from public.asignar_rutina(%L, 'b0000000-0000-4000-8000-000000000001', array[%L]::uuid[]) $$, :r_casa, :'santiago'),
  'P0001', 'SIN_PERMISO', 'El Jefe tampoco');

-- -----------------------------------------------------------------------------
-- Requirement: Asignaciones de la cadena para los administradores
-- -----------------------------------------------------------------------------
select results_eq(
  format($$ select count(*)::int from public.asignaciones_de_mi_alcance(%L) $$, :norte),
  $$ select count(*)::int from public.asignacion_rutina where gimnasio_id = 'b0000000-0000-4000-8000-000000000001' and activa $$,
  'El Jefe ve todas las asignaciones activas de la cadena');
select results_eq(
  format($$ select socio_nombre, entrenador_nombre from public.asignaciones_de_mi_alcance(%L) where rutina_id = %L $$, :norte, :r_plan),
  $$ values ('Santiago S.', 'Elena E.') $$,
  'Con el nombre visible del socio y de la entrenadora');
select results_eq(
  format($$ select count(*)::int from public.asignaciones_de_mi_alcance(%L, %L) $$, :norte, :'elena'),
  format($$ select count(*)::int from public.asignacion_rutina where entrenador_id = %L and activa $$, :'elena'),
  'Filtradas por entrenadora');
select tests.como('admin.norte@ejemplo.test');
select results_eq(
  format($$ select count(*)::int from public.asignaciones_de_mi_alcance(%L) where socio_id = %L $$, :norte, :'santiago'),
  $$ values (0) $$,
  'La administradora de la sede Norte no ve las de Santiago, que es socio de Centro');
select tests.como('entrenador.centro@ejemplo.test');
select throws_ok(format($$ select * from public.asignaciones_de_mi_alcance(%L) $$, :norte),
  'P0001', 'SIN_PERMISO', 'La entrenadora no usa el listado de la cadena');

-- -----------------------------------------------------------------------------
-- Requirement: Borrar una rutina para asignar
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select public.copiar_rutina(:r_plan, :norte) as r_copia \gset
select tests.como('entrenador.centro@ejemplo.test');
select lives_ok(format($$ select public.borrar_rutina_panel(%L) $$, :r_plan), 'La entrenadora borra "Plan de Santiago · Semana 1"');
reset role;
select results_eq(
  format($$ select activa, desactivada_en is not null from public.asignacion_rutina where rutina_id = %L $$, :r_plan),
  $$ values (false, true) $$,
  'Su asignación queda inactiva, con fecha');
select tests.como('entrenador.centro@ejemplo.test');
select results_eq(
  format($$ select activa, desactivada_en is not null from public.mis_asignaciones(%L) where rutina_id = %L $$, :norte, :r_plan),
  $$ values (false, true) $$,
  'En sus asignaciones aparece inactiva, con la fecha');
select tests.como('socio.centro@ejemplo.test');
select is_empty(format($$ select 1 from public.rutina where id = %L $$, :r_plan), 'Santiago deja de verla');
select isnt_empty(format($$ select 1 from public.rutina where id = %L and borrado_en is null $$, :'r_copia'),
  'Y conserva su copia');

select tests.como('entrenador.centro@ejemplo.test');
select throws_ok(format($$ select public.borrar_rutina_panel(%L) $$, :r_casa),
  'P0001', 'SIN_PERMISO', 'La entrenadora no borra una plantilla del gimnasio');
select tests.como('admin.centro1@ejemplo.test');
select lives_ok(format($$ select public.borrar_rutina_panel(%L) $$, :r_casa), 'La administradora sí');

-- -----------------------------------------------------------------------------
-- Cadena suspendida
-- -----------------------------------------------------------------------------
reset role;
update public.gimnasio set estado = 'suspendido' where id = :norte;
select tests.como('entrenador.centro@ejemplo.test');
select throws_ok(format($$ select * from public.asignar_rutina(%L, 'b0000000-0000-4000-8000-000000000001', array[%L]::uuid[]) $$, :r_fuerza, :'dolores'),
  'P0001', 'CADENA_SUSPENDIDA', 'Con la cadena suspendida no se asigna');

select * from finish();
rollback;
