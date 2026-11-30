-- Spec identidad-y-perfil (C-02).
begin;
\ir _helpers.psql

select plan(9);

-- Requirement: Perfil creado al registrarse
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', 'f0000000-0000-4000-8000-000000000099', 'authenticated',
        'authenticated', 'nuevo@ejemplo.test', '', now(), '{}'::jsonb,
        '{"nombre":"Nuevo","apellido":"Registro","es_superadmin":true}'::jsonb, now(), now());

select results_eq(
  $$ select unidad_peso::text, tema::text, tamano_texto, es_superadmin, nombre
       from public.perfil where id = 'f0000000-0000-4000-8000-000000000099' $$,
  $$ values ('kg', 'oscuro', 1.00::numeric, false, 'Nuevo') $$,
  'Registro nuevo: perfil con valores por defecto y sin tomar es_superadmin de los metadatos'
);
select is_empty(
  $$ select 1 from public.membresia where usuario_id = 'f0000000-0000-4000-8000-000000000099' $$,
  'Registro nuevo: sin membresías'
);

-- Requirement: Perfil propio
select tests.como('socio.centro@ejemplo.test');
update public.perfil set unidad_peso = 'lb' where id = tests.id('socio.centro@ejemplo.test');
select is(
  (select unidad_peso::text from public.perfil where id = tests.id('socio.centro@ejemplo.test')),
  'lb', 'Edición de preferencias: el socio cambia su unidad a libras'
);
select throws_ok(
  $$ update public.perfil set tutor_autorizado_en = now() where id = tests.id('socio.centro@ejemplo.test') $$,
  '42501', null, 'Campo reservado: no puede cargar la autorización del tutor'
);
select throws_ok(
  $$ update public.perfil set es_superadmin = true where id = tests.id('socio.centro@ejemplo.test') $$,
  '42501', null, 'Campo reservado: no puede hacerse superadmin'
);

-- Requirement: Perfil ajeno restringido
select is_empty(
  $$ select 1 from public.perfil where id = tests.id('socio.norte@ejemplo.test') $$,
  'Socio consulta a otro socio: no obtiene filas'
);
select is(
  (select count(*)::int from public.perfil), 1,
  'Un socio solo ve su propio perfil'
);

select tests.como('admin.centro1@ejemplo.test');
select results_eq(
  $$ select nombre, apellido from public.personas_de_mi_alcance('b0000000-0000-4000-8000-000000000001')
       where usuario_id = tests.id('socio.centro@ejemplo.test') $$,
  $$ values ('Santiago'::text, 'Socio Centro'::text) $$,
  'Administrador consulta a su personal: obtiene nombre y apellido'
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
