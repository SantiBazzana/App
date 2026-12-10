-- C-36: spec socios-del-gimnasio (listado del alcance y baja de un socio).
begin;
\ir _helpers.psql

select plan(25);

\set norte  '''b0000000-0000-4000-8000-000000000001'''
\set sur    '''b0000000-0000-4000-8000-000000000002'''
\set centro '''c0000000-0000-4000-8000-000000000001'''
\set sede_norte '''c0000000-0000-4000-8000-000000000002'''

-- Membresías de socio de Cadena Norte, por email.
create or replace function pg_temp.membresia(p_email text) returns uuid language sql security definer as $$
  select m.id from public.membresia m
   where m.usuario_id = tests.id(p_email) and m.rol = 'socio'
     and m.gimnasio_id = 'b0000000-0000-4000-8000-000000000001';
$$;
grant execute on function pg_temp.membresia(text) to authenticated;

-- Datos del socio que la baja no tiene que tocar (RN-TE-02).
create or replace function pg_temp.datos(p_usuario uuid) returns bigint language sql security definer as $$
  select (select count(*) from public.entrenamiento where usuario_id = p_usuario)
       + (select count(*) from public.registro_comida where usuario_id = p_usuario)
       + (select count(*) from public.consentimiento where usuario_id = p_usuario)
       + (select count(*) from public.perfil_cadena where usuario_id = p_usuario);
$$;

-- Un entrenamiento y una comida del socio de Centro, para ver que siguen después de la baja.
insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, fin, version)
values (gen_random_uuid(), tests.id('socio.centro@ejemplo.test'), :norte, 'telefono-1', 'Torso',
        now() - interval '2 days', now() - interval '2 days' + interval '1 hour', 1);
insert into public.registro_comida (usuario_id, gimnasio_id, fecha_local, momento)
values (tests.id('socio.centro@ejemplo.test'), :norte, current_date, 'almuerzo');
select pg_temp.datos(tests.id('socio.centro@ejemplo.test')) as datos_antes \gset

-- -----------------------------------------------------------------------------
-- Requirement: Listado de socios del alcance
-- -----------------------------------------------------------------------------
select tests.como('jefe.norte@ejemplo.test');
select results_eq(
  format($$ select email from public.socios_de_mi_alcance(%L, null, null, null, 50, 0) order by email $$, :norte),
  $$ values ('entrenador.dos@ejemplo.test'::text), ('socio.baja@ejemplo.test'), ('socio.centro@ejemplo.test'),
            ('socio.dos.cadenas@ejemplo.test'), ('socio.menor@ejemplo.test'), ('socio.norte@ejemplo.test') $$,
  'El jefe ve a todos los socios de la cadena, activos y en baja, con su email');
select is(
  (select total from public.socios_de_mi_alcance(:norte, null, null, null, 50, 0) limit 1), 6::bigint,
  'Cada fila trae el total para paginar');
select results_eq(
  format($$ select email, estado::text from public.socios_de_mi_alcance(%L, null, null, 'baja', 50, 0) $$, :norte),
  $$ values ('socio.baja@ejemplo.test'::text, 'baja'::text) $$,
  'Filtra por estado');
select results_eq(
  format($$ select email from public.socios_de_mi_alcance(%L, 'SANTIAGO', null, null, 50, 0) $$, :norte),
  $$ values ('socio.centro@ejemplo.test'::text) $$,
  'Busca por nombre sin distinguir mayúsculas');
select throws_ok(
  format($$ select * from public.socios_de_mi_alcance(%L, null, null, null, 50, 0) $$, :sur),
  'P0001', 'SIN_PERMISO', 'Otra cadena: el jefe de Norte no puede listar los socios de Sur');
select results_eq(
  format($$ select email from public.socios_de_mi_alcance(%L, null, %L, null, 50, 0) order by email $$, :norte, :centro),
  $$ values ('socio.centro@ejemplo.test'::text), ('socio.dos.cadenas@ejemplo.test'), ('socio.menor@ejemplo.test') $$,
  'Filtra por sede');
select results_eq(
  format($$ select email from public.socios_de_mi_alcance(%L, null, null, null, 2, 2) $$, :norte),
  $$ values ('socio.norte@ejemplo.test'::text), ('socio.centro@ejemplo.test') $$,
  'Pagina en la base (orden por apellido y nombre)');
select results_eq(
  format($$ select s ->> 'nombre' from public.socios_de_mi_alcance(%L, 'socio.centro', null, null, 50, 0),
                   jsonb_array_elements(sedes) s $$, :norte),
  $$ values ('Centro'::text) $$,
  'Cada socio trae sus sedes con nombre');
select is_empty(
  $$ select 1 from information_schema.parameters
      where specific_schema = 'public' and parameter_mode = 'OUT'
        and specific_name like 'socios_de_mi_alcance%'
        and parameter_name ~ '(caloria|comida|macro|peso|medida|entren|nutri|agua)' $$,
  'No devuelve ninguna columna de nutrición, medidas ni entrenamientos');

select tests.como('admin.centro1@ejemplo.test');
select results_eq(
  format($$ select email from public.socios_de_mi_alcance(%L, null, null, null, 50, 0) order by email $$, :norte),
  $$ values ('socio.centro@ejemplo.test'::text), ('socio.dos.cadenas@ejemplo.test'), ('socio.menor@ejemplo.test') $$,
  'La admin de Centro ve solo a los socios de Centro');

select tests.como('entrenador.centro@ejemplo.test');
select throws_ok(
  format($$ select * from public.socios_de_mi_alcance(%L, null, null, null, 50, 0) $$, :norte),
  'P0001', 'SIN_PERMISO', 'El entrenador no usa este listado (no ve emails)');
select tests.como('socio.centro@ejemplo.test');
select throws_ok(
  format($$ select * from public.socios_de_mi_alcance(%L, null, null, null, 50, 0) $$, :norte),
  'P0001', 'SIN_PERMISO', 'El socio no puede listar socios');
select tests.como('superadmin@ejemplo.test');
select results_eq(
  format($$ select email from public.socios_de_mi_alcance(%L, null, null, null, 50, 0) order by email $$, :sur),
  $$ values ('socio.dos.cadenas@ejemplo.test'::text), ('socio.sur@ejemplo.test') $$,
  'El superadmin ve los socios de cualquier cadena');

-- -----------------------------------------------------------------------------
-- Requirement: Baja de un socio
-- -----------------------------------------------------------------------------
select tests.como('admin.centro1@ejemplo.test');
select throws_ok(
  format($$ select public.dar_de_baja_socio(%L) $$, pg_temp.membresia('socio.norte@ejemplo.test')),
  'P0001', 'SIN_PERMISO', 'La admin de Centro no puede dar de baja a un socio de la sede Norte');
select throws_ok(
  format($$ select public.dar_de_baja_socio(m.id) from public.membresia m
             where m.usuario_id = tests.id('entrenador.centro@ejemplo.test') $$),
  'P0001', 'NO_ES_SOCIO', 'Dar de baja solo vale para membresías de socio (no para el equipo)');

select lives_ok(
  format($$ select public.dar_de_baja_socio(%L) $$, pg_temp.membresia('socio.centro@ejemplo.test')),
  'La admin de Centro da de baja a un socio de Centro');
reset role;
select results_eq(
  format($$ select estado::text, baja_en is not null from public.membresia where id = %L $$,
    pg_temp.membresia('socio.centro@ejemplo.test')),
  $$ values ('baja'::text, true) $$,
  'La membresía queda en baja con su fecha');
select is(
  (select count(*)::int from public.membresia_sede ms join public.membresia m on m.id = ms.membresia_id
    where ms.membresia_id = pg_temp.membresia('socio.centro@ejemplo.test')
      and ms.baja_en is not distinct from m.baja_en),
  1, 'Sus sedes se cierran con la misma fecha de baja');
select is(pg_temp.datos(tests.id('socio.centro@ejemplo.test')), :'datos_antes'::bigint,
  'Entrenamientos, comidas, consentimientos y perfil quedan intactos');

select tests.como('admin.centro1@ejemplo.test');
select results_eq(
  format($$ select estado::text from public.socios_de_mi_alcance(%L, 'socio.centro', null, null, 50, 0) $$, :norte),
  $$ values ('baja'::text) $$,
  'La admin de Centro lo sigue viendo, en baja');
select throws_ok(
  format($$ select public.dar_de_baja_socio(%L) $$, pg_temp.membresia('socio.centro@ejemplo.test')),
  'P0001', 'YA_ESTA_DE_BAJA', 'Dar de baja dos veces es un error claro');

select tests.como('entrenador.centro@ejemplo.test');
select is_empty(
  format($$ select 1 from public.socios_visibles_entrenador(%L) where usuario_id = tests.id('socio.centro@ejemplo.test') $$, :norte),
  'La entrenadora deja de verlo');

select tests.como('entrenador.dos@ejemplo.test');
select throws_ok(
  format($$ select public.dar_de_baja_socio(%L) $$, pg_temp.membresia('socio.norte@ejemplo.test')),
  'P0001', 'SIN_PERMISO', 'El entrenador no puede dar de baja');

-- Un jefe que también es socio no se puede dar de baja a sí mismo.
reset role;
insert into public.membresia (usuario_id, gimnasio_id, rol) values (tests.id('jefe.norte@ejemplo.test'), :norte, 'socio');
select tests.como('jefe.norte@ejemplo.test');
select throws_ok(
  format($$ select public.dar_de_baja_socio(%L) $$, pg_temp.membresia('jefe.norte@ejemplo.test')),
  'P0001', 'NO_PODES_DARTE_DE_BAJA', 'Nadie se da de baja a sí mismo desde el panel');

select tests.anonimo();
select throws_ok(
  format($$ select public.dar_de_baja_socio(%L) $$, gen_random_uuid()),
  '42501', null, 'Sin sesión no se puede llamar');

select * from finish();
rollback;
