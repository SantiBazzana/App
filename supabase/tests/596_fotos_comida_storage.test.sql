-- C-27: spec fotos-de-comida-con-ia — bucket privado `fotos-comida` (design D6).
-- Ruta `<persona>/<cadena>/<foto>.jpg`. Sube solo el titular, una foto ya registrada y con todo en
-- regla; ve solo el titular con `registro_nutricional`; no se reemplaza; borra siempre.
begin;
\ir _helpers.psql

select plan(22);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set f_mia  '''c2700000-0000-4000-8000-000000000401'''
\set f_otra '''c2700000-0000-4000-8000-000000000402'''
\set f_sin  '''c2700000-0000-4000-8000-000000000403'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.norte@ejemplo.test') as sabrina \gset
select :'centro' || '/b0000000-0000-4000-8000-000000000001/c2700000-0000-4000-8000-000000000401.jpg' as ruta_mia,
       :'centro' || '/b0000000-0000-4000-8000-000000000001/c2700000-0000-4000-8000-000000000403.jpg' as ruta_sin_subir,
       :'sabrina' || '/b0000000-0000-4000-8000-000000000001/c2700000-0000-4000-8000-000000000402.jpg' as ruta_otra,
       :'centro' || '/b0000000-0000-4000-8000-000000000001/c2700000-0000-4000-8000-0000000004ff.jpg' as ruta_sin_fila
\gset

update public.gimnasio set ia_habilitada = true where id = :norte;
delete from public.consentimiento where tipo in ('registro_nutricional', 'fotos_ia');
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'centro', :norte, 'registro_nutricional', 'v-test'), (:'centro', :norte, 'fotos_ia', 'v-test'),
       (:'sabrina', :norte, 'registro_nutricional', 'v-test'), (:'sabrina', :norte, 'fotos_ia', 'v-test');
insert into public.foto_comida (id, usuario_id, gimnasio_id)
values (:f_mia, :'centro', :norte), (:f_otra, :'sabrina', :norte), (:f_sin, :'centro', :norte);
insert into storage.objects (bucket_id, name, owner_id) values ('fotos-comida', :'ruta_otra', :'sabrina');

select is((select public from storage.buckets where id = 'fotos-comida'), false, 'El bucket existe y es privado');
select is((select file_size_limit from storage.buckets where id = 'fotos-comida'), 2097152::bigint, 'Tamaño máximo: 2 MB');
select is((select allowed_mime_types from storage.buckets where id = 'fotos-comida'), array['image/jpeg'], 'Solo JPEG');

-- -----------------------------------------------------------------------------
-- Subir
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select lives_ok(format($$ insert into storage.objects (bucket_id, name) values ('fotos-comida', %L) $$, :'ruta_mia'),
  'El titular sube una foto ya registrada');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('fotos-comida', %L) $$, :'ruta_sin_fila'),
  '42501', null, 'No sube una foto que no registró');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('fotos-comida', %L) $$, :'ruta_otra' || 'x'),
  '42501', null, 'No sube en la carpeta de otra persona');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('fotos-comida', %L) $$,
    :'centro' || '/foto-suelta.jpg'),
  '42501', null, 'No sube fuera de la forma <persona>/<cadena>/<foto>.jpg');
select isnt_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-comida' and name = %L $$, :'ruta_mia'),
  'Ve su foto');
select is_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-comida' and name = %L $$, :'ruta_otra'),
  'No ve la foto de otra persona');

-- No se reemplaza.
update storage.objects set metadata = '{"x": 1}'::jsonb where bucket_id = 'fotos-comida' and name = :'ruta_mia';
reset role;
select is((select metadata from storage.objects where bucket_id = 'fotos-comida' and name = :'ruta_mia') ->> 'x', null,
  'La foto subida no se modifica');

-- -----------------------------------------------------------------------------
-- Nadie más la ve
-- -----------------------------------------------------------------------------
select tests.como('socio.norte@ejemplo.test');
select is_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-comida' and name = %L $$, :'ruta_mia'),
  'Otra socia de la cadena no la ve');
select tests.como('entrenador.centro@ejemplo.test');
select is_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-comida' and name = %L $$, :'ruta_mia'),
  'El entrenador no la ve');
select tests.como('jefe.norte@ejemplo.test');
select is_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-comida' and name = %L $$, :'ruta_mia'),
  'El Jefe de Administradores no la ve');
select tests.como('superadmin@ejemplo.test');
select is_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-comida' and name = %L $$, :'ruta_mia'),
  'El superadmin no la ve');
select tests.como('jefe.sur@ejemplo.test');
select is_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-comida' and name = %L $$, :'ruta_mia'),
  'Nadie de otra cadena la ve');
select tests.como('socio.norte@ejemplo.test');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('fotos-comida', %L) $$, :'ruta_mia' || 'y'),
  '42501', null, 'Otra socia no escribe en la carpeta del titular');

-- -----------------------------------------------------------------------------
-- Consentimientos, IA apagada y borrado
-- -----------------------------------------------------------------------------
reset role;
update public.consentimiento set retirado_en = now() where usuario_id = :'centro' and tipo = 'fotos_ia';
select tests.como('socio.centro@ejemplo.test');
select isnt_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-comida' and name = %L $$, :'ruta_mia'),
  'Sin fotos_ia sigue viendo sus fotos');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('fotos-comida', %L) $$, :'ruta_sin_subir'),
  '42501', null, 'Sin fotos_ia no sube fotos nuevas');
reset role;
update public.consentimiento set retirado_en = now() where usuario_id = :'centro' and tipo = 'registro_nutricional';
select tests.como('socio.centro@ejemplo.test');
select is_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-comida' and name = %L $$, :'ruta_mia'),
  'Sin registro_nutricional no ve la foto');

-- El disparador de Storage exige este ajuste para borrar por SQL.
select set_config('storage.allow_delete_query', 'true', true);
delete from storage.objects where bucket_id = 'fotos-comida' and name = :'ruta_otra';
reset role;
select isnt_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-comida' and name = %L $$, :'ruta_otra'),
  'No borra la foto de otra persona');
select tests.como('socio.centro@ejemplo.test');
delete from storage.objects where bucket_id = 'fotos-comida' and name = :'ruta_mia';
reset role;
select isnt_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-comida' and name = %L $$, :'ruta_mia'),
  'Sin registro_nutricional no llega a su foto para borrarla');
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto) values (:'centro', :norte, 'registro_nutricional', 'v-test-3');
select tests.como('socio.centro@ejemplo.test');
delete from storage.objects where bucket_id = 'fotos-comida' and name = :'ruta_mia';
reset role;
select is_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-comida' and name = %L $$, :'ruta_mia'),
  'Con registro_nutricional vigente, sin fotos_ia, borra su foto');

select * from finish();
rollback;
