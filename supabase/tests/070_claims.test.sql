-- Spec identidad-y-perfil: datos de sesión no autoritativos (C-02, D2).
begin;
\ir _helpers.psql

select plan(5);

-- Requirement: Token con cadenas y roles
select is(
  (select public.custom_access_token_hook(jsonb_build_object(
            'user_id', tests.id('entrenador.dos@ejemplo.test'),
            'claims', jsonb_build_object('sub', tests.id('entrenador.dos@ejemplo.test'), 'role', 'authenticated')))
     -> 'claims' -> 'cadenas'),
  jsonb_build_array(jsonb_build_object(
    'id', 'b0000000-0000-4000-8000-000000000001',
    'roles', jsonb_build_array('socio', 'entrenador'))),
  'Token con cadenas y roles: Cadena Norte con socio y entrenador'
);
select is(
  (select public.custom_access_token_hook(jsonb_build_object(
            'user_id', tests.id('sin.gimnasio@ejemplo.test'),
            'claims', jsonb_build_object('role', 'authenticated')))
     -> 'claims' -> 'cadenas'),
  '[]'::jsonb,
  'Sin membresías: lista de cadenas vacía'
);

-- Requirement: Rol revocado con token viejo
select tests.como('jefe.norte@ejemplo.test');
select public.baja_admin_sede(tests.id('admin.centro2@ejemplo.test'), 'c0000000-0000-4000-8000-000000000001');
-- El token "viejo" todavía dice que es admin de la cadena:
reset role;
select set_config('request.jwt.claims', jsonb_build_object(
  'sub', tests.id('admin.centro2@ejemplo.test'), 'role', 'authenticated',
  'cadenas', jsonb_build_array(jsonb_build_object(
    'id', 'b0000000-0000-4000-8000-000000000001', 'roles', jsonb_build_array('admin_sede'))))::text, true);
select set_config('role', 'authenticated', true);
select is_empty(
  $$ select 1 from public.invitacion $$,
  'Rol revocado con token viejo: no ve invitaciones'
);
select is_empty(
  $$ select 1 from public.membresia where usuario_id <> (select auth.uid()) $$,
  'Rol revocado con token viejo: no ve membresías ajenas'
);

reset role;
select ok(
  not has_function_privilege('authenticated', 'public.custom_access_token_hook(jsonb)', 'execute')
  and has_function_privilege('supabase_auth_admin', 'public.custom_access_token_hook(jsonb)', 'execute'),
  'El hook lo ejecuta solo supabase_auth_admin'
);

select * from finish();
rollback;
