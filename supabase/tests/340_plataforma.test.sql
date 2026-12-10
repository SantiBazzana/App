-- C-08: spec plataforma-superadmin (acceso, cadenas, marca, sedes, Jefes, invitaciones, registro)
-- y el requirement de revocación de invitaciones-a-la-cadena.
begin;
\ir _helpers.psql

select plan(51);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set plan_demo '''d0000000-0000-4000-8000-000000000001'''
\set centro '''c0000000-0000-4000-8000-000000000001'''
\set vieja  '''c0000000-0000-4000-8000-000000000004'''
\set inv_centro '''e0000000-0000-4000-8000-000000000001'''

-- -----------------------------------------------------------------------------
-- Requirement: Acceso exclusivo del superadministrador — cada RPC rechaza al resto
-- -----------------------------------------------------------------------------
create temporary table llamadas (descripcion text, sql text) on commit drop;
insert into llamadas values
  ('crear cadena',        format($$ select public.admin_plataforma_crear_cadena('X', 'cadena-x', %L) $$, :plan_demo)),
  ('cambiar estado',      format($$ select public.admin_plataforma_cambiar_estado_cadena(%L, 'suspendido') $$, :norte)),
  ('cambiar plan',        format($$ select public.admin_plataforma_cambiar_plan(%L, %L) $$, :norte, :plan_demo)),
  ('actualizar marca',    format($$ select public.admin_plataforma_actualizar_marca(%L, 'N', 'App', '#112233', null) $$, :norte)),
  ('reabrir sede',        format($$ select public.admin_plataforma_reabrir_sede(%L) $$, :vieja)),
  ('revocar invitación',  format($$ select public.admin_plataforma_revocar_invitacion(%L) $$, :inv_centro)),
  ('usuario por email',   $$ select public.admin_plataforma_usuario_por_email('jefe.norte@ejemplo.test') $$),
  ('listar cadenas',      $$ select * from public.admin_plataforma_cadenas() $$),
  ('listar jefes',        format($$ select * from public.admin_plataforma_jefes(%L) $$, :norte)),
  ('revisar alta masiva', format($$ select * from public.admin_plataforma_revisar_alta_masiva(%L, array['a@ejemplo.test']) $$, :norte)),
  ('alta masiva',         format($$ select public.admin_plataforma_alta_masiva(%L, 'x.csv', '[]'::jsonb, 0) $$, :norte)),
  ('registrar envíos',    format($$ select public.admin_plataforma_registrar_envios(array[%L]::uuid[], null) $$, :inv_centro)),
  ('preparar reenvío',    format($$ select * from public.admin_plataforma_preparar_reenvio(array[%L]::uuid[]) $$, :inv_centro)),
  ('invitaciones de lote', $$ select * from public.admin_plataforma_invitaciones_lote(gen_random_uuid()) $$),
  ('listar lotes',        format($$ select * from public.admin_plataforma_lotes(%L) $$, :norte)),
  ('ver el registro',     $$ select * from public.admin_plataforma_registro() $$);
grant select on llamadas to authenticated, anon;

create or replace function pg_temp.rechazos(p_email text) returns setof text language plpgsql as $$
declare
  v record;
begin
  for v in select * from llamadas loop
    begin
      perform tests.como(p_email);
      execute v.sql;
      return next v.descripcion || ': sin error';
    exception when others then
      if sqlerrm <> 'SIN_PERMISO' then
        return next v.descripcion || ': ' || sqlerrm;
      end if;
    end;
  end loop;
  reset role;
end;
$$;

select is_empty($$ select * from pg_temp.rechazos('jefe.norte@ejemplo.test') $$,
  'Jefe de Administradores: SIN_PERMISO en cada RPC de plataforma');
select is_empty($$ select * from pg_temp.rechazos('admin.centro1@ejemplo.test') $$,
  'Admin de sede: SIN_PERMISO en cada RPC de plataforma');
select is_empty($$ select * from pg_temp.rechazos('entrenador.dos@ejemplo.test') $$,
  'Entrenador: SIN_PERMISO en cada RPC de plataforma');
select is_empty($$ select * from pg_temp.rechazos('socio.centro@ejemplo.test') $$,
  'Socio: SIN_PERMISO en cada RPC de plataforma');

select is(
  (select count(*)::int from information_schema.routine_privileges
    where grantee = 'anon' and routine_schema = 'public' and routine_name like 'admin\_plataforma\_%'),
  0, 'Sin sesión: anon no puede ejecutar ninguna RPC de plataforma');

-- Nada de lo anterior dejó registro.
select is((select count(*)::int from public.accion_plataforma), 0,
  'Las acciones rechazadas no dejan registro');

-- -----------------------------------------------------------------------------
-- Requirement: Alta y estado de cadenas
-- -----------------------------------------------------------------------------
select tests.como('superadmin@ejemplo.test');
select public.admin_plataforma_crear_cadena('Cadena Oeste', 'cadena-oeste', :plan_demo) as oeste \gset
select results_eq(
  format($$ select nombre, slug, estado::text, plan_id from public.gimnasio where id = %L $$, :'oeste'),
  format($$ values ('Cadena Oeste'::text, 'cadena-oeste'::text, 'activo'::text, %L::uuid) $$, :plan_demo),
  'Nueva cadena: activa con su plan');
select throws_ok(
  format($$ select public.admin_plataforma_crear_cadena('Otra', 'cadena-norte', %L) $$, :plan_demo),
  'P0001', 'SLUG_EN_USO', 'Slug repetido');
select throws_ok(
  format($$ select public.admin_plataforma_crear_cadena('Otra', 'Cadena Mal', %L) $$, :plan_demo),
  'P0001', 'SLUG_INVALIDO', 'Slug con formato inválido');
select throws_ok(
  $$ select public.admin_plataforma_crear_cadena('Otra', 'cadena-otra', gen_random_uuid()) $$,
  'P0001', 'PLAN_INEXISTENTE', 'Plan inexistente');

select lives_ok(
  format($$ select public.admin_plataforma_cambiar_estado_cadena(%L, 'suspendido') $$, :'oeste'),
  'Suspender una cadena');
select is((select estado::text from public.gimnasio where id = :'oeste'), 'suspendido', 'La cadena queda suspendida');

reset role;
insert into public.plan (id, nombre) values ('d0000000-0000-4000-8000-000000000099', 'Prueba C-08');
select tests.como('superadmin@ejemplo.test');
select lives_ok(
  format($$ select public.admin_plataforma_cambiar_plan(%L, 'd0000000-0000-4000-8000-000000000099') $$, :'oeste'),
  'Cambiar el plan');
select is((select plan_id from public.gimnasio where id = :'oeste'), 'd0000000-0000-4000-8000-000000000099'::uuid,
  'La cadena tiene el plan nuevo');

-- Listado
select results_eq(
  $$ select nombre, sedes, socios from public.admin_plataforma_cadenas() where slug = 'cadena-norte' $$,
  $$ select 'Cadena Norte'::text,
            (select count(*)::int from public.sede where gimnasio_id = 'b0000000-0000-4000-8000-000000000001'),
            (select count(*)::int from public.membresia where gimnasio_id = 'b0000000-0000-4000-8000-000000000001'
                and rol = 'socio' and estado = 'activa') $$,
  'Listado de cadenas con sedes y socios');

-- -----------------------------------------------------------------------------
-- Requirement: Marca de la cadena
-- -----------------------------------------------------------------------------
select lives_ok(
  format($$ select public.admin_plataforma_actualizar_marca(%L, 'Cadena Oeste', 'Oeste Fit', '#ff7a1a', %L) $$,
    :'oeste', :'oeste' || '/logo-1.png'),
  'Cargar la marca');
select results_eq(
  format($$ select nombre_app, color_acento, logo_path from public.gimnasio where id = %L $$, :'oeste'),
  format($$ values ('Oeste Fit'::text, '#ff7a1a'::text, %L::text) $$, :'oeste' || '/logo-1.png'),
  'La marca queda guardada');
select throws_ok(
  format($$ select public.admin_plataforma_actualizar_marca(%L, 'Cadena Oeste', 'Oeste Fit', 'naranja', null) $$, :'oeste'),
  'P0001', 'COLOR_INVALIDO', 'Color que no es hex de 6 dígitos');
select throws_ok(
  format($$ select public.admin_plataforma_actualizar_marca(%L, 'Cadena Oeste', 'Oeste Fit', '#ff7a1a', %L) $$,
    :'oeste', :norte || '/logo.png'),
  'P0001', 'LOGO_INVALIDO', 'El logo tiene que estar en la carpeta de la cadena');

-- Bucket de marcas (storage.buckets tiene RLS: se mira como postgres)
reset role;
select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'marcas' $$,
  $$ values (true, 1048576::bigint, array['image/png', 'image/jpeg', 'image/webp']) $$,
  'Bucket marcas: público, 1 MB, PNG, JPEG o WebP (sin SVG)');
select tests.como('superadmin@ejemplo.test');
select lives_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('marcas', %L) $$, :'oeste' || '/logo-2.png'),
  'El superadmin sube un logo');
select tests.como('jefe.norte@ejemplo.test');
select throws_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('marcas', %L) $$, :'oeste' || '/logo-jefe.png'),
  '42501', null, 'Un Jefe no sube logos en otra cadena (en la suya sí, C-37)');
-- Storage no deja borrar filas directo (solo por su API): se prueba que un Jefe tampoco las cambia.
select is_empty(
  format($$ update storage.objects set name = name where bucket_id = 'marcas' and name = %L returning 1 $$, :'oeste' || '/logo-2.png'),
  'Un Jefe no cambia logos');
select tests.como('superadmin@ejemplo.test');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('marcas', 'no-es-una-cadena/logo.png') $$,
  '42501', null, 'Ni el superadmin sube fuera de la carpeta de una cadena');

-- -----------------------------------------------------------------------------
-- Requirement: Sedes de una cadena
-- -----------------------------------------------------------------------------
select public.crear_sede(:'oeste', 'Oeste Centro', null, null) as oeste_centro \gset
select is((select estado::text from public.sede where id = :'oeste_centro'), 'activa',
  'Nueva sede en una cadena suspendida (el superadmin puede)');
select lives_ok(format($$ select public.cerrar_sede(%L) $$, :'oeste_centro'), 'Cerrar la sede');
select throws_ok(
  format($$ select * from public.crear_invitacion(%L, 'socio', %L, 10, now() + interval '30 days', null) $$, :'oeste', :'oeste_centro'),
  'P0001', 'SEDE_CERRADA', 'Invitación en sede cerrada');
select lives_ok(format($$ select public.admin_plataforma_reabrir_sede(%L) $$, :'oeste_centro'), 'Reabrir la sede');
select is((select estado::text from public.sede where id = :'oeste_centro'), 'activa', 'La sede vuelve a estar activa');
select throws_ok(
  $$ select public.admin_plataforma_reabrir_sede(gen_random_uuid()) $$, 'P0001', 'SEDE_INEXISTENTE', 'Reabrir una sede que no existe');

-- -----------------------------------------------------------------------------
-- Requirement: Jefe de Administradores inicial
-- -----------------------------------------------------------------------------
select is(public.admin_plataforma_usuario_por_email('  JEFE.NORTE@ejemplo.test '), tests.id('jefe.norte@ejemplo.test'),
  'Busca una cuenta por email (sin distinguir mayúsculas ni espacios)');
select is(public.admin_plataforma_usuario_por_email('nadie@ejemplo.test'), null::uuid, 'Email sin cuenta: null');

select lives_ok(
  format($$ select public.alta_jefe_admin(%L, %L) $$, tests.id('jefe.norte@ejemplo.test'), :'oeste'),
  'Jefe con cuenta existente: queda como Jefe de otra cadena');
select results_eq(
  format($$ select email, con_contrasena from public.admin_plataforma_jefes(%L) $$, :'oeste'),
  $$ values ('jefe.norte@ejemplo.test'::text, true) $$,
  'Lista de Jefes con su email y si ya tiene contraseña');
select throws_ok(
  format($$ select public.baja_jefe_admin(%L, %L) $$, tests.id('jefe.norte@ejemplo.test'), :'oeste'),
  'P0001', 'ULTIMO_JEFE_ADMIN', 'Último Jefe: no se puede dar de baja');

-- Cuenta creada por la plataforma (sin contraseña elegida: GoTrue le pone una al azar) que nunca ingresó.
reset role;
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('f0000000-0000-4000-8000-000000000091', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'mariela.duena@ejemplo.test', crypt('al-azar', gen_salt('bf')), now(),
        '{"provider":"email","creado_por_plataforma":true}'::jsonb, '{"nombre":"Mariela","apellido":"Dueña"}'::jsonb, now(), now());
select tests.como('superadmin@ejemplo.test');
select public.alta_jefe_admin('f0000000-0000-4000-8000-000000000091', :'oeste');
select results_eq(
  format($$ select nombre, apellido, con_contrasena from public.admin_plataforma_jefes(%L) where email like 'mariela%%' $$, :'oeste'),
  $$ values ('Mariela'::text, 'Dueña'::text, false) $$,
  'Cuenta creada por la plataforma que nunca ingresó: falta crear la contraseña (nombre de los datos del alta)');

-- -----------------------------------------------------------------------------
-- Requirement: Invitaciones con QR / Revocación de invitaciones
-- -----------------------------------------------------------------------------
select public.admin_plataforma_cambiar_estado_cadena(:'oeste', 'activo');
select id as inv_oeste, codigo as codigo_oeste
  from public.crear_invitacion(:'oeste', 'socio', :'oeste_centro', 100, now() + interval '30 days', null) \gset
select lives_ok(format($$ select public.admin_plataforma_revocar_invitacion(%L) $$, :'inv_oeste'), 'Revocar un código');
select isnt((select revocada_en from public.invitacion where id = :'inv_oeste'), null, 'La invitación queda revocada');
select throws_ok(
  $$ select public.admin_plataforma_revocar_invitacion(gen_random_uuid()) $$,
  'P0001', 'INVITACION_INEXISTENTE', 'Revocar una invitación que no existe');

select tests.como('socio.norte@ejemplo.test');
select is(
  (select resultado from public.canjear_invitacion(:'codigo_oeste', 'cadena-oeste')),
  'INVITACION_INEXISTENTE', 'Revocar un código filtrado: el canje posterior da INVITACION_INEXISTENTE');
select tests.como('superadmin@ejemplo.test');

-- -----------------------------------------------------------------------------
-- Requirement: Registro de acciones de la plataforma
-- -----------------------------------------------------------------------------
select tests.como('superadmin@ejemplo.test');
select results_eq(
  format($$ select accion from public.accion_plataforma where gimnasio_id = %L order by id $$, :'oeste'),
  $$ values ('crear_cadena'::text), ('cambiar_estado_cadena'), ('cambiar_plan'), ('actualizar_marca'),
            ('crear_sede'), ('cerrar_sede'), ('reabrir_sede'), ('alta_jefe_admin'), ('alta_jefe_admin'), ('cambiar_estado_cadena'),
            ('crear_invitacion'), ('revocar_invitacion') $$,
  'Cada acción del superadmin queda registrada, en orden');
select ok(
  (select bool_and(actor_id = tests.id('superadmin@ejemplo.test') and creado_en is not null) from public.accion_plataforma),
  'Con su autora y la fecha');
select is_empty(
  $$ select 1 from public.accion_plataforma where detalle::text ~* '@|ejemplo' $$,
  'El registro no guarda emails');
select throws_ok(
  $$ update public.accion_plataforma set accion = 'otra' $$, '42501', null, 'Ni el superadmin modifica el registro');
select throws_ok(
  $$ delete from public.accion_plataforma $$, '42501', null, 'Ni el superadmin borra el registro');
select throws_ok(
  format($$ insert into public.accion_plataforma (actor_id, accion) values (%L, 'crear_cadena') $$, tests.id('superadmin@ejemplo.test')),
  '42501', null, 'Nadie escribe el registro directo');
select results_eq(
  format($$ select actor, accion, gimnasio from public.admin_plataforma_registro(%L) limit 2 $$, :'oeste'),
  $$ values ('superadmin@ejemplo.test'::text, 'revocar_invitacion'::text, 'Cadena Oeste'::text),
            ('superadmin@ejemplo.test', 'crear_invitacion', 'Cadena Oeste') $$,
  'La pantalla del registro: más nuevo primero, con el email de quien actuó y la cadena');
select ok((select count(*) from public.admin_plataforma_registro()) >= 12, 'Sin filtro: todas las cadenas');

select tests.como('jefe.norte@ejemplo.test');
select is_empty($$ select 1 from public.accion_plataforma $$, 'Jefe consulta el registro: ninguna fila');

-- Las acciones de un Jefe (no superadmin) no se registran en la plataforma.
select public.crear_sede(:norte, 'Sede del Jefe', null, null);
reset role;
select is((select count(*)::int from public.accion_plataforma where gimnasio_id = :norte and accion = 'crear_sede'), 0,
  'Las acciones de un Jefe no van al registro de la plataforma');

select tests.anonimo();
select throws_ok($$ select 1 from public.accion_plataforma $$, '42501', null, 'Sin sesión no se lee el registro');

select * from finish();
rollback;
