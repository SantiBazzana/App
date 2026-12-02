-- C-14: spec entrenamientos-y-sincronizacion — fotos del entrenamiento (D10).
-- Bucket privado `fotos-entreno`, ruta `<persona>/<entrenamiento>/<archivo>`; solo su dueño.
begin;
\ir _helpers.psql

select plan(11);

\set entreno '''e1460000-0000-4000-8000-000000000001'''

select tests.id('socio.centro@ejemplo.test') || '/' || :entreno || '/foto.jpg' as propia,
       tests.id('socio.norte@ejemplo.test') || '/' || :entreno || '/ajena.jpg' as ajena
\gset

select is((select public from storage.buckets where id = 'fotos-entreno'), false, 'El bucket existe y es privado');
select is((select file_size_limit from storage.buckets where id = 'fotos-entreno'), 5242880::bigint, 'Tamaño máximo: 5 MB');
select is((select allowed_mime_types from storage.buckets where id = 'fotos-entreno'),
  array['image/jpeg', 'image/png', 'image/webp'], 'Solo JPEG, PNG y WebP');

insert into storage.objects (bucket_id, name, owner_id)
values ('fotos-entreno', :'ajena', tests.id('socio.norte@ejemplo.test')::text);

select tests.como('socio.centro@ejemplo.test');
select lives_ok(format($$ insert into storage.objects (bucket_id, name) values ('fotos-entreno', %L) $$, :'propia'),
  'El socio sube una foto a su carpeta');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('fotos-entreno', %L) $$,
    tests.id('socio.norte@ejemplo.test') || '/' || :entreno || '/intruso.jpg'),
  '42501', null, 'No sube en la carpeta de otra persona');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('fotos-entreno', %L) $$,
    tests.id('socio.centro@ejemplo.test') || '/foto-suelta.jpg'),
  '42501', null, 'No sube fuera de la forma <persona>/<entrenamiento>/<archivo>');
select isnt_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-entreno' and name = %L $$, :'propia'),
  'Ve su foto');
select is_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-entreno' and name = %L $$, :'ajena'),
  'Foto de otro socio: se le niega');

select tests.como('entrenador.centro@ejemplo.test');
select is_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-entreno' and name = %L $$, :'propia'),
  'La entrenadora no ve las fotos del socio en Fase 1');

-- El disparador de Storage exige este ajuste para borrar por SQL.
select set_config('storage.allow_delete_query', 'true', true);
select tests.como('socio.centro@ejemplo.test');
delete from storage.objects where bucket_id = 'fotos-entreno' and name = :'ajena';
reset role;
select isnt_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-entreno' and name = %L $$, :'ajena'),
  'No borra la foto de otro socio');
select tests.como('socio.centro@ejemplo.test');
delete from storage.objects where bucket_id = 'fotos-entreno' and name = :'propia';
reset role;
select is_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-entreno' and name = %L $$, :'propia'),
  'Borra su foto');

select * from finish();
rollback;
