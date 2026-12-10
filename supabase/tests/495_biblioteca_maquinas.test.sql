-- C-38: specs maquinas-de-la-sede (Quién ve las máquinas), escaneo-de-maquinas y
-- plataforma-superadmin (Módulo de máquinas por cadena). Design D3, D5, D6 y D7.
begin;
\ir _helpers.psql

select plan(34);

\set norte    '''b0000000-0000-4000-8000-000000000001'''
\set sur      '''b0000000-0000-4000-8000-000000000002'''
\set centro_s '''c0000000-0000-4000-8000-000000000001'''
\set norte_s  '''c0000000-0000-4000-8000-000000000002'''
\set banco    '''f2000000-0000-4000-8000-000000000001'''
\set banca    '''f1000000-0000-4000-8000-000000000001'''
\set fondos   '''f1000000-0000-4000-8000-000000000006'''
\set g_norte  '''f1000000-0000-4000-8000-000000000101'''

select codigo_qr as codigo from public.maquina where id = :banco \gset
select tests.id('socio.norte@ejemplo.test') as sabrina \gset

-- -----------------------------------------------------------------------------
-- Requirement: Quién ve las máquinas (con el módulo)
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select isnt_empty('select 1 from public.maquina', 'Con el módulo encendido el socio ve las máquinas de su cadena');
reset role;
update public.gimnasio set modulo_qr_maquinas = false where id = :norte;
select tests.como('socio.centro@ejemplo.test');
select is_empty('select 1 from public.maquina', 'Con el módulo apagado el socio no ve ninguna máquina');
select is_empty('select 1 from public.maquina_ejercicio', 'Ni sus ejercicios');
select tests.como('jefe.norte@ejemplo.test');
select is_empty('select 1 from public.maquina', 'Ni el Jefe');
select tests.como('superadmin@ejemplo.test');
select isnt_empty(format('select 1 from public.maquina where id = %L', :banco), 'El superadmin las sigue viendo');

-- -----------------------------------------------------------------------------
-- Requirement: Escaneo con el módulo apagado
-- -----------------------------------------------------------------------------
select tests.como('socio.norte@ejemplo.test');
select throws_ok(format($$ select public.escanear_maquina(%L) $$, :'codigo'),
  'P0001', 'MODULO_NO_HABILITADO', 'Escanear con el módulo apagado: el módulo no está habilitado');
reset role;
update public.gimnasio set modulo_qr_maquinas = true where id = :norte;
select tests.como('socio.centro@ejemplo.test');
select isnt_empty(format('select 1 from public.maquina where id = %L and codigo_qr = %L', :banco, :'codigo'),
  'Al volver a encenderlo, la misma máquina con el mismo código');

-- -----------------------------------------------------------------------------
-- Datos: entrenamientos de Sabrina (socia de la sede Norte) con press de banca.
-- -----------------------------------------------------------------------------
reset role;
delete from public.entrenamiento where usuario_id = :'sabrina';
insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, fin, version, borrado_en)
values
  ('e1495000-0000-4000-8000-000000000001', :'sabrina', :norte, 't', 'Viejo',   '2026-12-01 18:00Z', '2026-12-01 19:00Z', 1, null),
  ('e1495000-0000-4000-8000-000000000002', :'sabrina', :norte, 't', 'Último',  '2026-12-08 18:00Z', '2026-12-08 19:00Z', 1, null),
  ('e1495000-0000-4000-8000-000000000003', :'sabrina', :norte, 't', 'Borrado', '2026-12-09 18:00Z', '2026-12-09 19:00Z', 1, now());
insert into public.ejercicio_de_entrenamiento (id, entrenamiento_id, ejercicio_id, orden)
values
  ('e2495000-0000-4000-8000-000000000001', 'e1495000-0000-4000-8000-000000000001', :banca, 1),
  ('e2495000-0000-4000-8000-000000000002', 'e1495000-0000-4000-8000-000000000002', :banca, 1),
  ('e2495000-0000-4000-8000-000000000003', 'e1495000-0000-4000-8000-000000000003', :banca, 1);
insert into public.serie_registrada (ejercicio_entrenamiento_id, numero, tipo_serie, peso_kg, reps, completada, completada_en)
values
  ('e2495000-0000-4000-8000-000000000001', 1, 'normal',        70, 10, true,  '2026-12-01 18:10Z'),
  ('e2495000-0000-4000-8000-000000000002', 1, 'calentamiento', 40, 10, true,  '2026-12-08 18:05Z'),
  ('e2495000-0000-4000-8000-000000000002', 2, 'normal',        80,  8, true,  '2026-12-08 18:10Z'),
  ('e2495000-0000-4000-8000-000000000002', 3, 'normal',        80,  7, true,  '2026-12-08 18:15Z'),
  ('e2495000-0000-4000-8000-000000000002', 4, 'normal',        85,  3, false, null),
  ('e2495000-0000-4000-8000-000000000003', 1, 'normal',       100,  1, true,  '2026-12-09 18:10Z');

-- Un ejercicio del gimnasio asociado a la máquina y después borrado no aparece al escanear.
insert into public.maquina_ejercicio (maquina_id, ejercicio_id) values (:banco, :g_norte);
update public.ejercicio set borrado_en = now() where id = :g_norte;

-- -----------------------------------------------------------------------------
-- Requirement: Ejercicios y último registro de la máquina
-- -----------------------------------------------------------------------------
select tests.como('socio.norte@ejemplo.test');
create temp table escaneo on commit drop as select public.escanear_maquina(:'codigo') as r;
select is((select r -> 'maquina' ->> 'nombre' from escaneo), 'Banco plano 1', 'Devuelve la máquina');
select is((select r -> 'sede' ->> 'nombre' from escaneo), 'Centro', 'Y su sede');
select is((select jsonb_array_length(r -> 'ejercicios') from escaneo), 2, 'Dos ejercicios: sin el del gimnasio borrado');
select is(
  (select (e -> 'ultimo' ->> 'fecha')::timestamptz from escaneo, jsonb_array_elements(r -> 'ejercicios') e where e ->> 'id' = :banca),
  '2026-12-08 18:00Z'::timestamptz,
  'Último registro de press de banca: el entrenamiento más reciente no borrado');
select results_eq(
  $$ select (s ->> 'peso_kg')::numeric, (s ->> 'reps')::int
       from escaneo, jsonb_array_elements(r -> 'ejercicios') e, jsonb_array_elements(e -> 'ultimo' -> 'series') s
      where e ->> 'id' = 'f1000000-0000-4000-8000-000000000001' $$,
  $$ values (80::numeric, 8), (80::numeric, 7) $$,
  'Solo las series completadas que no son de calentamiento, en orden');
select ok(
  (select e -> 'ultimo' = 'null'::jsonb from escaneo, jsonb_array_elements(r -> 'ejercicios') e where e ->> 'id' = :fondos),
  'Un ejercicio que nunca registró: sin último registro');

-- -----------------------------------------------------------------------------
-- Requirement: Sede habitual al escanear
-- -----------------------------------------------------------------------------
reset role;
select results_eq(
  format($$ select ms.origen::text from public.membresia_sede ms join public.membresia m on m.id = ms.membresia_id
             where m.usuario_id = %L and m.rol = 'socio' and ms.sede_id = %L and ms.baja_en is null $$, :'sabrina', :centro_s),
  $$ values ('maquina') $$,
  'Centro queda entre las sedes habituales de la socia, con origen máquina');
select tests.como('socio.norte@ejemplo.test');
select lives_ok($$ select public.escanear_maquina(' ' || lower(substr((select codigo_qr from public.maquina limit 1), 1, 4)) || '-'
                    || substr((select codigo_qr from public.maquina limit 1), 5) || ' ') $$,
  'El código se acepta en minúsculas, con espacios y guiones');
select lives_ok(format($$ select public.escanear_maquina(%L) $$, :'codigo'), 'Escanear otra vez');
reset role;
select is(
  (select count(*)::int from public.membresia_sede ms join public.membresia m on m.id = ms.membresia_id
    where m.usuario_id = :'sabrina' and ms.sede_id = :centro_s and ms.baja_en is null),
  1, 'Centro no se duplica');

select tests.como('admin.norte@ejemplo.test');
select lives_ok(format($$ select public.escanear_maquina(%L) $$, :'codigo'), 'La admin de Norte escanea una máquina de Centro');
reset role;
select is_empty(
  format($$ select 1 from public.membresia_sede ms join public.membresia m on m.id = ms.membresia_id
             where m.usuario_id = %L and ms.sede_id = %L $$, tests.id('admin.norte@ejemplo.test'), :centro_s),
  'Al staff no se le suma ninguna sede');

-- -----------------------------------------------------------------------------
-- Requirement: Códigos de otra cadena o inexistentes
-- -----------------------------------------------------------------------------
select tests.como('socio.sur@ejemplo.test');
select throws_ok(format($$ select public.escanear_maquina(%L) $$, :'codigo'),
  'P0001', 'MAQUINA_INEXISTENTE', 'QR de otra cadena: no existe para quien escanea');
select throws_ok($$ select public.escanear_maquina('ZZZZZZZZZZZZ') $$,
  'P0001', 'MAQUINA_INEXISTENTE', 'Código inventado: el mismo mensaje');
select tests.como('socio.baja@ejemplo.test');
select throws_ok(format($$ select public.escanear_maquina(%L) $$, :'codigo'),
  'P0001', 'MAQUINA_INEXISTENTE', 'Socio dado de baja: el mismo mensaje');
reset role;
insert into public.maquina (id, gimnasio_id, sede_id, nombre) values ('f2000000-0000-4000-8000-000000000495', :norte, :centro_s, 'Vieja');
update public.maquina set borrado_en = now() where id = 'f2000000-0000-4000-8000-000000000495';
select codigo_qr as borrada from public.maquina where id = 'f2000000-0000-4000-8000-000000000495' \gset
select tests.como('socio.norte@ejemplo.test');
select throws_ok(format($$ select public.escanear_maquina(%L) $$, :'borrada'),
  'P0001', 'MAQUINA_INEXISTENTE', 'Máquina borrada: el mismo mensaje');
select tests.anonimo();
select throws_ok(format($$ select public.escanear_maquina(%L) $$, :'codigo'), '42501', null, 'Sin sesión no se puede ni llamar');

-- -----------------------------------------------------------------------------
-- Requirement: Módulo de máquinas por cadena (plataforma)
-- -----------------------------------------------------------------------------
select tests.como('jefe.norte@ejemplo.test');
select throws_ok(format($$ select public.admin_plataforma_modulo_maquinas(%L, false) $$, :norte),
  'P0001', 'SIN_PERMISO', 'El Jefe no cambia el módulo');
select tests.como('superadmin@ejemplo.test');
select lives_ok(format($$ select public.admin_plataforma_modulo_maquinas(%L, true) $$, :sur), 'El superadmin enciende el módulo de Sur');
reset role;
select is((select modulo_qr_maquinas from public.gimnasio where id = :sur), true, 'Sur queda con el módulo encendido');
select results_eq(
  format($$ select accion, detalle from public.accion_plataforma where gimnasio_id = %L order by id desc limit 1 $$, :sur),
  $$ values ('modulo_maquinas'::text, '{"activo": true}'::jsonb) $$,
  'Queda en el registro de acciones de la plataforma');

-- -----------------------------------------------------------------------------
-- Fotos de máquinas (design D3): bucket público, escritura por quien gestiona la máquina.
-- -----------------------------------------------------------------------------
select is((select public from storage.buckets where id = 'maquinas'), true, 'El bucket maquinas es público');
select tests.como('admin.centro1@ejemplo.test');
select lives_ok(format($$ insert into storage.objects (bucket_id, name) values ('maquinas', %L) $$, :norte || '/' || :banco || '/1.png'),
  'La admin de Centro sube la foto de una máquina de Centro');
select tests.como('admin.norte@ejemplo.test');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('maquinas', %L) $$, :norte || '/' || :banco || '/2.png'),
  '42501', null, 'La admin de Norte no sube fotos de una máquina de Centro');
select tests.como('jefe.sur@ejemplo.test');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('maquinas', %L) $$, :norte || '/' || :banco || '/3.png'),
  '42501', null, 'El Jefe de otra cadena tampoco');
select tests.como('jefe.norte@ejemplo.test');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('maquinas', %L) $$, :norte || '/' || gen_random_uuid() || '/4.png'),
  '42501', null, 'Ni el Jefe en la carpeta de una máquina que no existe');
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('maquinas', %L) $$, :norte || '/' || :banco || '/5.png'),
  '42501', null, 'El socio no sube fotos');

select * from finish();
rollback;
