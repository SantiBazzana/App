-- C-36: spec equipo-y-sedes-del-gimnasio (equipo del alcance, sumar al equipo por email, sedes).
begin;
\ir _helpers.psql

select plan(19);

\set norte  '''b0000000-0000-4000-8000-000000000001'''
\set sur    '''b0000000-0000-4000-8000-000000000002'''
\set centro '''c0000000-0000-4000-8000-000000000001'''
\set sede_norte '''c0000000-0000-4000-8000-000000000002'''
\set vieja  '''c0000000-0000-4000-8000-000000000004'''
\set unica  '''c0000000-0000-4000-8000-000000000003'''

-- -----------------------------------------------------------------------------
-- Requirement: Equipo del alcance
-- -----------------------------------------------------------------------------
select tests.como('jefe.norte@ejemplo.test');
select results_eq(
  format($$ select email, rol::text from public.equipo_de_mi_alcance(%L) order by email $$, :norte),
  $$ values ('admin.centro1@ejemplo.test'::text, 'admin_sede'::text), ('admin.centro2@ejemplo.test', 'admin_sede'),
            ('admin.norte@ejemplo.test', 'admin_sede'),
            ('entrenador.centro@ejemplo.test', 'entrenador'), ('entrenador.dos@ejemplo.test', 'entrenador'),
            ('jefe.norte@ejemplo.test', 'jefe_admin') $$,
  'El jefe ve a todo el equipo de la cadena (jefes, admins y entrenadores)');
select results_eq(
  format($$ select s ->> 'nombre' from public.equipo_de_mi_alcance(%L) e, jsonb_array_elements(e.sedes) s
             where e.email = 'entrenador.dos@ejemplo.test' order by 1 $$, :norte),
  $$ values ('Centro'::text), ('Norte') $$,
  'Cada persona trae sus sedes');

select tests.como('admin.centro1@ejemplo.test');
select results_eq(
  format($$ select email, rol::text from public.equipo_de_mi_alcance(%L) order by email $$, :norte),
  $$ values ('admin.centro1@ejemplo.test'::text, 'admin_sede'::text), ('admin.centro2@ejemplo.test', 'admin_sede'),
            ('entrenador.centro@ejemplo.test', 'entrenador'), ('entrenador.dos@ejemplo.test', 'entrenador') $$,
  'La admin de Centro ve al equipo de Centro');

select tests.como('entrenador.centro@ejemplo.test');
select throws_ok(format($$ select * from public.equipo_de_mi_alcance(%L) $$, :norte),
  'P0001', 'SIN_PERMISO', 'La entrenadora no ve el equipo');
select tests.como('jefe.sur@ejemplo.test');
select throws_ok(format($$ select * from public.equipo_de_mi_alcance(%L) $$, :norte),
  'P0001', 'SIN_PERMISO', 'Otra cadena no ve el equipo');

-- -----------------------------------------------------------------------------
-- Requirement: Sumar al equipo por email
-- -----------------------------------------------------------------------------
select tests.como('admin.centro1@ejemplo.test');
select throws_ok(
  format($$ select public.sumar_al_equipo(%L, 'nadie@ejemplo.test', 'entrenador', %L) $$, :norte, :centro),
  'P0001', 'CUENTA_INEXISTENTE', 'Sin cuenta con ese email, avisa sin crear nada');
select lives_ok(
  format($$ select public.sumar_al_equipo(%L, ' Sin.Gimnasio@Ejemplo.test ', 'entrenador', %L) $$, :norte, :centro),
  'La admin suma como entrenadora de Centro a una cuenta que ya existe');
reset role;
select ok(
  exists (select 1 from public.membresia m join public.membresia_sede ms on ms.membresia_id = m.id and ms.baja_en is null
           where m.usuario_id = tests.id('sin.gimnasio@ejemplo.test') and m.rol = 'entrenador'
             and m.estado = 'activa' and ms.sede_id = :centro),
  'Queda con membresía de entrenadora activa en Centro');
select tests.como('admin.centro1@ejemplo.test');
select throws_ok(
  format($$ select public.sumar_al_equipo(%L, 'sin.gimnasio@ejemplo.test', 'entrenador', %L) $$, :norte, :centro),
  'P0001', 'MEMBRESIA_EXISTENTE', 'Sumarla dos veces a la misma sede es un error claro');
select throws_ok(
  format($$ select public.sumar_al_equipo(%L, 'sin.gimnasio@ejemplo.test', 'admin_sede', %L) $$, :norte, :centro),
  'P0001', 'SIN_PERMISO', 'La admin de sede no suma administradores');
select throws_ok(
  format($$ select public.sumar_al_equipo(%L, 'sin.gimnasio@ejemplo.test', 'entrenador', %L) $$, :norte, :sede_norte),
  'P0001', 'SIN_PERMISO', 'La admin de Centro no suma gente a Norte');
select throws_ok(
  format($$ select public.sumar_al_equipo(%L, 'sin.gimnasio@ejemplo.test', 'socio', %L) $$, :norte, :centro),
  'P0001', 'ROL_INVALIDO', 'Por acá solo se suman entrenadores y admins de sede');

select tests.como('jefe.norte@ejemplo.test');
select lives_ok(
  format($$ select public.sumar_al_equipo(%L, 'sin.gimnasio@ejemplo.test', 'admin_sede', %L) $$, :norte, :sede_norte),
  'El jefe suma una admin de sede');
select throws_ok(
  format($$ select public.sumar_al_equipo(%L, 'sin.gimnasio@ejemplo.test', 'entrenador', %L) $$, :norte, :vieja),
  'P0001', 'SEDE_CERRADA', 'No se suma gente a una sede cerrada');
select throws_ok(
  format($$ select public.sumar_al_equipo(%L, 'sin.gimnasio@ejemplo.test', 'entrenador', %L) $$, :norte, :unica),
  'P0001', 'SEDE_DE_OTRA_CADENA', 'No se suma gente a una sede de otra cadena');
select tests.como('jefe.sur@ejemplo.test');
select throws_ok(
  format($$ select public.sumar_al_equipo(%L, 'sin.gimnasio@ejemplo.test', 'entrenador', %L) $$, :norte, :centro),
  'P0001', 'SIN_PERMISO', 'El jefe de otra cadena no suma gente a Norte');

-- -----------------------------------------------------------------------------
-- Requirement: Sedes del alcance
-- -----------------------------------------------------------------------------
select tests.como('jefe.norte@ejemplo.test');
select results_eq(
  format($$ select nombre, estado::text, socios_activos, equipo, editable
              from public.sedes_de_mi_alcance(%L) order by nombre $$, :norte),
  $$ values ('Centro'::text, 'activa'::text, 3, 5, true), ('Norte', 'activa', 2, 3, true), ('Vieja', 'cerrada', 0, 0, false) $$,
  'El jefe ve todas las sedes con socios activos y equipo');
select tests.como('admin.centro1@ejemplo.test');
select results_eq(
  format($$ select nombre, editable from public.sedes_de_mi_alcance(%L) $$, :norte),
  $$ values ('Centro'::text, true) $$,
  'La admin de Centro ve solo su sede');
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ select * from public.sedes_de_mi_alcance(%L) $$, :norte),
  'P0001', 'SIN_PERMISO', 'Un socio no ve las sedes del panel');

select * from finish();
rollback;
