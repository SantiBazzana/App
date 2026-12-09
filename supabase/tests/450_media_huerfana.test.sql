-- C-26 (D3): limpieza de fotos huérfanas de `ejercicios-media` (spec biblioteca-de-ejercicios).
-- La función solo lista; las borra la Edge Function `limpiar-media-huerfana` con la API de Storage.
begin;
\ir _helpers.psql

select plan(12);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set original '''f4500000-0000-4000-8000-000000000001'''
\set copia    '''f4500000-0000-4000-8000-000000000002'''
\set borrado  '''f4500000-0000-4000-8000-000000000003'''
\set vivo     '''f4500000-0000-4000-8000-000000000004'''
select tests.id('socio.centro@ejemplo.test') as centro \gset
-- La base local puede tener otras fotos de la app y Storage no se borra desde SQL: los resultados
-- se filtran a una carpeta propia del test.
select :norte || '/f4500000-0000-4000-8000-000000000099' as carpeta \gset

insert into storage.objects (bucket_id, name, created_at) values
  ('ejercicios-media', :'carpeta' || '/nunca-guardada.jpg', now() - interval '25 hours'),
  ('ejercicios-media', :'carpeta' || '/recien-subida.jpg',  now() - interval '1 hour'),
  ('ejercicios-media', :'carpeta' || '/de-borrado.jpg',     now() - interval '3 days'),
  ('ejercicios-media', :'carpeta' || '/compartida.jpg',     now() - interval '3 days'),
  ('ejercicios-media', :'carpeta' || '/en-uso.jpg',         now() - interval '3 days'),
  ('fotos-entreno',    :'centro' || '/x/vieja.jpg',         now() - interval '3 days');

insert into public.ejercicio (id, ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo, media_path, borrado_en)
values
  (:vivo, 'personal', :norte, :'centro', 'Zeta en uso', 'otro', 'gluteos', 'peso_reps', :'carpeta' || '/en-uso.jpg', null),
  (:borrado, 'personal', :norte, :'centro', 'Zeta borrado', 'otro', 'gluteos', 'peso_reps', :'carpeta' || '/de-borrado.jpg', now()),
  (:original, 'personal', :norte, :'centro', 'Zeta original', 'otro', 'gluteos', 'peso_reps', :'carpeta' || '/compartida.jpg', now());
-- La copia de un duplicado apunta a la misma foto que el original (C-11).
insert into public.ejercicio (id, ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo, media_path, duplicado_de)
values (:copia, 'personal', :norte, :'centro', 'Zeta copia', 'otro', 'gluteos', 'peso_reps', :'carpeta' || '/compartida.jpg', :original);

select has_function('public', 'media_ejercicio_huerfana', array['interval', 'integer'], 'Existe la función que lista las fotos huérfanas');

select set_eq(
  format($$ select m from public.media_ejercicio_huerfana() m where m like %L $$, :'carpeta' || '/%'),
  array[:'carpeta' || '/nunca-guardada.jpg', :'carpeta' || '/de-borrado.jpg'],
  'Huérfanas: la subida y nunca guardada, y la de un ejercicio borrado'
);
select ok(not exists (select 1 from public.media_ejercicio_huerfana() m where m = :'carpeta' || '/recien-subida.jpg'),
  'Una foto recién subida (menos de 24 horas) se conserva');
select ok(not exists (select 1 from public.media_ejercicio_huerfana() m where m = :'carpeta' || '/compartida.jpg'),
  'Una foto que usa una copia no borrada se conserva aunque el original esté borrado');
select ok(not exists (select 1 from public.media_ejercicio_huerfana() m where m = :'carpeta' || '/en-uso.jpg'),
  'Una foto en uso se conserva');
select ok(not exists (select 1 from public.media_ejercicio_huerfana() m where m like '%/x/vieja.jpg'),
  'Solo mira el bucket ejercicios-media');
select is((select count(*) from public.media_ejercicio_huerfana('24 hours', 1)), 1::bigint,
  'Respeta el límite por tanda');
select set_eq(
  format($$ select m from public.media_ejercicio_huerfana('30 minutes') m where m like %L $$, :'carpeta' || '/%'),
  array[:'carpeta' || '/nunca-guardada.jpg', :'carpeta' || '/de-borrado.jpg', :'carpeta' || '/recien-subida.jpg'],
  'La gracia se puede ajustar'
);

-- Solo el servidor lista y dispara la limpieza.
select ok(not has_function_privilege('authenticated', 'public.media_ejercicio_huerfana(interval, integer)', 'execute'),
  'Un usuario no puede listar las fotos huérfanas');
select ok(not has_function_privilege('anon', 'public.media_ejercicio_huerfana(interval, integer)', 'execute'),
  'Sin sesión no se pueden listar las fotos huérfanas');
select ok(has_function_privilege('service_role', 'public.media_ejercicio_huerfana(interval, integer)', 'execute'),
  'La Edge Function (service role) sí las lista');
select is((select count(*) from cron.job where jobname = 'limpiar-media-huerfana' and schedule = '0 4 * * *'), 1::bigint,
  'Limpieza programada una vez por día');

select * from finish();
rollback;
