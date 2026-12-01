-- C-05: el perfil de la cadena toma del registro la fecha de nacimiento y el sexo válidos.
begin;
\ir _helpers.psql

select plan(4);

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000000', 'f0000000-0000-4000-8000-000000000101', 'authenticated',
   'authenticated', 'registro.valido@ejemplo.test', '', now(), '{}'::jsonb,
   '{"nombre":"Dolores","apellido":"Registro","fecha_nacimiento":"1996-01-15","sexo":"femenino"}'::jsonb, now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'f0000000-0000-4000-8000-000000000102', 'authenticated',
   'authenticated', 'registro.invalido@ejemplo.test', '', now(), '{}'::jsonb,
   '{"nombre":"Bruno","fecha_nacimiento":"15/01/1996","sexo":"x"}'::jsonb, now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'f0000000-0000-4000-8000-000000000103', 'authenticated',
   'authenticated', 'registro.futuro@ejemplo.test', '', now(), '{}'::jsonb,
   '{"fecha_nacimiento":"2999-01-01","sexo":"otro"}'::jsonb, now(), now());

insert into public.membresia (usuario_id, gimnasio_id, rol)
values
  ('f0000000-0000-4000-8000-000000000101', 'b0000000-0000-4000-8000-000000000001', 'socio'),
  ('f0000000-0000-4000-8000-000000000102', 'b0000000-0000-4000-8000-000000000001', 'socio'),
  ('f0000000-0000-4000-8000-000000000103', 'b0000000-0000-4000-8000-000000000001', 'socio');

-- Requirement: Perfil creado al registrarse (escenario "Primera membresía en una cadena")
select results_eq(
  $$ select nombre, apellido, fecha_nacimiento, sexo::text from public.perfil_cadena
      where usuario_id = 'f0000000-0000-4000-8000-000000000101' $$,
  $$ values ('Dolores'::text, 'Registro'::text, '1996-01-15'::date, 'femenino') $$,
  'Primera membresía: el perfil toma nombre, apellido, fecha de nacimiento y sexo del registro'
);

-- Escenario "Datos del registro inválidos"
select results_eq(
  $$ select nombre, fecha_nacimiento, sexo::text from public.perfil_cadena
      where usuario_id = 'f0000000-0000-4000-8000-000000000102' $$,
  $$ values ('Bruno'::text, null::date, null::text) $$,
  'Datos inválidos: el perfil se crea igual, con fecha de nacimiento y sexo vacíos'
);
select results_eq(
  $$ select fecha_nacimiento, sexo::text from public.perfil_cadena
      where usuario_id = 'f0000000-0000-4000-8000-000000000103' $$,
  $$ values (null::date, 'otro') $$,
  'Fecha de nacimiento futura: queda vacía; el sexo válido se copia'
);

-- Una segunda cadena también parte del registro, no del perfil de la otra
update public.perfil_cadena set sexo = 'otro'
 where usuario_id = 'f0000000-0000-4000-8000-000000000101';
insert into public.membresia (usuario_id, gimnasio_id, rol)
values ('f0000000-0000-4000-8000-000000000101', 'b0000000-0000-4000-8000-000000000002', 'socio');
select results_eq(
  $$ select sexo::text from public.perfil_cadena
      where usuario_id = 'f0000000-0000-4000-8000-000000000101'
        and gimnasio_id = 'b0000000-0000-4000-8000-000000000002' $$,
  $$ values ('femenino') $$,
  'Segunda cadena: toma el sexo del registro, no el editado en la otra cadena'
);

select * from finish();
rollback;
