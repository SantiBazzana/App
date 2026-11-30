-- Spec aislamiento-entre-cadenas (C-02).
begin;
\ir _helpers.psql

select plan(12);

-- Requirement: Aislamiento de datos entre cadenas
select tests.como('socio.sur@ejemplo.test');
select is_empty(
  $$ select 1 from public.sede where gimnasio_id = 'b0000000-0000-4000-8000-000000000001' $$,
  'Socio de otra cadena: no ve las sedes de Cadena Norte'
);
select is_empty(
  $$ select 1 from public.gimnasio where id = 'b0000000-0000-4000-8000-000000000001' $$,
  'Socio de otra cadena: no ve Cadena Norte'
);
select is_empty(
  $$ select 1 from public.membresia where gimnasio_id = 'b0000000-0000-4000-8000-000000000001' $$,
  'Socio de otra cadena: no ve membresías de Cadena Norte'
);

select tests.como('jefe.sur@ejemplo.test');
update public.sede set nombre = 'Hackeada' where id = 'c0000000-0000-4000-8000-000000000001';
reset role;
select is(
  (select nombre from public.sede where id = 'c0000000-0000-4000-8000-000000000001'),
  'Centro', 'Administrador de otra cadena: la modificación no afecta filas'
);

select tests.como('socio.dos.cadenas@ejemplo.test');
select results_eq(
  $$ select nombre from public.gimnasio order by nombre $$,
  $$ values ('Cadena Norte'::text), ('Cadena Sur'::text) $$,
  'Persona en dos cadenas: ve las dos'
);

-- Requirement: Membresía dada de baja
select tests.como('socio.baja@ejemplo.test');
select is_empty(
  $$ select 1 from public.sede $$,
  'Socio dado de baja: no ve sedes'
);
reset role;
select isnt(
  (select baja_en from public.membresia where usuario_id = tests.id('socio.baja@ejemplo.test')),
  null, 'Socio dado de baja: la membresía sigue existiendo con fecha de baja'
);

-- Requirement: Alcance del superadministrador de plataforma
select tests.como('superadmin@ejemplo.test');
select public.admin_plataforma_crear_cadena('Cadena Oeste', 'cadena-oeste', null);
select results_eq(
  $$ select g.estado::text, g.modulo_qr_maquinas from public.gimnasio g where g.slug = 'cadena-oeste' $$,
  $$ values ('activo'::text, false) $$,
  'Alta de cadena: activa y con el módulo de QR apagado'
);

select tests.como('jefe.norte@ejemplo.test');
select throws_ok(
  $$ select public.admin_plataforma_crear_cadena('Pirata', 'pirata', null) $$,
  'P0001', 'SIN_PERMISO', 'Solo el superadmin crea cadenas'
);

select tests.como('socio.centro@ejemplo.test');
select throws_ok(
  $$ update public.perfil set es_superadmin = true where id = tests.id('socio.centro@ejemplo.test') $$,
  '42501', null, 'Autoasignación prohibida'
);

-- Requirement: Usuarios anónimos sin acceso
select tests.anonimo();
select throws_ok(
  $$ select 1 from public.gimnasio $$,
  '42501', null, 'Consulta anónima: sin permiso sobre cadenas'
);
select throws_ok(
  $$ select 1 from public.perfil $$,
  '42501', null, 'Consulta anónima: sin permiso sobre perfiles'
);

select * from finish();
rollback;
