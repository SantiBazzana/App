-- Spec aislamiento-entre-cadenas: cadena suspendida en solo lectura (C-02, D5).
begin;
\ir _helpers.psql

select plan(5);

update public.gimnasio set estado = 'suspendido' where id = 'b0000000-0000-4000-8000-000000000001';

select tests.como('socio.centro@ejemplo.test');
select ok(
  (select count(*) from public.sede) >= 2,
  'Lectura permitida: el socio ve las sedes de su cadena suspendida'
);

select tests.como('jefe.norte@ejemplo.test');
select throws_ok(
  $$ select public.crear_sede('b0000000-0000-4000-8000-000000000001', 'Nueva', null, null) $$,
  'P0001', 'CADENA_SUSPENDIDA', 'Escritura rechazada: el jefe no puede crear sedes'
);

update public.sede set nombre = 'Cambio' where id = 'c0000000-0000-4000-8000-000000000001';
update public.gimnasio set nombre_app = 'Cambio' where id = 'b0000000-0000-4000-8000-000000000001';
reset role;
select is(
  (select nombre from public.sede where id = 'c0000000-0000-4000-8000-000000000001'),
  'Centro', 'Escritura rechazada: editar una sede no tiene efecto'
);
select is(
  (select nombre_app from public.gimnasio where id = 'b0000000-0000-4000-8000-000000000001'),
  'Cadena Norte (ficticia)', 'Escritura rechazada: editar la marca no tiene efecto'
);

select tests.como('superadmin@ejemplo.test');
select lives_ok(
  $$ select public.admin_plataforma_cambiar_estado_cadena('b0000000-0000-4000-8000-000000000001', 'activo') $$,
  'El superadmin puede reactivar la cadena'
);

select * from finish();
rollback;
