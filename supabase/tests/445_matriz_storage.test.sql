-- C-26 (D1): matriz de acceso de Storage (spec plataforma-de-desarrollo).
-- Cada bucket tiene un archivo de socio.centro (o de Cadena Norte, en `marcas`) y nadie más que su
-- dueño lo lee, lo cambia, lo borra o escribe en su carpeta. `marcas` lo gestiona solo el
-- superadmin (es público solo por su URL pública, que no pasa por la RLS). `maquinas` (C-38) lo
-- gestiona quien gestiona la máquina de la carpeta; también es público por su URL.
-- Un bucket nuevo que no esté acá hace fallar el primer test.
begin;
\ir _helpers.psql

select plan(16);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set entreno '''f6000000-0000-4000-8000-000000000001'''
\set banco '''f2000000-0000-4000-8000-000000000001'''
\set comida '''c2700000-0000-4000-8000-000000000501'''
\set comida_otra '''c2700000-0000-4000-8000-000000000502'''
\set progreso '''c3400000-0000-4000-8000-000000000501'''
\set progreso_otra '''c3400000-0000-4000-8000-000000000502'''
select tests.id('socio.centro@ejemplo.test') as centro \gset

create table tests.archivo (bucket text primary key, nombre text not null, copia text not null);
grant select on tests.archivo to anon, authenticated;
insert into tests.archivo values
  ('ejercicios-media', :norte || '/' || :'centro' || '/foto.jpg', :norte || '/' || :'centro' || '/intruso.jpg'),
  ('fotos-entreno', :'centro' || '/' || :entreno || '/foto.jpg', :'centro' || '/' || :entreno || '/intruso.jpg'),
  ('exportaciones', :'centro' || '/mis-datos.json', :'centro' || '/intruso.json'),
  ('fotos-comida', :'centro' || '/' || :norte || '/' || :comida || '.jpg', :'centro' || '/' || :norte || '/' || :comida_otra || '.jpg'),
  ('fotos-progreso', :'centro' || '/' || :norte || '/' || :progreso || '.jpg', :'centro' || '/' || :norte || '/' || :progreso_otra || '.jpg'),
  ('marcas', :norte || '/logo.png', :norte || '/intruso.png'),
  ('maquinas', :norte || '/' || :banco || '/foto.png', :norte || '/' || :banco || '/intruso.png');
-- La foto de comida del dueño: registrada, con la IA encendida y los dos consentimientos.
update public.gimnasio set ia_habilitada = true where id = :norte;
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'centro', :norte, 'registro_nutricional', 'v-test'), (:'centro', :norte, 'fotos_ia', 'v-test')
on conflict do nothing;
insert into public.foto_comida (id, usuario_id, gimnasio_id) values (:comida, :'centro', :norte);
-- La foto de progreso del dueño: registrada, con el consentimiento de medidas corporales.
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto) values (:'centro', :norte, 'medidas_corporales', 'v-test');
insert into public.foto_progreso (id, usuario_id, gimnasio_id, fecha, storage_path)
values (:progreso, :'centro', :norte, current_date, :'centro' || '/' || :norte || '/' || :progreso || '.jpg');
insert into storage.objects (bucket_id, name, owner_id)
select bucket, nombre, :'centro' from tests.archivo;

-- Qué pudo hacer el rol actual con el archivo de cada bucket (las escrituras se deshacen).
create function tests.violaciones_storage(p_buckets text[]) returns setof text
language plpgsql as $$
declare
  a record;
  n integer;
begin
  for a in select * from tests.archivo where bucket = any (p_buckets) order by bucket loop
    select count(*) into n from storage.objects where bucket_id = a.bucket and name = a.nombre;
    if n > 0 then return next a.bucket || ': lo ve'; end if;
    begin
      update storage.objects set metadata = metadata where bucket_id = a.bucket and name = a.nombre;
      get diagnostics n = row_count;
      raise exception using errcode = 'P0099', message = n::text;
    exception
      when sqlstate 'P0099' then if sqlerrm <> '0' then return next a.bucket || ': lo actualiza'; end if;
      when others then null;
    end;
    begin
      delete from storage.objects where bucket_id = a.bucket and name = a.nombre;
      get diagnostics n = row_count;
      raise exception using errcode = 'P0099', message = n::text;
    exception
      when sqlstate 'P0099' then if sqlerrm <> '0' then return next a.bucket || ': lo borra'; end if;
      when others then null;
    end;
    begin
      insert into storage.objects (bucket_id, name) values (a.bucket, a.copia);
      raise exception using errcode = 'P0099', message = 'ok';
    exception
      when sqlstate 'P0099' then return next a.bucket || ': sube en la carpeta ajena';
      when others then null;
    end;
  end loop;
end;
$$;
grant execute on function tests.violaciones_storage(text[]) to anon, authenticated;

select set_eq(
  $$ select id from storage.buckets $$,
  $$ select bucket from tests.archivo $$,
  'cada bucket figura en la matriz de Storage'
);
select is_empty(
  $$ select id from storage.buckets where public and id not in ('marcas', 'maquinas') $$,
  'los únicos buckets públicos son los de las marcas y las fotos de máquinas (C-38)'
);

select tests.anonimo();
select is_empty($$ select * from tests.violaciones_storage(array(select bucket from tests.archivo)) $$, 'sin sesión: nada');
select tests.como('socio.sur@ejemplo.test');
select is_empty($$ select * from tests.violaciones_storage(array(select bucket from tests.archivo)) $$, 'socio de Sur: nada');
select tests.como('jefe.sur@ejemplo.test');
select is_empty($$ select * from tests.violaciones_storage(array(select bucket from tests.archivo)) $$, 'Jefe de Sur: nada');
select tests.como('socio.norte@ejemplo.test');
select is_empty($$ select * from tests.violaciones_storage(array(select bucket from tests.archivo)) $$, 'otro socio de Norte: nada');
select tests.como('entrenador.centro@ejemplo.test');
select is_empty($$ select * from tests.violaciones_storage(array(select bucket from tests.archivo)) $$, 'entrenador de su sede: nada');
select tests.como('admin.centro1@ejemplo.test');
select is_empty($$ select * from tests.violaciones_storage(array['ejercicios-media', 'fotos-entreno', 'fotos-comida', 'fotos-progreso', 'exportaciones', 'marcas']) $$,
  'admin de su sede: nada de los socios ni de la marca');
select isnt_empty($$ select * from tests.violaciones_storage(array['maquinas']) $$,
  'admin de su sede: gestiona la foto de una máquina de su sede (C-38)');
select tests.como('jefe.norte@ejemplo.test');
select is_empty($$ select * from tests.violaciones_storage(array['ejercicios-media', 'fotos-entreno', 'fotos-comida', 'fotos-progreso', 'exportaciones']) $$,
  'Jefe de Norte: nada de los archivos de los socios');
select isnt_empty($$ select * from tests.violaciones_storage(array['marcas']) $$,
  'Jefe de Norte: gestiona la marca de su cadena (C-37)');
select isnt_empty($$ select * from tests.violaciones_storage(array['maquinas']) $$,
  'Jefe de Norte: gestiona las fotos de las máquinas de su cadena (C-38)');
select tests.como('superadmin@ejemplo.test');
select is_empty($$ select * from tests.violaciones_storage(array['ejercicios-media', 'fotos-entreno', 'fotos-comida', 'fotos-progreso', 'exportaciones']) $$,
  'superadmin: nada de los archivos de los socios');
select isnt_empty($$ select * from tests.violaciones_storage(array['marcas']) $$,
  'control: el superadmin sí gestiona las marcas (el detector funciona)');

-- El dueño ve sus fotos; las exportaciones solo las entrega la función con URL firmada.
select tests.como('socio.centro@ejemplo.test');
select is(
  (select array_agg(v order by v) from tests.violaciones_storage(array['ejercicios-media', 'fotos-entreno', 'fotos-comida', 'fotos-progreso']) v
    where v like '%: lo ve'),
  array['ejercicios-media: lo ve', 'fotos-comida: lo ve', 'fotos-entreno: lo ve', 'fotos-progreso: lo ve'],
  'control: el dueño ve sus propias fotos'
);
select is_empty($$ select * from tests.violaciones_storage(array['exportaciones']) $$,
  'el dueño no lee ni escribe el bucket de exportaciones directamente');

select * from finish();
rollback;
