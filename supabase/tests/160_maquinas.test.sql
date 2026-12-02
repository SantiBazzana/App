-- C-09: spec maquinas-de-la-sede — máquinas por sede, QR, permisos, módulo opcional y ejercicios.
begin;
\ir _helpers.psql

select plan(28);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set centro     '''c0000000-0000-4000-8000-000000000001'''
\set sede_norte '''c0000000-0000-4000-8000-000000000002'''
\set unica      '''c0000000-0000-4000-8000-000000000003'''
\set e_global    '''e9200000-0000-4000-8000-000000000001'''
\set e_norte     '''e9200000-0000-4000-8000-000000000002'''
\set e_sur       '''e9200000-0000-4000-8000-000000000003'''
\set e_personal  '''e9200000-0000-4000-8000-000000000004'''
\set e_borrado   '''e9200000-0000-4000-8000-000000000005'''
\set m_centro '''e9300000-0000-4000-8000-000000000001'''

-- Datos de prueba (como postgres): módulo encendido en Norte, apagado en Sur (predeterminado).
update public.gimnasio set modulo_qr_maquinas = true where id = :norte;
insert into public.ejercicio (id, ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo, borrado_en)
values
  (:e_global,   'global',   null,   null, 'Maq global',   'maquina', 'pecho', 'peso_reps', null),
  (:e_norte,    'gimnasio', :norte, null, 'Maq norte',    'maquina', 'pecho', 'peso_reps', null),
  (:e_sur,      'gimnasio', :sur,   null, 'Maq sur',      'maquina', 'pecho', 'peso_reps', null),
  (:e_personal, 'personal', :norte, tests.id('socio.centro@ejemplo.test'), 'Maq personal', 'maquina', 'pecho', 'peso_reps', null),
  (:e_borrado,  'global',   null,   null, 'Maq borrado',  'maquina', 'pecho', 'peso_reps', now());

-- Requirement: Máquinas por sede
select throws_ok(format($$ insert into public.maquina (gimnasio_id, sede_id, nombre) values (%L, %L, 'Cruzada') $$, :norte, :unica),
  '23503', null, 'Sede de otra cadena: rechazada');

-- Requirement: Quién gestiona las máquinas / Código QR único
select tests.como('admin.centro1@ejemplo.test');
select lives_ok(format($$ insert into public.maquina (id, gimnasio_id, sede_id, nombre, ubicacion)
                          values (%L, %L, %L, 'Banco plano 1', 'Planta baja') $$, :m_centro, :norte, :centro),
  'Admin de sede crea una máquina en su sede');
select throws_ok(format($$ insert into public.maquina (gimnasio_id, sede_id, nombre) values (%L, %L, 'Intrusa') $$, :norte, :sede_norte),
  '42501', null, 'Admin de sede no crea máquinas en otra sede');
select throws_ok(format($$ insert into public.maquina (gimnasio_id, sede_id, nombre, codigo_qr) values (%L, %L, 'Con QR propio', 'ELEGIDO') $$, :norte, :centro),
  '42501', null, 'Nadie elige el código QR');
select throws_ok(format($$ update public.maquina set codigo_qr = 'CAMBIADO' where id = %L $$, :m_centro),
  '42501', null, 'Nadie cambia el código QR');
select tests.como('jefe.norte@ejemplo.test');
select lives_ok(format($$ insert into public.maquina (gimnasio_id, sede_id, nombre) values (%L, %L, 'Prensa 45') $$, :norte, :sede_norte),
  'El jefe crea máquinas en cualquier sede de su cadena');
reset role;
select ok((select bool_and(codigo_qr ~ '^[A-HJ-NP-Z2-9]{12}$') from public.maquina where gimnasio_id = :norte),
  'Cada máquina recibe un código de 12 caracteres sin ambiguos');
select is((select count(distinct codigo_qr)::int from public.maquina), (select count(*)::int from public.maquina),
  'Los códigos QR no se repiten');
select tests.como('entrenador.centro@ejemplo.test');
select throws_ok(format($$ insert into public.maquina (gimnasio_id, sede_id, nombre) values (%L, %L, 'Del entrenador') $$, :norte, :centro),
  '42501', null, 'Entrenador no crea máquinas');
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ insert into public.maquina (gimnasio_id, sede_id, nombre) values (%L, %L, 'Del socio') $$, :norte, :centro),
  '42501', null, 'Socio no crea máquinas');
update public.maquina set nombre = 'Cambio del socio' where id = :m_centro;

-- Requirement: Quién ve las máquinas
select isnt_empty(format('select 1 from public.maquina where id = %L', :m_centro), 'Socio de la cadena ve las máquinas');
select tests.como('socio.sur@ejemplo.test');
select is_empty($$ select 1 from public.maquina $$, 'Socio de otra cadena no ve las máquinas');
select tests.como('superadmin@ejemplo.test');
select isnt_empty(format('select 1 from public.maquina where id = %L', :m_centro), 'El superadmin ve las máquinas');
reset role;
select is((select nombre from public.maquina where id = :m_centro), 'Banco plano 1', 'El socio no edita máquinas');

-- Requirement: Módulo de máquinas apagado
select tests.como('jefe.sur@ejemplo.test');
select throws_ok(format($$ insert into public.maquina (gimnasio_id, sede_id, nombre) values (%L, %L, 'Sin módulo') $$, :sur, :unica),
  '42501', null, 'Con el módulo apagado no se crean máquinas');

-- Requirement: Ejercicios de una máquina
select tests.como('jefe.norte@ejemplo.test');
select lives_ok(format($$ insert into public.maquina_ejercicio (maquina_id, ejercicio_id) values (%L, %L) $$, :m_centro, :e_global),
  'Asocia un ejercicio global');
select lives_ok(format($$ insert into public.maquina_ejercicio (maquina_id, ejercicio_id) values (%L, %L) $$, :m_centro, :e_norte),
  'Asocia un ejercicio del gimnasio de la misma cadena');
select throws_ok(format($$ insert into public.maquina_ejercicio (maquina_id, ejercicio_id) values (%L, %L) $$, :m_centro, :e_personal),
  'P0001', 'EJERCICIO_NO_VALIDO', 'No asocia un ejercicio personal');
select throws_ok(format($$ insert into public.maquina_ejercicio (maquina_id, ejercicio_id) values (%L, %L) $$, :m_centro, :e_sur),
  'P0001', 'EJERCICIO_NO_VALIDO', 'No asocia un ejercicio de otra cadena');
select throws_ok(format($$ insert into public.maquina_ejercicio (maquina_id, ejercicio_id) values (%L, %L) $$, :m_centro, :e_borrado),
  'P0001', 'EJERCICIO_NO_VALIDO', 'No asocia un ejercicio borrado');
select throws_ok(format($$ insert into public.maquina_ejercicio (maquina_id, ejercicio_id) values (%L, %L) $$, :m_centro, :e_global),
  '23505', null, 'No repite una asociación');
select tests.como('admin.norte@ejemplo.test');
select throws_ok(format($$ insert into public.maquina_ejercicio (maquina_id, ejercicio_id) values (%L, %L) $$, :m_centro, :e_norte),
  '42501', null, 'Admin de otra sede no toca los ejercicios de la máquina');
select tests.como('socio.centro@ejemplo.test');
select is((select count(*)::int from public.maquina_ejercicio where maquina_id = :m_centro), 2,
  'El socio ve los ejercicios de la máquina');
select tests.como('socio.sur@ejemplo.test');
select is_empty($$ select 1 from public.maquina_ejercicio $$, 'Otra cadena no ve los ejercicios de las máquinas');
select tests.como('admin.centro1@ejemplo.test');
select lives_ok(format($$ delete from public.maquina_ejercicio where maquina_id = %L and ejercicio_id = %L $$, :m_centro, :e_norte),
  'Quien gestiona la máquina le quita un ejercicio');

-- Borrado lógico de la máquina
select throws_ok(format($$ delete from public.maquina where id = %L $$, :m_centro), '42501', null, 'No hay borrado físico de máquinas');

-- Requirement: Cadena suspendida
reset role;
update public.gimnasio set estado = 'suspendido' where id = :norte;
select tests.como('jefe.norte@ejemplo.test');
select throws_ok(format($$ insert into public.maquina (gimnasio_id, sede_id, nombre) values (%L, %L, 'En suspensión') $$, :norte, :centro),
  '42501', null, 'Cadena suspendida: no se crean máquinas');
select isnt_empty(format('select 1 from public.maquina where id = %L', :m_centro), 'Cadena suspendida: se siguen leyendo');

select * from finish();
rollback;
