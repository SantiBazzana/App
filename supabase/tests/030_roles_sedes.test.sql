-- Spec roles-y-alcance-por-sede (C-02): roles, sedes, staff y sedes habituales.
begin;
\ir _helpers.psql

select plan(25);

-- IDs del seed
\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur '''b0000000-0000-4000-8000-000000000002'''
\set centro '''c0000000-0000-4000-8000-000000000001'''
\set sede_norte '''c0000000-0000-4000-8000-000000000002'''
\set sede_sur '''c0000000-0000-4000-8000-000000000003'''
\set vieja '''c0000000-0000-4000-8000-000000000004'''

-- Requirement: Roles por cadena
select tests.como('admin.centro1@ejemplo.test');
select lives_ok(
  format($$ select public.alta_entrenador_en_sede(%L, %L) $$, tests.id('socio.centro@ejemplo.test'), :centro),
  'Socio y entrenador a la vez: el admin da de alta como entrenador a un socio'
);
reset role;
select is(
  (select count(*)::int from public.membresia
    where usuario_id = tests.id('socio.centro@ejemplo.test') and gimnasio_id = :norte and estado = 'activa'),
  2, 'Socio y entrenador a la vez: dos membresías activas, una por rol'
);

select tests.como('admin.centro1@ejemplo.test');
select throws_ok(
  format($$ select public.alta_entrenador_en_sede(%L, %L) $$, tests.id('entrenador.centro@ejemplo.test'), :centro),
  'P0001', 'MEMBRESIA_EXISTENTE', 'Rol repetido: ya es entrenador de Centro'
);

-- Requirement: Gestión de sedes
select tests.como('jefe.norte@ejemplo.test');
select lives_ok(
  format($$ select public.crear_sede(%L, 'Sur', null, null) $$, :norte),
  'Jefe crea una sede'
);
select is(
  (select estado::text from public.sede where gimnasio_id = :norte and nombre = 'Sur'),
  'activa', 'La sede creada queda activa en su cadena'
);

select tests.como('admin.centro1@ejemplo.test');
select throws_ok(
  format($$ select public.crear_sede(%L, 'Otra', null, null) $$, :norte),
  'P0001', 'SIN_PERMISO', 'Admin de sede intenta crear una sede'
);
update public.sede set direccion = 'Nueva 123' where id = :centro;
select is(
  (select direccion from public.sede where id = :centro),
  'Nueva 123', 'Admin de sede edita los datos de su sede'
);
update public.sede set direccion = 'Intrusa 1' where id = :sede_norte;
reset role;
select isnt(
  (select direccion from public.sede where id = :sede_norte),
  'Intrusa 1', 'Admin de sede no edita otra sede'
);

-- Requirement: Alta y baja de administradores de sede
select tests.como('jefe.norte@ejemplo.test');
select lives_ok(
  format($$ select public.alta_admin_sede(%L, %L) $$, tests.id('socio.norte@ejemplo.test'), :centro),
  'Jefe da de alta un tercer admin en Centro'
);
reset role;
select is(
  (select count(*)::int from public.membresia_sede ms join public.membresia m on m.id = ms.membresia_id
    where ms.sede_id = :centro and m.rol = 'admin_sede' and m.estado = 'activa' and ms.baja_en is null),
  3, 'Varios administradores en la misma sede'
);

select tests.como('admin.centro1@ejemplo.test');
select throws_ok(
  format($$ select public.alta_admin_sede(%L, %L) $$, tests.id('socio.centro@ejemplo.test'), :centro),
  'P0001', 'SIN_PERMISO', 'Admin de sede intenta crear otro admin'
);

-- Requirement: Alta y baja de entrenadores por sede
select tests.como('admin.norte@ejemplo.test');
select lives_ok(
  format($$ select public.alta_entrenador_en_sede(%L, %L) $$, tests.id('entrenador.centro@ejemplo.test'), :sede_norte),
  'Entrenador en dos sedes: el admin de Norte lo suma'
);
reset role;
select is(
  (select count(*)::int from public.membresia
    where usuario_id = tests.id('entrenador.centro@ejemplo.test') and rol = 'entrenador'),
  1, 'Entrenador en dos sedes: sigue siendo una sola membresía'
);

select tests.como('admin.centro1@ejemplo.test');
select throws_ok(
  format($$ select public.quitar_entrenador_de_sede(%L, %L) $$, tests.id('entrenador.dos@ejemplo.test'), :sede_norte),
  'P0001', 'SIN_PERMISO', 'Sede ajena: el admin de Centro no quita entrenadores de Norte'
);

select tests.como('admin.norte@ejemplo.test');
select public.quitar_entrenador_de_sede(tests.id('entrenador.centro@ejemplo.test'), :sede_norte);
select tests.como('admin.centro1@ejemplo.test');
select public.quitar_entrenador_de_sede(tests.id('entrenador.centro@ejemplo.test'), :centro);
reset role;
select is(
  (select estado::text from public.membresia
    where usuario_id = tests.id('entrenador.centro@ejemplo.test') and rol = 'entrenador'),
  'baja', 'Baja de la última sede: la membresía de entrenador queda en baja'
);

-- Requirement: La cadena nunca queda sin Jefe de Administradores
select tests.como('superadmin@ejemplo.test');
select throws_ok(
  format($$ select public.baja_jefe_admin(%L, %L) $$, tests.id('jefe.sur@ejemplo.test'), :sur),
  'P0001', 'ULTIMO_JEFE_ADMIN', 'Último jefe: no se puede dar de baja'
);
select tests.como('jefe.norte@ejemplo.test');
select throws_ok(
  format($$ select public.alta_jefe_admin(%L, %L) $$, tests.id('admin.norte@ejemplo.test'), :norte),
  'P0001', 'SIN_PERMISO', 'Solo el superadmin da de alta jefes'
);

-- Requirement: Sedes habituales del socio
select tests.como('socio.norte@ejemplo.test');
select lives_ok(
  format($$ select public.agregar_sede_habitual(%L) $$, :centro),
  'Socio agrega Centro a sus sedes'
);
select results_eq(
  $$ select ms.origen::text from public.membresia_sede ms join public.membresia m on m.id = ms.membresia_id
      where m.usuario_id = tests.id('socio.norte@ejemplo.test') and m.rol = 'socio' and ms.baja_en is null
      order by 1 $$,
  $$ values ('elegida'::text), ('elegida'::text) $$,
  'Socio elige dos sedes: ambas con origen elegida'
);
select throws_ok(
  format($$ select public.agregar_sede_habitual(%L) $$, :sede_sur),
  'P0001', 'SEDE_DE_OTRA_CADENA', 'Sede de otra cadena'
);
select throws_ok(
  format($$ select public.agregar_sede_habitual(%L) $$, :vieja),
  'P0001', 'SEDE_CERRADA', 'Sede cerrada'
);
select lives_ok(
  format($$ select public.quitar_sede_habitual(%L) $$, :centro),
  'Socio quita una sede habitual'
);

-- Requirement: Alcance de los administradores
select tests.como('admin.centro1@ejemplo.test');
select ok(
  not exists (select 1 from public.membresia where usuario_id = tests.id('socio.norte@ejemplo.test') and rol = 'socio'),
  'Admin de sede: no ve socios que solo tienen la sede Norte'
);
select ok(
  exists (select 1 from public.membresia where usuario_id = tests.id('socio.centro@ejemplo.test') and rol = 'socio'),
  'Admin de sede: ve socios de Centro'
);
select tests.como('jefe.norte@ejemplo.test');
select ok(
  exists (select 1 from public.membresia where usuario_id = tests.id('socio.norte@ejemplo.test')),
  'Jefe de Administradores: ve socios de todas sus sedes'
);

select * from finish();
rollback;
