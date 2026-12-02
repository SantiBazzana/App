-- C-12: spec rutinas-y-plantillas — reglas de datos (dueño coherente, límites, carpetas,
-- qué ejercicio usa cada rutina, superseries y tope de ejercicios). Se prueba como postgres:
-- son checks y triggers que valen para cualquiera; los permisos van en 190.
begin;
\ir _helpers.psql

select plan(37);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set banca      '''f1000000-0000-4000-8000-000000000001'''
\set curl       '''f1000000-0000-4000-8000-000000000008'''
\set g_norte    '''f1000000-0000-4000-8000-000000000101'''
\set p_centro   '''f1000000-0000-4000-8000-000000000201'''
\set p_dos      '''f1000000-0000-4000-8000-000000000202'''
\set carpeta    '''e9200000-0000-4000-8000-000000000001'''
\set carpeta_sur '''e9200000-0000-4000-8000-000000000002'''
\set r_socio    '''e9200000-0000-4000-8000-000000000011'''
\set r_plat     '''e9200000-0000-4000-8000-000000000012'''
\set r_entr     '''e9200000-0000-4000-8000-000000000013'''
\set r_sur      '''e9200000-0000-4000-8000-000000000014'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.sur@ejemplo.test') as socio_sur \gset
select tests.id('entrenador.centro@ejemplo.test') as entrenadora \gset

-- Requirement: Cuatro tipos de dueño de una rutina
select throws_ok(
  $$ insert into public.rutina (propietario, gimnasio_id, nombre) values ('socio', 'b0000000-0000-4000-8000-000000000001', 'Sin dueño') $$,
  '23514', null, 'Rutina del socio sin persona: rechazada');
select throws_ok(
  $$ insert into public.rutina (propietario, gimnasio_id, nombre, es_plantilla) values ('plataforma', 'b0000000-0000-4000-8000-000000000001', 'Con cadena', true) $$,
  '23514', null, 'Rutina de la plataforma con cadena: rechazada');
select throws_ok(
  format($$ insert into public.rutina (propietario, gimnasio_id, usuario_id, nombre, es_plantilla) values ('socio', %L, %L, 'Plantilla', true) $$, :norte, :'centro'),
  '23514', null, 'Rutina del socio como plantilla: rechazada');
select throws_ok(
  $$ insert into public.rutina (propietario, gimnasio_id, nombre, es_plantilla) values ('gimnasio', 'b0000000-0000-4000-8000-000000000001', 'No plantilla', false) $$,
  '23514', null, 'Rutina del gimnasio que no es plantilla: rechazada');
select lives_ok(
  format($$ insert into public.rutina (id, propietario, gimnasio_id, usuario_id, nombre, es_plantilla) values (%L, 'entrenador', %L, %L, 'Para asignar', false) $$, :r_entr, :norte, :'entrenadora'),
  'Rutina del entrenador para asignar: aceptada');

-- Requirement: Datos válidos de la rutina
insert into public.rutina (id, propietario, gimnasio_id, usuario_id, nombre)
values (:r_socio, 'socio', :norte, :'centro', 'Torso'),
       (:r_sur,   'socio', :sur,   :'socio_sur', 'Rutina sur');
insert into public.rutina (id, propietario, nombre, es_plantilla, clave)
values (:r_plat, 'plataforma', 'Plantilla general', true, 'plantilla-general');

select throws_ok(
  format($$ insert into public.rutina (propietario, gimnasio_id, usuario_id, nombre) values ('socio', %L, %L, '') $$, :norte, :'centro'),
  '23514', null, 'Nombre vacío: rechazado');
select throws_ok(
  format($$ insert into public.rutina (propietario, gimnasio_id, usuario_id, nombre) values ('socio', %L, %L, ' Torso') $$, :norte, :'centro'),
  '23514', null, 'Nombre con espacios en los extremos: rechazado');
select throws_ok(
  format($$ insert into public.rutina (propietario, gimnasio_id, usuario_id, nombre) values ('socio', %L, %L, repeat('x', 81)) $$, :norte, :'centro'),
  '23514', null, 'Nombre de más de 80 caracteres: rechazado');
select throws_ok(
  format($$ update public.rutina set notas = repeat('x', 2001) where id = %L $$, :r_socio),
  '23514', null, 'Notas de más de 2000 caracteres: rechazadas');
select lives_ok(
  format($$ insert into public.rutina (propietario, gimnasio_id, usuario_id, nombre) values ('socio', %L, %L, 'Torso') $$, :norte, :'centro'),
  'Dos rutinas con el mismo nombre: aceptadas');

-- Requirement: Plantillas generales y del gimnasio (clave estable)
select throws_ok(
  format($$ update public.rutina set clave = 'torso' where id = %L $$, :r_socio),
  '23514', null, 'Clave en una rutina que no es de la plataforma: rechazada');
select throws_ok(
  format($$ update public.rutina set clave = 'Mal Formada' where id = %L $$, :r_plat),
  '23514', null, 'Clave que no es kebab-case: rechazada');
select throws_ok(
  $$ insert into public.rutina (propietario, nombre, es_plantilla, clave) values ('plataforma', 'Otra', true, 'plantilla-general') $$,
  '23505', null, 'Clave repetida: rechazada');

-- Requirement: Carpetas de rutinas
insert into public.carpeta_rutina (id, gimnasio_id, usuario_id, nombre)
values (:carpeta, :norte, :'centro', 'Lunes y jueves'),
       (:carpeta_sur, :sur, :'socio_sur', 'Carpeta sur');

select throws_ok(
  format($$ insert into public.carpeta_rutina (gimnasio_id, usuario_id, nombre) values (%L, %L, repeat('x', 61)) $$, :norte, :'centro'),
  '23514', null, 'Nombre de carpeta de más de 60 caracteres: rechazado');
select throws_ok(
  format($$ update public.rutina set carpeta_id = %L where id = %L $$, :carpeta, :r_entr),
  '23514', null, 'Carpeta en una rutina que no es del socio: rechazada');
select throws_ok(
  format($$ update public.rutina set carpeta_id = %L where id = %L $$, :carpeta_sur, :r_socio),
  '23503', null, 'Carpeta de otra persona y otra cadena: rechazada');
select throws_ok(
  format($$ insert into public.rutina (propietario, gimnasio_id, usuario_id, carpeta_id, nombre) values ('socio', %L, %L, %L, 'Mezcla') $$, :sur, :'centro', :carpeta),
  '23503', null, 'Carpeta propia en una rutina de otra cadena: rechazada');
select lives_ok(
  format($$ update public.rutina set carpeta_id = %L where id = %L $$, :carpeta, :r_socio),
  'Carpeta propia en la misma cadena: aceptada');
delete from public.carpeta_rutina where id = :carpeta;
select ok(
  (select carpeta_id is null and borrado_en is null from public.rutina where id = :r_socio),
  'Borrar la carpeta deja la rutina sin carpeta, sin borrarla');

-- Requirement: Ejercicios de la rutina con objetivos
select lives_ok(
  format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, orden, series_objetivo, reps_min, reps_max, descanso_s)
            values (%L, %L, 1, 4, 8, 12, 90) $$, :r_socio, :banca),
  'Rango de repeticiones con series y descanso: aceptado');
select throws_ok(
  format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, reps_min, reps_max) values (%L, %L, 12, 8) $$, :r_socio, :banca),
  '23514', null, 'Rango invertido: rechazado');
select throws_ok(
  format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, reps_objetivo, reps_min, reps_max) values (%L, %L, 10, 8, 12) $$, :r_socio, :banca),
  '23514', null, 'Repeticiones fijas y rango a la vez: rechazado');
select throws_ok(
  format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, reps_min) values (%L, %L, 8) $$, :r_socio, :banca),
  '23514', null, 'Rango sin máximo: rechazado');
select throws_ok(
  format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, series_objetivo) values (%L, %L, 21) $$, :r_socio, :banca),
  '23514', null, 'Más de 20 series: rechazado');
select throws_ok(
  format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, descanso_s) values (%L, %L, 3601) $$, :r_socio, :banca),
  '23514', null, 'Descanso de más de una hora: rechazado');
select throws_ok(
  format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, peso_objetivo_kg) values (%L, %L, -1) $$, :r_socio, :banca),
  '23514', null, 'Peso negativo: rechazado');

-- Requirement: Superseries y circuitos
select throws_ok(
  format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, grupo_superserie) values (%L, %L, 0) $$, :r_socio, :curl),
  '23514', null, 'Grupo de superserie 0: rechazado');
select lives_ok(
  format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, orden, grupo_superserie) values (%L, %L, 2, 1), (%L, %L, 3, 1) $$,
         :r_socio, :curl, :r_socio, 'f1000000-0000-4000-8000-000000000006'),
  'Dos ejercicios en el grupo 1: aceptados como superserie');

-- Requirement: Qué ejercicios puede usar cada rutina
select throws_ok(
  format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id) values (%L, %L) $$, :r_plat, :g_norte),
  'P0001', 'EJERCICIO_NO_PERMITIDO', 'Rutina de la plataforma con un ejercicio del gimnasio: rechazada');
select throws_ok(
  format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id) values (%L, %L) $$, :r_entr, :p_centro),
  'P0001', 'EJERCICIO_NO_PERMITIDO', 'Rutina para asignar con un ejercicio personal: rechazada');
select lives_ok(
  format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id) values (%L, %L) $$, :r_entr, :g_norte),
  'Rutina del entrenador con un ejercicio del gimnasio de su cadena: aceptada');
select throws_ok(
  format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id) values (%L, %L) $$, :r_sur, :g_norte),
  'P0001', 'EJERCICIO_NO_PERMITIDO', 'Rutina de Sur con un ejercicio del gimnasio de Norte: rechazada');
select throws_ok(
  format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id) values (%L, %L) $$, :r_socio, :p_dos),
  'P0001', 'EJERCICIO_NO_PERMITIDO', 'Rutina del socio con un ejercicio personal ajeno: rechazada');
select lives_ok(
  format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id) values (%L, %L) $$, :r_socio, :p_centro),
  'Rutina del socio con su ejercicio personal: aceptada');
update public.ejercicio set borrado_en = now() where id = :p_centro;
select ok(
  exists (select 1 from public.ejercicio_de_rutina where rutina_id = :r_socio and ejercicio_id = :p_centro),
  'Ejercicio borrado después: sigue en la rutina');
select throws_ok(
  format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id) values (%L, %L) $$, :r_socio, :p_centro),
  'P0001', 'EJERCICIO_NO_PERMITIDO', 'Agregar un ejercicio borrado: rechazado');

-- Tope de 50 ejercicios por rutina
insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, orden)
select :r_plat, :banca, n from generate_series(1, 50) as n;
select throws_ok(
  format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id) values (%L, %L) $$, :r_plat, :banca),
  'P0001', 'DEMASIADOS_EJERCICIOS', 'El ejercicio 51: rechazado');

select * from finish();
rollback;
