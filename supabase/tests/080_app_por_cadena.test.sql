-- C-51 app por cadena: perfil aislado por cadena, cadena suspendida y estado del servicio sin sesión.
begin;
\ir _helpers.psql

select plan(10);

-- Requirement: Perfil aislado por cadena
select tests.como('jefe.norte@ejemplo.test');
select results_eq(
  $$ select nombre from public.personas_de_mi_alcance('b0000000-0000-4000-8000-000000000001')
      where usuario_id = tests.id('socio.dos.cadenas@ejemplo.test') $$,
  $$ values ('Dolores'::text) $$,
  'Staff de Cadena Norte: ve el nombre cargado en Cadena Norte'
);

select tests.como('jefe.sur@ejemplo.test');
select results_eq(
  $$ select nombre from public.personas_de_mi_alcance('b0000000-0000-4000-8000-000000000002')
      where usuario_id = tests.id('socio.dos.cadenas@ejemplo.test') $$,
  $$ values ('Lola'::text) $$,
  'Staff de Cadena Sur: ve el nombre cargado en Cadena Sur, nunca el de Cadena Norte'
);
select is_empty(
  $$ select 1 from public.personas_de_mi_alcance('b0000000-0000-4000-8000-000000000001') $$,
  'Staff de Cadena Sur: no obtiene personas de Cadena Norte'
);

-- Superadmin ve los perfiles de las cadenas
select tests.como('superadmin@ejemplo.test');
select ok(
  (select count(*) from public.perfil_cadena) > 0,
  'El superadmin ve los perfiles de las cadenas'
);

-- Cadena suspendida: el perfil queda en solo lectura
reset role;
update public.gimnasio set estado = 'suspendido' where id = 'b0000000-0000-4000-8000-000000000001';
select tests.como('socio.centro@ejemplo.test');
update public.perfil_cadena set tema = 'claro'
 where usuario_id = tests.id('socio.centro@ejemplo.test');
select is(
  (select tema::text from public.perfil_cadena where usuario_id = tests.id('socio.centro@ejemplo.test')),
  'oscuro', 'Cadena suspendida: el socio lee su perfil pero no lo puede modificar'
);

-- Requirement: Usuarios anónimos sin acceso (excepción: estado del servicio)
select tests.anonimo();
select is(public.estado_servicio('cadena-sur')::text, 'activo',
  'Estado del servicio sin sesión: cadena activa');
select is(public.estado_servicio('cadena-norte')::text, 'suspendido',
  'Estado del servicio sin sesión: cadena suspendida');
select is(public.estado_servicio('no-existe')::text, 'borrada',
  'Cadena inexistente: mismo resultado que una de baja');
select throws_ok(
  $$ select 1 from public.perfil_cadena $$,
  '42501', null, 'Consulta anónima: sin permiso sobre perfiles de cadena'
);
select throws_ok(
  $$ select 1 from public.gimnasio $$,
  '42501', null, 'Consulta anónima: la lista de cadenas sigue cerrada'
);

select * from finish();
rollback;
