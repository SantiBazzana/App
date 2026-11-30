-- Spec invitaciones-a-la-cadena (C-02). El canje se prueba en C-07.
begin;
\ir _helpers.psql

select plan(11);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set centro '''c0000000-0000-4000-8000-000000000001'''
\set sede_norte '''c0000000-0000-4000-8000-000000000002'''

-- Requirement: Creación de invitaciones según el rol
select tests.como('admin.centro1@ejemplo.test');
select ok(
  (select codigo ~ '^[A-HJ-NP-Z2-9]{8}$'
     from public.crear_invitacion(:norte, 'socio', :centro, 50, now() + interval '30 days', null)),
  'Admin de sede invita socios: código único y legible de 8 caracteres'
);
select throws_ok(
  format($$ select * from public.crear_invitacion(%L, 'admin_sede', %L, 1, now() + interval '30 days', null) $$, :norte, :centro),
  'P0001', 'SIN_PERMISO', 'Admin de sede intenta invitar a un administrador'
);
select throws_ok(
  format($$ select * from public.crear_invitacion(%L, 'socio', %L, 50, now() + interval '30 days', null) $$, :norte, :sede_norte),
  'P0001', 'SIN_PERMISO', 'Sede ajena: el admin de Centro no invita para Norte'
);

select tests.como('entrenador.dos@ejemplo.test');
select throws_ok(
  format($$ select * from public.crear_invitacion(%L, 'socio', %L, 50, now() + interval '30 days', null) $$, :norte, :centro),
  'P0001', 'SIN_PERMISO', 'Entrenador intenta invitar'
);

-- Requirement: Invitación individual atada a un email
select tests.como('jefe.norte@ejemplo.test');
select * from public.crear_invitacion(:norte, 'socio', null, 1, now() + interval '30 days', 'Socia.Prueba@Ejemplo.test');
select results_eq(
  $$ select email, usos_max from public.invitacion where email like 'socia.prueba%' $$,
  $$ values ('socia.prueba@ejemplo.test'::text, 1) $$,
  'Invitación por persona: email normalizado y un solo uso'
);
select throws_ok(
  format($$ select * from public.crear_invitacion(%L, 'socio', null, 5, now() + interval '30 days', 'otra@ejemplo.test') $$, :norte),
  'P0001', 'USOS_INVALIDOS', 'Una invitación atada a email no puede tener más de un uso'
);
select is(
  (select count(distinct c.codigo)::int
     from (values ('uno@ejemplo.test'), ('dos@ejemplo.test'), ('tres@ejemplo.test')) e(email)
     cross join lateral public.crear_invitacion(:norte, 'socio', null, 1, now() + interval '30 days', e.email) c),
  3, 'Varias personas: tres códigos distintos'
);
select lives_ok(
  format($$ select * from public.crear_invitacion(%L, 'admin_sede', %L, 1, now() + interval '7 days', null) $$, :norte, :sede_norte),
  'El jefe puede invitar administradores de sede'
);

-- Requirement: Visibilidad de invitaciones
select tests.como('socio.centro@ejemplo.test');
select is_empty($$ select 1 from public.invitacion $$, 'Socio consulta invitaciones: ninguna fila');

select tests.como('admin.centro1@ejemplo.test');
select ok(
  exists (select 1 from public.invitacion where sede_id = :centro)
  and not exists (select 1 from public.invitacion where sede_id = :sede_norte),
  'Admin de sede ve las de su sede y no las de Norte'
);

select tests.como('jefe.sur@ejemplo.test');
select is_empty(
  format($$ select 1 from public.invitacion where gimnasio_id = %L $$, :norte),
  'Otra cadena no ve las invitaciones de Cadena Norte'
);

select * from finish();
rollback;
