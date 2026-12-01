-- Spec identidad-y-perfil (C-02, modificada en C-51: perfil por cadena).
begin;
\ir _helpers.psql

select plan(15);

-- Requirement: Perfil creado al registrarse
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', 'f0000000-0000-4000-8000-000000000099', 'authenticated',
        'authenticated', 'nuevo@ejemplo.test', '', now(), '{}'::jsonb,
        '{"nombre":"Nuevo","apellido":"Registro","es_superadmin":true}'::jsonb, now(), now());

select results_eq(
  $$ select es_superadmin from public.perfil where id = 'f0000000-0000-4000-8000-000000000099' $$,
  $$ values (false) $$,
  'Registro nuevo: existe la cuenta, sin tomar es_superadmin de los metadatos'
);
select is_empty(
  $$ select 1 from public.perfil_cadena where usuario_id = 'f0000000-0000-4000-8000-000000000099' $$,
  'Registro nuevo: sin perfiles de cadena'
);
select is_empty(
  $$ select 1 from public.membresia where usuario_id = 'f0000000-0000-4000-8000-000000000099' $$,
  'Registro nuevo: sin membresías'
);

-- Primera membresía en una cadena
insert into public.membresia (usuario_id, gimnasio_id, rol)
values ('f0000000-0000-4000-8000-000000000099', 'b0000000-0000-4000-8000-000000000001', 'socio');
select results_eq(
  $$ select nombre, apellido, unidad_peso::text, tema::text, tamano_texto
       from public.perfil_cadena
      where usuario_id = 'f0000000-0000-4000-8000-000000000099'
        and gimnasio_id = 'b0000000-0000-4000-8000-000000000001' $$,
  $$ values ('Nuevo'::text, 'Registro'::text, 'kg', 'oscuro', 1.00::numeric) $$,
  'Primera membresía: perfil de la cadena con valores por defecto y el nombre del registro'
);

-- Segunda cadena: no copia nada de la primera
update public.perfil_cadena set nombre = 'Cambiado', unidad_peso = 'lb'
 where usuario_id = 'f0000000-0000-4000-8000-000000000099'
   and gimnasio_id = 'b0000000-0000-4000-8000-000000000001';
insert into public.membresia (usuario_id, gimnasio_id, rol)
values ('f0000000-0000-4000-8000-000000000099', 'b0000000-0000-4000-8000-000000000002', 'socio');
select results_eq(
  $$ select nombre, unidad_peso::text from public.perfil_cadena
      where usuario_id = 'f0000000-0000-4000-8000-000000000099'
        and gimnasio_id = 'b0000000-0000-4000-8000-000000000002' $$,
  $$ values ('Nuevo'::text, 'kg') $$,
  'Segunda cadena: perfil con valores por defecto, sin copiar el de la otra cadena'
);

-- Requirement: Perfil propio
select tests.como('socio.dos.cadenas@ejemplo.test');
update public.perfil_cadena set unidad_peso = 'lb'
 where usuario_id = tests.id('socio.dos.cadenas@ejemplo.test')
   and gimnasio_id = 'b0000000-0000-4000-8000-000000000001';
select results_eq(
  $$ select gimnasio_id::text, unidad_peso::text from public.perfil_cadena
      where usuario_id = tests.id('socio.dos.cadenas@ejemplo.test') order by gimnasio_id $$,
  $$ values ('b0000000-0000-4000-8000-000000000001', 'lb'), ('b0000000-0000-4000-8000-000000000002', 'kg') $$,
  'Edición de preferencias: cambia en su perfil de esa cadena y no en el de la otra'
);
select throws_ok(
  $$ update public.perfil_cadena set tutor_autorizado_en = now()
      where usuario_id = tests.id('socio.dos.cadenas@ejemplo.test') $$,
  '42501', null, 'Campo reservado: no puede cargar la autorización del tutor'
);
select throws_ok(
  $$ update public.perfil_cadena set gimnasio_id = 'b0000000-0000-4000-8000-000000000002'
      where usuario_id = tests.id('socio.dos.cadenas@ejemplo.test') $$,
  '42501', null, 'Campo reservado: no puede mover su perfil a otra cadena'
);
select throws_ok(
  $$ update public.perfil set es_superadmin = true where id = tests.id('socio.dos.cadenas@ejemplo.test') $$,
  '42501', null, 'Campo reservado: no puede hacerse superadmin'
);
select throws_ok(
  $$ insert into public.perfil_cadena (usuario_id, gimnasio_id)
     values (tests.id('socio.dos.cadenas@ejemplo.test'), 'b0000000-0000-4000-8000-000000000001') $$,
  '42501', null, 'El socio no crea perfiles de cadena a mano'
);

-- Requirement: Perfil ajeno restringido
select tests.como('socio.centro@ejemplo.test');
select is_empty(
  $$ select 1 from public.perfil_cadena where usuario_id = tests.id('socio.norte@ejemplo.test') $$,
  'Socio consulta a otro socio: no obtiene filas'
);
select is(
  (select count(*)::int from public.perfil_cadena), 1,
  'Un socio de una sola cadena ve solo su propio perfil'
);

select tests.como('admin.centro1@ejemplo.test');
select results_eq(
  $$ select nombre, apellido from public.personas_de_mi_alcance('b0000000-0000-4000-8000-000000000001')
       where usuario_id = tests.id('socio.centro@ejemplo.test') $$,
  $$ values ('Santiago'::text, 'Socio Centro'::text) $$,
  'Administrador consulta a su personal: obtiene nombre y apellido del perfil de la cadena'
);
select is_empty(
  $$ select 1 from public.perfil_cadena where usuario_id = tests.id('socio.centro@ejemplo.test') $$,
  'El staff no lee el perfil de la cadena directamente'
);
select is(
  (select count(*)::int
     from information_schema.columns
    where table_schema = 'public'
      and table_name = 'personas_de_mi_alcance'),
  0,
  'personas_de_mi_alcance es una función, no una vista con columnas del perfil'
);

select * from finish();
rollback;
