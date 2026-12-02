-- C-11: spec biblioteca-de-ejercicios — foto del ejercicio personal y quién la ve.
-- Bucket privado `ejercicios-media`, ruta `<cadena>/<persona>/<archivo>`.
-- El tipo y el tamaño los hace cumplir la API de Storage con los límites del bucket: se prueban esos límites.
begin;
\ir _helpers.psql

select plan(24);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set g_foto  '''e9200000-0000-4000-8000-000000000001'''
\set p_foto  '''e9200000-0000-4000-8000-000000000002'''

-- Rutas de prueba (como postgres).
select :norte || '/' || tests.id('socio.centro@ejemplo.test') || '/propia.jpg' as propia,
       :norte || '/' || tests.id('socio.centro@ejemplo.test') || '/personal.jpg' as de_personal,
       :norte || '/' || tests.id('socio.norte@ejemplo.test') || '/ajena.jpg' as ajena,
       :norte || '/' || tests.id('jefe.norte@ejemplo.test') || '/gimnasio.jpg' as del_gimnasio,
       :sur || '/' || tests.id('socio.centro@ejemplo.test') || '/otra_cadena.jpg' as otra_cadena,
       :norte || '/' || tests.id('socio.baja@ejemplo.test') || '/baja.jpg' as de_baja
\gset

-- Requirement: Foto del ejercicio personal — límites del bucket
select is((select public from storage.buckets where id = 'ejercicios-media'), false,
  'El bucket existe y es privado');
select is((select file_size_limit from storage.buckets where id = 'ejercicios-media'), 5242880::bigint,
  'Tamaño máximo: 5 MB');
select is((select allowed_mime_types from storage.buckets where id = 'ejercicios-media'),
  array['image/jpeg', 'image/png', 'image/webp'],
  'Solo JPEG, PNG y WebP (un PDF se rechaza)');

-- Archivos que existen de antemano (como postgres, igual que la API de Storage).
insert into storage.objects (bucket_id, name, owner_id) values
  ('ejercicios-media', :'ajena', tests.id('socio.norte@ejemplo.test')::text),
  ('ejercicios-media', :'del_gimnasio', tests.id('jefe.norte@ejemplo.test')::text),
  ('ejercicios-media', :'de_personal', tests.id('socio.centro@ejemplo.test')::text);
insert into public.ejercicio (id, ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo, media_path)
values
  (:g_foto, 'gimnasio', :norte, null, 'Zeta con foto del gimnasio', 'maquina', 'dorsales', 'peso_reps', :'del_gimnasio'),
  (:p_foto, 'personal', :norte, tests.id('socio.centro@ejemplo.test'), 'Zeta personal con foto', 'otro', 'gluteos', 'peso_reps', :'de_personal');

-- Subir
select tests.como('socio.centro@ejemplo.test');
select lives_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('ejercicios-media', %L) $$, :'propia'),
  'Sube una foto a su carpeta de la cadena');
select throws_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('ejercicios-media', %L) $$,
    :norte || '/' || tests.id('socio.norte@ejemplo.test') || '/intruso.jpg'),
  '42501', null, 'No sube en la carpeta de otra persona');
select throws_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('ejercicios-media', %L) $$, :'otra_cadena'),
  '42501', null, 'No sube en una cadena de la que no es miembro');
select throws_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('ejercicios-media', %L) $$,
    :norte || '/' || tests.id('socio.centro@ejemplo.test') || '/sub/carpeta.jpg'),
  '42501', null, 'No sube fuera de la forma <cadena>/<persona>/<archivo>');
select throws_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('ejercicios-media', %L) $$,
    'no-es-un-id/' || tests.id('socio.centro@ejemplo.test') || '/x.jpg'),
  '42501', null, 'No sube si la cadena no es un id válido');
select tests.como('socio.baja@ejemplo.test');
select throws_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('ejercicios-media', %L) $$, :'de_baja'),
  '42501', null, 'Con la membresía de baja no sube');

-- Requirement: Quién ve la foto del ejercicio
select tests.como('socio.centro@ejemplo.test');
select isnt_empty(
  format($$ select 1 from storage.objects where bucket_id = 'ejercicios-media' and name = %L $$, :'propia'),
  'Ve su propia foto aunque todavía no la use ningún ejercicio');
select isnt_empty(
  format($$ select 1 from storage.objects where bucket_id = 'ejercicios-media' and name = %L $$, :'del_gimnasio'),
  'Ve la foto de un ejercicio del gimnasio de su cadena');
select is_empty(
  format($$ select 1 from storage.objects where bucket_id = 'ejercicios-media' and name = %L $$, :'ajena'),
  'No ve un archivo ajeno que no usa ningún ejercicio');
select tests.como('socio.norte@ejemplo.test');
select is_empty(
  format($$ select 1 from storage.objects where bucket_id = 'ejercicios-media' and name = %L $$, :'de_personal'),
  'No ve la foto del ejercicio personal de otra persona');
select tests.como('socio.sur@ejemplo.test');
select is_empty(
  format($$ select 1 from storage.objects where bucket_id = 'ejercicios-media' and name = %L $$, :'del_gimnasio'),
  'Otra cadena no ve la foto de un ejercicio del gimnasio de Norte');

-- La copia muestra la foto del original, aunque después se borre el original.
select tests.como('socio.norte@ejemplo.test');
select public.duplicar_ejercicio(:g_foto, :norte) as copia \gset
select is((select media_path from public.ejercicio where id = :'copia'), :'del_gimnasio',
  'La copia apunta a la misma foto');
reset role;
update public.ejercicio set borrado_en = now() where id = :g_foto;
select tests.como('socio.norte@ejemplo.test');
select isnt_empty(
  format($$ select 1 from storage.objects where bucket_id = 'ejercicios-media' and name = %L $$, :'del_gimnasio'),
  'Desde la copia sigue viendo la foto del original borrado');
select tests.como('socio.centro@ejemplo.test');
select is_empty(
  format($$ select 1 from storage.objects where bucket_id = 'ejercicios-media' and name = %L $$, :'del_gimnasio'),
  'Sin copia, la foto de un ejercicio borrado ya no se ve');

-- Borrar (el disparador de Storage exige este ajuste para borrar por SQL).
select set_config('storage.allow_delete_query', 'true', true);
select tests.como('socio.centro@ejemplo.test');
delete from storage.objects where bucket_id = 'ejercicios-media' and name = :'ajena';
delete from storage.objects where bucket_id = 'ejercicios-media' and name = :'propia';
reset role;
select isnt_empty(
  format($$ select 1 from storage.objects where bucket_id = 'ejercicios-media' and name = %L $$, :'ajena'),
  'No borra la foto de otra persona');
select is_empty(
  format($$ select 1 from storage.objects where bucket_id = 'ejercicios-media' and name = %L $$, :'propia'),
  'Borra su propia foto');
select tests.como('socio.norte@ejemplo.test');
delete from storage.objects where bucket_id = 'ejercicios-media' and name = :'del_gimnasio';
reset role;
select isnt_empty(
  format($$ select 1 from storage.objects where bucket_id = 'ejercicios-media' and name = %L $$, :'del_gimnasio'),
  'Ver la foto desde una copia no permite borrarla');

-- Cadena suspendida: no sube, pero sigue viendo.
update public.gimnasio set estado = 'suspendido' where id = :norte;
select tests.como('socio.centro@ejemplo.test');
select throws_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('ejercicios-media', %L) $$,
    :norte || '/' || tests.id('socio.centro@ejemplo.test') || '/suspendida.jpg'),
  '42501', null, 'Cadena suspendida: no sube fotos');
select isnt_empty(
  format($$ select 1 from storage.objects where bucket_id = 'ejercicios-media' and name = %L $$, :'de_personal'),
  'Cadena suspendida: sigue viendo la foto de su ejercicio');

-- Sin sesión
select tests.anonimo();
select throws_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('ejercicios-media', %L) $$,
    :norte || '/' || tests.id('socio.centro@ejemplo.test') || '/anonimo.jpg'),
  '42501', null, 'Sin sesión: no sube');
select is_empty(
  $$ select 1 from storage.objects where bucket_id = 'ejercicios-media' $$,
  'Sin sesión: no ve ninguna foto');

select * from finish();
rollback;
