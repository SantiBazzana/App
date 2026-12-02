-- C-12: spec rutinas-y-plantillas — quién ve y quién escribe cada tipo de rutina, carpetas y
-- ejercicios de la rutina; acceso cruzado entre cadenas y roles, baja, suspensión y sin sesión.
-- La rutina asignada (RN-RU-03) se prueba en 200, junto con las asignaciones.
begin;
\ir _helpers.psql

select plan(53);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set banca   '''f1000000-0000-4000-8000-000000000001'''
\set r_plat   '''e9300000-0000-4000-8000-000000000001'''
\set r_gym    '''e9300000-0000-4000-8000-000000000002'''
\set r_tpl    '''e9300000-0000-4000-8000-000000000003'''
\set r_asig   '''e9300000-0000-4000-8000-000000000004'''
\set r_centro '''e9300000-0000-4000-8000-000000000005'''
\set r_dos    '''e9300000-0000-4000-8000-000000000006'''
\set carpeta  '''e9300000-0000-4000-8000-000000000011'''
\set d_centro '''e9300000-0000-4000-8000-000000000021'''

-- Datos de prueba (como postgres).
insert into public.rutina (id, propietario, gimnasio_id, usuario_id, nombre, es_plantilla)
values
  (:r_plat,   'plataforma', null,   null, 'Zeta general', true),
  (:r_gym,    'gimnasio',   :norte, null, 'Zeta de la casa', true),
  (:r_tpl,    'entrenador', :norte, tests.id('entrenador.centro@ejemplo.test'), 'Zeta plantilla de Elena', true),
  (:r_asig,   'entrenador', :norte, tests.id('entrenador.centro@ejemplo.test'), 'Zeta para asignar', false),
  (:r_centro, 'socio',      :norte, tests.id('socio.centro@ejemplo.test'), 'Zeta de Santiago', false),
  (:r_dos,    'socio',      :norte, tests.id('socio.dos.cadenas@ejemplo.test'), 'Zeta de Dolores en Norte', false);
insert into public.carpeta_rutina (id, gimnasio_id, usuario_id, nombre)
values (:carpeta, :norte, tests.id('socio.centro@ejemplo.test'), 'Zeta carpeta');
insert into public.ejercicio_de_rutina (id, rutina_id, ejercicio_id, orden)
values (:d_centro, :r_centro, :banca, 1), (gen_random_uuid(), :r_gym, :banca, 1);
-- Santiago le comparte sus datos a su entrenadora: aun así ella no ve sus rutinas propias.
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (tests.id('socio.centro@ejemplo.test'), :norte, 'compartir_entrenador', 'v-test');

-- Requirement: Rutinas propias del socio / Plantillas generales y del gimnasio / Rutinas del entrenador
select tests.como('socio.centro@ejemplo.test');
select isnt_empty(format('select 1 from public.rutina where id = %L', :r_plat), 'Socio lee las plantillas generales');
select isnt_empty(format('select 1 from public.rutina where id = %L', :r_gym), 'Socio lee las plantillas de su gimnasio');
select isnt_empty(format('select 1 from public.rutina where id = %L', :r_tpl), 'Socio lee las plantillas de un entrenador de su cadena');
select is_empty(format('select 1 from public.rutina where id = %L', :r_asig), 'Socio sin asignación no ve la rutina para asignar');
select isnt_empty(format('select 1 from public.rutina where id = %L', :r_centro), 'Socio lee sus rutinas');
select isnt_empty(format('select 1 from public.ejercicio_de_rutina where rutina_id = %L', :r_gym), 'Socio lee los ejercicios de una plantilla');
select lives_ok(format($$ insert into public.rutina (propietario, gimnasio_id, usuario_id, nombre)
                          values ('socio', %L, tests.id('socio.centro@ejemplo.test'), 'Zeta nueva') $$, :norte),
  'Socio crea una rutina propia');
select lives_ok(format($$ update public.rutina set nombre = 'Zeta renombrada', carpeta_id = %L, orden = 2 where id = %L $$, :carpeta, :r_centro),
  'Socio renombra, ordena y guarda en una carpeta su rutina');
select throws_ok(format($$ update public.rutina set propietario = 'gimnasio' where id = %L $$, :r_centro),
  '42501', null, 'Socio no cambia el dueño de su rutina');
select throws_ok(format($$ update public.rutina set gimnasio_id = %L where id = %L $$, :sur, :r_centro),
  '42501', null, 'Socio no cambia la cadena de su rutina');
select throws_ok(format($$ update public.rutina set origen_rutina_id = %L where id = %L $$, :r_plat, :r_centro),
  '42501', null, 'Socio no cambia de dónde vino su rutina');
select throws_ok(format($$ delete from public.rutina where id = %L $$, :r_centro),
  '42501', null, 'No hay borrado físico de rutinas');
select throws_ok(format($$ insert into public.rutina (propietario, gimnasio_id, usuario_id, nombre)
                           values ('socio', %L, tests.id('socio.norte@ejemplo.test'), 'Ajena') $$, :norte),
  '42501', null, 'Socio no crea rutinas a nombre de otro');
select throws_ok(format($$ insert into public.rutina (propietario, gimnasio_id, nombre, es_plantilla)
                           values ('gimnasio', %L, 'Del socio', true) $$, :norte),
  '42501', null, 'Socio no crea plantillas del gimnasio');
update public.rutina set nombre = 'Cambiada por el socio' where id = :r_gym;
select lives_ok(format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, orden) values (%L, %L, 2) $$, :r_centro, :banca),
  'Socio agrega ejercicios a su rutina');
select throws_ok(format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id) values (%L, %L) $$, :r_gym, :banca),
  '42501', null, 'Socio no agrega ejercicios a una plantilla del gimnasio');
select throws_ok(format($$ update public.ejercicio_de_rutina set rutina_id = %L where id = %L $$, :r_gym, :d_centro),
  '42501', null, 'Socio no mueve un ejercicio a otra rutina');
select lives_ok(format($$ delete from public.ejercicio_de_rutina where id = %L $$, :d_centro),
  'Socio quita un ejercicio de su rutina');
select lives_ok(format($$ insert into public.carpeta_rutina (gimnasio_id, usuario_id, nombre) values (%L, tests.id('socio.centro@ejemplo.test'), 'Zeta otra') $$, :norte),
  'Socio crea una carpeta');
select throws_ok(format($$ insert into public.carpeta_rutina (gimnasio_id, usuario_id, nombre) values (%L, tests.id('socio.norte@ejemplo.test'), 'Ajena') $$, :norte),
  '42501', null, 'Socio no crea carpetas a nombre de otro');
select lives_ok(format($$ update public.rutina set borrado_en = now() where nombre = 'Zeta nueva' $$),
  'Socio borra su rutina (borrado lógico)');

select tests.como('socio.norte@ejemplo.test');
select is_empty(format('select 1 from public.rutina where id = %L', :r_centro), 'Otro socio de la cadena no ve rutinas ajenas');
select is_empty(format('select 1 from public.ejercicio_de_rutina where rutina_id = %L', :r_centro), 'Ni sus ejercicios');
select is_empty(format('select 1 from public.carpeta_rutina where id = %L', :carpeta), 'Ni sus carpetas');
update public.carpeta_rutina set nombre = 'Hackeada' where id = :carpeta;

select tests.como('socio.sur@ejemplo.test');
select isnt_empty(format('select 1 from public.rutina where id = %L', :r_plat), 'Socio de otra cadena lee las plantillas generales');
select is_empty(format('select 1 from public.rutina where id = %L', :r_gym), 'Socio de otra cadena no ve las plantillas del gimnasio');
select is_empty(format('select 1 from public.rutina where id = %L', :r_tpl), 'Ni las plantillas de sus entrenadores');

select tests.como('socio.dos.cadenas@ejemplo.test');
select is_empty(format($$ select 1 from public.rutina where usuario_id = tests.id('socio.dos.cadenas@ejemplo.test') and gimnasio_id = %L $$, :sur),
  'La socia de dos cadenas no tiene en Sur la rutina que creó en Norte');
select throws_ok(format($$ update public.rutina set gimnasio_id = %L where id = %L $$, :sur, :r_dos),
  '42501', null, 'Y no puede pasarla a la otra cadena');

select tests.como('entrenador.centro@ejemplo.test');
select is_empty(format('select 1 from public.rutina where id = %L', :r_centro), 'La entrenadora no ve las rutinas propias del socio, aunque le comparta sus datos');
select isnt_empty(format('select 1 from public.rutina where id = %L', :r_asig), 'La entrenadora ve su rutina para asignar');
select lives_ok(format($$ insert into public.rutina (propietario, gimnasio_id, usuario_id, nombre, es_plantilla)
                          values ('entrenador', %L, tests.id('entrenador.centro@ejemplo.test'), 'Zeta otra plantilla', true) $$, :norte),
  'La entrenadora crea plantillas');
select lives_ok(format($$ update public.rutina set notas = 'Notas de Elena' where id = %L $$, :r_tpl),
  'La entrenadora edita su plantilla');
select lives_ok(format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id) values (%L, %L) $$, :r_asig, :banca),
  'La entrenadora agrega ejercicios a su rutina para asignar');
select throws_ok(format($$ insert into public.rutina (propietario, gimnasio_id, usuario_id, nombre)
                           values ('socio', %L, tests.id('entrenador.centro@ejemplo.test'), 'Sin ser socia') $$, :norte),
  '42501', null, 'Sin membresía de socia no crea rutinas propias');

select tests.como('entrenador.dos@ejemplo.test');
select isnt_empty(format('select 1 from public.rutina where id = %L', :r_tpl), 'Otro entrenador ve la plantilla de Elena');
select is_empty(format('select 1 from public.rutina where id = %L', :r_asig), 'Pero no su rutina para asignar');
update public.rutina set nombre = 'Cambiada por otro entrenador' where id = :r_tpl;

select tests.como('admin.centro1@ejemplo.test');
select isnt_empty(format('select 1 from public.rutina where id = %L', :r_asig), 'El admin de sede lee las rutinas para asignar');
select is_empty(format('select 1 from public.rutina where id = %L', :r_centro), 'El admin no ve las rutinas propias de los socios');
select lives_ok(format($$ update public.rutina set notas = 'Del admin' where id = %L $$, :r_gym), 'El admin de sede edita las plantillas del gimnasio');
select throws_ok($$ insert into public.rutina (propietario, nombre, es_plantilla) values ('plataforma', 'Del admin', true) $$,
  '42501', null, 'El admin no crea plantillas generales');

select tests.como('jefe.sur@ejemplo.test');
select is_empty(format('select 1 from public.rutina where id = %L', :r_gym), 'El jefe de otra cadena no ve las plantillas del gimnasio');

select tests.como('superadmin@ejemplo.test');
select isnt_empty(format('select 1 from public.rutina where id = %L', :r_gym), 'El superadmin lee las plantillas del gimnasio');
select is_empty(format('select 1 from public.rutina where id = %L', :r_centro), 'El superadmin no ve las rutinas de los socios');
select lives_ok($$ insert into public.rutina (propietario, nombre, es_plantilla, clave) values ('plataforma', 'Zeta del superadmin', true, 'zeta-superadmin') $$,
  'El superadmin crea plantillas generales');

select tests.como('socio.baja@ejemplo.test');
select is_empty(format('select 1 from public.rutina where id = %L', :r_gym), 'Un socio dado de baja no ve las plantillas del gimnasio');

-- Los cambios rechazados en silencio por la RLS no se aplicaron.
reset role;
select is((select nombre from public.rutina where id = :r_gym), 'Zeta de la casa', 'El socio no cambió la plantilla del gimnasio');
select is((select nombre from public.rutina where id = :r_tpl), 'Zeta plantilla de Elena', 'Otro entrenador no cambió la plantilla de Elena');
select is((select nombre from public.carpeta_rutina where id = :carpeta), 'Zeta carpeta', 'Otro socio no cambió la carpeta');

-- Requirement: Cadena suspendida
update public.gimnasio set estado = 'suspendido' where id = :norte;
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ insert into public.rutina (propietario, gimnasio_id, usuario_id, nombre)
                           values ('socio', %L, tests.id('socio.centro@ejemplo.test'), 'En suspensión') $$, :norte),
  '42501', null, 'Cadena suspendida: el socio no crea rutinas');
select throws_ok(format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id) values (%L, %L) $$, :r_centro, :banca),
  '42501', null, 'Cadena suspendida: ni agrega ejercicios');
update public.rutina set nombre = 'Cambio en suspensión' where id = :r_centro;
select isnt_empty(format($$ select 1 from public.rutina where id = %L and nombre = 'Zeta renombrada' $$, :r_centro),
  'Cadena suspendida: sigue leyendo sus rutinas sin cambios');

-- Sin sesión
select tests.anonimo();
select throws_ok($$ select 1 from public.rutina $$, '42501', null, 'Sin sesión: no lee rutinas');

select * from finish();
rollback;
