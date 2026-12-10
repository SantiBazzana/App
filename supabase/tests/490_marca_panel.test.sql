-- C-37: spec panel-del-gimnasio (Marca editable por el Jefe; Solo el Jefe cambia la marca desde el panel).
begin;
\ir _helpers.psql

select plan(20);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''

select nombre as nombre_norte, nombre_app as app_norte from public.gimnasio where id = :norte \gset

-- -----------------------------------------------------------------------------
-- Requirement: Marca editable por el Jefe
-- -----------------------------------------------------------------------------
select tests.como('jefe.norte@ejemplo.test');
select lives_ok(
  format($$ select public.panel_actualizar_marca(%L, ' #2F80ED ', %L) $$, :norte, :norte || '/logo-1.png'),
  'El Jefe guarda color y logo de su cadena');
reset role;
select results_eq(
  format($$ select color_acento, logo_path, nombre, nombre_app from public.gimnasio where id = %L $$, :norte),
  format($$ values ('#2f80ed'::text, %L::text, %L::text, %L::text) $$, :norte || '/logo-1.png', :'nombre_norte', :'app_norte'),
  'Queda el color en minúscula y el logo; el nombre y el nombre de la app no cambian');

select tests.como('jefe.norte@ejemplo.test');
select lives_ok(format($$ select public.panel_actualizar_marca(%L, '', '') $$, :norte), 'Vacío quita el color y el logo');
reset role;
select results_eq(
  format($$ select color_acento, logo_path from public.gimnasio where id = %L $$, :norte),
  $$ values (null::text, null::text) $$,
  'Sin color (vuelve el acento de la plataforma) y sin logo (la inicial)');

select tests.como('jefe.norte@ejemplo.test');
select throws_ok(format($$ select public.panel_actualizar_marca(%L, 'naranja', '') $$, :norte),
  'P0001', 'COLOR_INVALIDO', 'Color que no es hex de 6 dígitos');
select throws_ok(format($$ select public.panel_actualizar_marca(%L, '#ff7a3', '') $$, :norte),
  'P0001', 'COLOR_INVALIDO', 'Hex de 5 dígitos');
select throws_ok(format($$ select public.panel_actualizar_marca(%L, '#ff7a3d', %L) $$, :norte, :sur || '/logo.png'),
  'P0001', 'LOGO_INVALIDO', 'Logo en la carpeta de otra cadena');
select throws_ok(format($$ select public.panel_actualizar_marca(%L, '#ff7a3d', 'logo.png') $$, :norte),
  'P0001', 'LOGO_INVALIDO', 'Logo fuera de una carpeta de cadena');

-- -----------------------------------------------------------------------------
-- Requirement: Solo el Jefe cambia la marca desde el panel
-- -----------------------------------------------------------------------------
select tests.como('admin.centro1@ejemplo.test');
select throws_ok(format($$ select public.panel_actualizar_marca(%L, '#000000', '') $$, :norte),
  'P0001', 'SIN_PERMISO', 'La admin de sede no cambia la marca');
select tests.como('entrenador.centro@ejemplo.test');
select throws_ok(format($$ select public.panel_actualizar_marca(%L, '#000000', '') $$, :norte),
  'P0001', 'SIN_PERMISO', 'El entrenador no cambia la marca');
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ select public.panel_actualizar_marca(%L, '#000000', '') $$, :norte),
  'P0001', 'SIN_PERMISO', 'El socio no cambia la marca');
select tests.como('jefe.sur@ejemplo.test');
select throws_ok(format($$ select public.panel_actualizar_marca(%L, '#000000', '') $$, :norte),
  'P0001', 'SIN_PERMISO', 'El Jefe de otra cadena no cambia la marca');
select tests.anonimo();
select throws_ok(format($$ select public.panel_actualizar_marca(%L, '#000000', '') $$, :norte),
  '42501', null, 'Sin sesión no se puede ni llamar');

-- Storage: el Jefe sube en la carpeta de su cadena y en ninguna otra.
select tests.como('jefe.norte@ejemplo.test');
select lives_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('marcas', %L) $$, :norte || '/logo-jefe.png'),
  'El Jefe sube un logo en la carpeta de su cadena');
select isnt_empty(
  format($$ update storage.objects set metadata = metadata where bucket_id = 'marcas' and name = %L returning 1 $$, :norte || '/logo-jefe.png'),
  'Y lo puede reemplazar');
select throws_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('marcas', %L) $$, :sur || '/logo-jefe.png'),
  '42501', null, 'No sube en la carpeta de otra cadena');
select tests.como('admin.centro1@ejemplo.test');
select throws_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('marcas', %L) $$, :norte || '/logo-admin.png'),
  '42501', null, 'La admin de sede no sube logos');
select is_empty(
  format($$ select 1 from storage.objects where bucket_id = 'marcas' and name = %L $$, :norte || '/logo-jefe.png'),
  'La admin de sede no ve los archivos del bucket por la API autenticada');

reset role;
select is(privado.cadena_de_ruta('no-es-uuid/logo.png'), null, 'Carpeta que no es uuid: sin cadena');
select is(privado.cadena_de_ruta(:norte || '/logo.png'), :norte::uuid, 'Carpeta de Norte: Norte');

select * from finish();
rollback;
