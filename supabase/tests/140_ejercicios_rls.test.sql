-- C-09: spec biblioteca-de-ejercicios — quién ve y quién escribe cada ámbito,
-- ámbito y dueño fijos, borrado lógico, cadena suspendida y pedidos sin sesión.
begin;
\ir _helpers.psql

select plan(31);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set g_global   '''e9000000-0000-4000-8000-000000000001'''
\set g_norte    '''e9000000-0000-4000-8000-000000000002'''
\set g_sur      '''e9000000-0000-4000-8000-000000000003'''
\set p_centro   '''e9000000-0000-4000-8000-000000000004'''
\set p_dos      '''e9000000-0000-4000-8000-000000000005'''
\set p_baja     '''e9000000-0000-4000-8000-000000000006'''

-- Datos de prueba (como postgres).
insert into public.ejercicio (id, ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo)
values
  (:g_global, 'global',   null,  null, 'Test global',                'barra',     'pecho',      'peso_reps'),
  (:g_norte,  'gimnasio', :norte, null, 'Test del gimnasio norte',   'mancuerna', 'hombros',    'peso_reps'),
  (:g_sur,    'gimnasio', :sur,   null, 'Test del gimnasio sur',     'polea',     'dorsales',   'peso_reps'),
  (:p_centro, 'personal', :norte, tests.id('socio.centro@ejemplo.test'), 'Test personal centro', 'ninguno', 'abdominales', 'reps_peso_corporal'),
  (:p_dos,    'personal', :norte, tests.id('socio.dos.cadenas@ejemplo.test'), 'Test personal dos', 'ninguno', 'gluteos', 'reps_peso_corporal'),
  (:p_baja,   'personal', :norte, tests.id('socio.baja@ejemplo.test'), 'Test personal baja', 'ninguno', 'gemelos', 'reps_peso_corporal');

-- Requirement: Biblioteca global
select tests.como('socio.sur@ejemplo.test');
select isnt_empty(format('select 1 from public.ejercicio where id = %L', :g_global), 'Socio de Cadena Sur lee los globales');
select tests.como('jefe.norte@ejemplo.test');
update public.ejercicio set nombre = 'Cambiado por el jefe' where id = :g_global;
select throws_ok($$ insert into public.ejercicio (ambito, nombre, equipamiento, musculo_primario, tipo)
                    values ('global', 'Global del jefe', 'barra', 'pecho', 'peso_reps') $$,
  '42501', null, 'Jefe de Administradores no crea globales');
select tests.como('superadmin@ejemplo.test');
select lives_ok($$ insert into public.ejercicio (ambito, clave, nombre, equipamiento, musculo_primario, tipo)
                   values ('global', 'test-global-superadmin', 'Global del superadmin', 'barra', 'pecho', 'peso_reps') $$,
  'El superadmin crea globales');
update public.ejercicio set instrucciones = 'Instrucciones nuevas' where id = :g_global;
reset role;
select is((select nombre from public.ejercicio where id = :g_global), 'Test global', 'El jefe no edita un global');
select is((select instrucciones from public.ejercicio where id = :g_global), 'Instrucciones nuevas', 'El superadmin edita un global');

-- Requirement: Ejercicios del gimnasio
select tests.como('socio.centro@ejemplo.test');
select isnt_empty(format('select 1 from public.ejercicio where id = %L', :g_norte), 'Socio de Norte ve los del gimnasio de Norte');
select is_empty(format('select 1 from public.ejercicio where id = %L', :g_sur), 'Socio de Norte no ve los del gimnasio de Sur');
select tests.como('admin.centro1@ejemplo.test');
select lives_ok(format($$ insert into public.ejercicio (ambito, gimnasio_id, nombre, equipamiento, musculo_primario, tipo)
                          values ('gimnasio', %L, 'Sentadilla búlgara en cajón', 'mancuerna', 'cuadriceps', 'peso_reps') $$, :norte),
  'Admin de sede crea un ejercicio del gimnasio');
select throws_ok(format($$ insert into public.ejercicio (ambito, gimnasio_id, nombre, equipamiento, musculo_primario, tipo)
                           values ('gimnasio', %L, 'Intruso en Sur', 'barra', 'pecho', 'peso_reps') $$, :sur),
  '42501', null, 'Admin de Norte no crea ejercicios en Sur');
select tests.como('jefe.norte@ejemplo.test');
update public.ejercicio set instrucciones = 'Del jefe' where id = :g_norte;
select tests.como('socio.norte@ejemplo.test');
select isnt_empty($$ select 1 from public.ejercicio where nombre = 'Sentadilla búlgara en cajón' $$,
  'Todos los socios de Norte ven el ejercicio nuevo');
select tests.como('entrenador.centro@ejemplo.test');
select throws_ok(format($$ insert into public.ejercicio (ambito, gimnasio_id, nombre, equipamiento, musculo_primario, tipo)
                           values ('gimnasio', %L, 'Del entrenador', 'barra', 'pecho', 'peso_reps') $$, :norte),
  '42501', null, 'Entrenador no crea ejercicios del gimnasio');
select tests.como('socio.centro@ejemplo.test');
update public.ejercicio set nombre = 'Cambiado por el socio' where id = :g_norte;
select tests.como('superadmin@ejemplo.test');
select isnt_empty(format('select 1 from public.ejercicio where id = %L', :g_sur), 'El superadmin lee los del gimnasio');
reset role;
select is((select instrucciones from public.ejercicio where id = :g_norte), 'Del jefe', 'El jefe edita un ejercicio de su cadena');
select is((select nombre from public.ejercicio where id = :g_norte), 'Test del gimnasio norte', 'El socio no edita uno del gimnasio');

-- Requirement: Ejercicios personales
select tests.como('socio.centro@ejemplo.test');
select isnt_empty(format('select 1 from public.ejercicio where id = %L', :p_centro), 'El dueño ve su ejercicio personal');
select is_empty(format('select 1 from public.ejercicio where id = %L', :p_dos), 'Otro socio no ve un personal ajeno');
select lives_ok(format($$ insert into public.ejercicio (ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo)
                          values ('personal', %L, tests.id('socio.centro@ejemplo.test'), 'Remo con toalla', 'otro', 'dorsales', 'peso_reps') $$, :norte),
  'Un socio crea un ejercicio personal en su cadena');
select throws_ok(format($$ insert into public.ejercicio (ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo)
                           values ('personal', %L, tests.id('socio.centro@ejemplo.test'), 'En otra cadena', 'otro', 'dorsales', 'peso_reps') $$, :sur),
  '42501', null, 'No crea personales en una cadena de la que no es miembro');
select throws_ok(format($$ insert into public.ejercicio (ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo)
                           values ('personal', %L, tests.id('socio.norte@ejemplo.test'), 'A nombre de otro', 'otro', 'dorsales', 'peso_reps') $$, :norte),
  '42501', null, 'No crea personales a nombre de otra persona');
select tests.como('socio.baja@ejemplo.test');
select is_empty(format('select 1 from public.ejercicio where id = %L', :p_baja), 'Con la membresía de baja ya no ve sus personales');
select tests.como('jefe.norte@ejemplo.test');
select is_empty($$ select 1 from public.ejercicio where ambito = 'personal' $$, 'El jefe no ve personales');
select tests.como('superadmin@ejemplo.test');
select is_empty($$ select 1 from public.ejercicio where ambito = 'personal' $$, 'El superadmin no ve personales');

-- Requirement: Ámbito y dueño no cambian
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ update public.ejercicio set ambito = 'gimnasio', usuario_id = null where id = %L $$, :p_centro),
  '42501', null, 'No se cambia el ámbito');
select throws_ok(format($$ update public.ejercicio set gimnasio_id = %L where id = %L $$, :sur, :p_centro),
  '42501', null, 'No se cambia la cadena');

-- Requirement: Borrado lógico
select throws_ok(format($$ delete from public.ejercicio where id = %L $$, :p_centro),
  '42501', null, 'No hay borrado físico');
select lives_ok($$ update public.ejercicio set borrado_en = now() where nombre = 'Remo con toalla' $$,
  'El dueño borra su ejercicio (borrado lógico)');
select lives_ok(format($$ insert into public.ejercicio (ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo)
                          values ('personal', %L, tests.id('socio.centro@ejemplo.test'), 'Remo con toalla', 'otro', 'dorsales', 'peso_reps') $$, :norte),
  'Puede crear otro con el mismo nombre');

-- Requirement: Cadena suspendida
reset role;
update public.gimnasio set estado = 'suspendido' where id = :norte;
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ insert into public.ejercicio (ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo)
                           values ('personal', %L, tests.id('socio.centro@ejemplo.test'), 'En suspensión', 'otro', 'dorsales', 'peso_reps') $$, :norte),
  '42501', null, 'Cadena suspendida: el socio no crea personales');
update public.ejercicio set nombre = 'Cambio en suspensión' where id = :p_centro;
select isnt_empty(format($$ select 1 from public.ejercicio where id = %L and nombre = 'Test personal centro' $$, :p_centro),
  'Cadena suspendida: sigue leyendo sus ejercicios sin cambios');
select tests.como('jefe.norte@ejemplo.test');
select throws_ok(format($$ insert into public.ejercicio (ambito, gimnasio_id, nombre, equipamiento, musculo_primario, tipo)
                           values ('gimnasio', %L, 'Del jefe en suspensión', 'barra', 'pecho', 'peso_reps') $$, :norte),
  '42501', null, 'Cadena suspendida: el jefe no crea ejercicios del gimnasio');

-- Sin sesión
select tests.anonimo();
select throws_ok($$ select 1 from public.ejercicio $$, '42501', null, 'Sin sesión: no lee ejercicios');

select * from finish();
rollback;
