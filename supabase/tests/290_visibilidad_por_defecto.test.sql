-- C-17: preferencia "visibles para mi entrenador por defecto" en perfil_cadena
-- (spec apariencia-y-preferencias, Requirement: Visibilidad por defecto para el entrenador).
begin;
\ir _helpers.psql

select plan(8);

select col_type_is('public', 'perfil_cadena', 'entrenos_visibles_entrenador', 'boolean', 'La columna existe y es boolean');
select col_not_null('public', 'perfil_cadena', 'entrenos_visibles_entrenador', 'La columna no admite null');

select tests.como('socio.norte@ejemplo.test');
select results_eq(
  $$ select entrenos_visibles_entrenador from public.perfil_cadena
      where usuario_id = tests.id('socio.norte@ejemplo.test')
        and gimnasio_id = 'b0000000-0000-4000-8000-000000000001' $$,
  $$ values (false) $$,
  'Apagada de entrada'
);

update public.perfil_cadena set entrenos_visibles_entrenador = true
 where usuario_id = tests.id('socio.norte@ejemplo.test')
   and gimnasio_id = 'b0000000-0000-4000-8000-000000000001';
select results_eq(
  $$ select entrenos_visibles_entrenador from public.perfil_cadena
      where usuario_id = tests.id('socio.norte@ejemplo.test')
        and gimnasio_id = 'b0000000-0000-4000-8000-000000000001' $$,
  $$ values (true) $$,
  'El socio activa la suya'
);

-- Preferencia por cadena
select tests.como('socio.dos.cadenas@ejemplo.test');
update public.perfil_cadena set entrenos_visibles_entrenador = true
 where usuario_id = tests.id('socio.dos.cadenas@ejemplo.test')
   and gimnasio_id = 'b0000000-0000-4000-8000-000000000001';
select results_eq(
  $$ select gimnasio_id::text, entrenos_visibles_entrenador from public.perfil_cadena
      where usuario_id = tests.id('socio.dos.cadenas@ejemplo.test') order by gimnasio_id $$,
  $$ values ('b0000000-0000-4000-8000-000000000001', true), ('b0000000-0000-4000-8000-000000000002', false) $$,
  'Preferencia por cadena: activarla en una no la cambia en la otra'
);

-- Nadie más la cambia ni la ve
select tests.como('socio.sur@ejemplo.test');
select is_empty(
  $$ select 1 from public.perfil_cadena where usuario_id = tests.id('socio.norte@ejemplo.test') $$,
  'Otra cadena: no ve el perfil del socio'
);

select tests.como('entrenador.centro@ejemplo.test');
update public.perfil_cadena set entrenos_visibles_entrenador = false
 where usuario_id = tests.id('socio.norte@ejemplo.test');
select tests.como('admin.norte@ejemplo.test');
update public.perfil_cadena set entrenos_visibles_entrenador = false
 where usuario_id = tests.id('socio.norte@ejemplo.test');
select tests.como('socio.centro@ejemplo.test');
update public.perfil_cadena set entrenos_visibles_entrenador = false
 where usuario_id = tests.id('socio.norte@ejemplo.test');

reset role;
select results_eq(
  $$ select entrenos_visibles_entrenador from public.perfil_cadena
      where usuario_id = tests.id('socio.norte@ejemplo.test')
        and gimnasio_id = 'b0000000-0000-4000-8000-000000000001' $$,
  $$ values (true) $$,
  'Entrenador, admin y otro socio de la cadena no la cambian'
);

-- Sin cambios en lo que el socio ya no puede tocar
select tests.como('socio.norte@ejemplo.test');
select throws_ok(
  $$ update public.perfil_cadena set tutor_autorizado_en = now()
      where usuario_id = tests.id('socio.norte@ejemplo.test') $$,
  '42501', null, 'El grant nuevo no abre otras columnas reservadas'
);

select * from finish();
rollback;
