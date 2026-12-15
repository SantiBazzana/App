-- C-34: spec fotos-de-progreso — tabla, RPC y bucket privado `fotos-progreso` (ruta <persona>/<cadena>/<foto>.jpg).
begin;
\ir _helpers.psql

select no_plan();

\set norte '''b0000000-0000-4000-8000-000000000001'''
select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.norte@ejemplo.test') as snorte \gset
select tests.id('socio.menor@ejemplo.test') as menor \gset

update public.perfil_cadena set fecha_nacimiento = '1990-05-05' where usuario_id in (:'centro', :'snorte') and gimnasio_id = :norte;
update public.perfil_cadena set fecha_nacimiento = '2010-05-05', tutor_autorizado_en = now() where usuario_id = :'menor' and gimnasio_id = :norte;
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'centro', :norte, 'medidas_corporales', 'v-test'), (:'snorte', :norte, 'medidas_corporales', 'v-test'),
       (:'menor', :norte, 'medidas_corporales', 'v-test');

create function tests.foto(p_pose text, p_fecha date default current_date, p_gimnasio uuid default 'b0000000-0000-4000-8000-000000000001')
returns text language sql as $$ select (public.registrar_foto_progreso(p_gimnasio, p_fecha, p_pose::public.pose_foto_progreso)).storage_path $$;
grant execute on function tests.foto(text, date, uuid) to anon, authenticated;

select is((select public from storage.buckets where id = 'fotos-progreso'), false, 'El bucket existe y es privado');
select is((select file_size_limit from storage.buckets where id = 'fotos-progreso'), 2097152::bigint, 'Tamaño máximo: 2 MB');
select is((select allowed_mime_types from storage.buckets where id = 'fotos-progreso'), array['image/jpeg'], 'Solo JPEG');

-- -----------------------------------------------------------------------------
-- Registrar: tres poses por fecha
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select tests.foto('frente') as ruta_frente \gset
select is(:'ruta_frente', :'centro' || '/b0000000-0000-4000-8000-000000000001/' || (select id::text from public.foto_progreso where storage_path = :'ruta_frente') || '.jpg',
  'La ruta es <persona>/<cadena>/<foto>.jpg');
select lives_ok($$ select tests.foto('perfil') $$, 'Segunda pose');
select lives_ok($$ select tests.foto('espalda') $$, 'Tercera pose');
select throws_ok($$ select tests.foto(null) $$, 'P0001', 'DEMASIADAS_FOTOS_FECHA', 'Una cuarta foto de hoy se rechaza');
select lives_ok($$ select tests.foto('frente', current_date - 1) $$, 'Otra fecha empieza de cero');
select throws_ok($$ select tests.foto('frente', current_date - 1) $$, 'P0001', 'POSE_REPETIDA', 'Una sola foto por pose y fecha');
select lives_ok($$ select tests.foto(null, current_date - 2) $$, 'Sin pose');
select lives_ok($$ select tests.foto(null, current_date - 2) $$, 'varias sin pose, hasta 3');
select throws_ok($$ select tests.foto('foto-rara', current_date - 3) $$, '22P02', null, 'Una pose desconocida');
select throws_ok($$ select tests.foto('frente', current_date + 1) $$, 'P0001', 'FECHA_INVALIDA', 'Fecha futura');
select throws_ok($$ select tests.foto('frente', date '1999-12-31') $$, 'P0001', 'FECHA_INVALIDA', 'Anterior al 2000');
select throws_ok($$ select tests.foto('frente', current_date, 'b0000000-0000-4000-8000-000000000002') $$, 'P0001', 'NO_ES_MIEMBRO', 'Cadena ajena');

-- Cambiar fecha o pose.
select id as id_perfil from public.foto_progreso where usuario_id = :'centro' and pose = 'perfil' \gset
select lives_ok(format($$ select public.cambiar_foto_progreso(%L, current_date - 10, 'perfil') $$, :'id_perfil'), 'Cambia la fecha');
select is((select fecha from public.foto_progreso where id = :'id_perfil'), current_date - 10, 'y queda en la fecha nueva');
select throws_ok(format($$ select public.cambiar_foto_progreso(%L, current_date, 'frente') $$, :'id_perfil'),
  'P0001', 'POSE_REPETIDA', 'No pisa la pose de otra foto');
select lives_ok(format($$ select public.cambiar_foto_progreso(%L, current_date - 10, 'espalda') $$, :'id_perfil'), 'Cambia la pose');

-- Confirmar y sin confirmar.
select is((select confirmada_en from public.foto_progreso where id = :'id_perfil'), null, 'Recién registrada no está confirmada');
select lives_ok(format($$ select public.confirmar_foto_progreso(%L) $$, :'id_perfil'), 'Confirma después de subir');
select isnt((select confirmada_en from public.foto_progreso where id = :'id_perfil'), null, 'y queda confirmada');

-- -----------------------------------------------------------------------------
-- Menores y sin consentimiento
-- -----------------------------------------------------------------------------
select tests.como('socio.menor@ejemplo.test');
select throws_ok($$ select tests.foto('frente') $$, 'P0001', 'FOTOS_SOLO_MAYORES', 'Un menor no sube fotos de progreso, aun con autorización');
reset role;
update public.perfil_cadena set fecha_nacimiento = null where usuario_id = :'snorte' and gimnasio_id = :norte;
select tests.como('socio.norte@ejemplo.test');
select throws_ok($$ select tests.foto('frente') $$, 'P0001', 'FALTA_FECHA_NACIMIENTO', 'Sin fecha de nacimiento tampoco');
reset role;
update public.consentimiento set retirado_en = now() where usuario_id = :'snorte' and tipo = 'medidas_corporales';
update public.perfil_cadena set fecha_nacimiento = '1990-05-05' where usuario_id = :'snorte' and gimnasio_id = :norte;
select tests.como('socio.norte@ejemplo.test');
select throws_ok($$ select tests.foto('frente') $$, 'P0001', 'SIN_CONSENTIMIENTO', 'Sin consentimiento no se registran');

-- -----------------------------------------------------------------------------
-- Solo el titular ve la fila
-- -----------------------------------------------------------------------------
select is_empty($$ select 1 from public.foto_progreso $$, 'Otra socia no ve fotos ajenas');
select throws_ok($$ insert into public.foto_progreso (usuario_id, gimnasio_id, fecha, storage_path)
  values (auth.uid(), 'b0000000-0000-4000-8000-000000000001', current_date, 'x') $$, '42501', null, 'No escribe directo');
select tests.como('entrenador.centro@ejemplo.test');
select is_empty($$ select 1 from public.foto_progreso $$, 'El entrenador no ve fotos');
select tests.como('admin.norte@ejemplo.test');
select is_empty($$ select 1 from public.foto_progreso $$, 'El administrador no ve fotos');
select tests.como('jefe.norte@ejemplo.test');
select is_empty($$ select 1 from public.foto_progreso $$, 'El jefe no ve fotos');
select tests.como('superadmin@ejemplo.test');
select is_empty($$ select 1 from public.foto_progreso $$, 'El superadministrador no ve fotos');

-- -----------------------------------------------------------------------------
-- Storage: sube solo el titular una foto registrada
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select lives_ok(format($$ insert into storage.objects (bucket_id, name) values ('fotos-progreso', %L) $$, :'ruta_frente'),
  'El titular sube una foto registrada');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('fotos-progreso', %L) $$,
    :'centro' || '/b0000000-0000-4000-8000-000000000001/c3400000-0000-4000-8000-0000000000ff.jpg'),
  '42501', null, 'No sube una foto que no registró');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('fotos-progreso', %L) $$, :'centro' || '/foto-suelta.jpg'),
  '42501', null, 'No sube fuera de la forma <persona>/<cadena>/<foto>.jpg');
select isnt_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-progreso' and name = %L $$, :'ruta_frente'), 'Ve su archivo');

select tests.como('socio.norte@ejemplo.test');
select is_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-progreso' and name = %L $$, :'ruta_frente'),
  'Otro socio de la cadena no lo ve');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('fotos-progreso', %L) $$, :'ruta_frente' || 'x'),
  '42501', null, 'ni sube en la carpeta del titular');
select tests.como('entrenador.centro@ejemplo.test');
select is_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-progreso' and name = %L $$, :'ruta_frente'), 'El entrenador no lo ve');
select tests.como('jefe.norte@ejemplo.test');
select is_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-progreso' and name = %L $$, :'ruta_frente'), 'El jefe no lo ve');
select tests.como('superadmin@ejemplo.test');
select is_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-progreso' and name = %L $$, :'ruta_frente'), 'El superadministrador no lo ve');
select tests.como('jefe.sur@ejemplo.test');
select is_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-progreso' and name = %L $$, :'ruta_frente'), 'Nadie de otra cadena lo ve');

-- Sin el consentimiento, el titular tampoco lo ve.
reset role;
update public.consentimiento set retirado_en = now() where usuario_id = :'centro' and tipo = 'medidas_corporales';
select tests.como('socio.centro@ejemplo.test');
select is_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-progreso' and name = %L $$, :'ruta_frente'),
  'Sin el consentimiento no ve el archivo');
select is_empty($$ select 1 from public.foto_progreso $$, 'ni la fila');
reset role;
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto) values (:'centro', :norte, 'medidas_corporales', 'v-test-2');

-- -----------------------------------------------------------------------------
-- Borrar
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select id as select_id from public.foto_progreso where storage_path = :'ruta_frente' \gset
select lives_ok(format($$ select public.borrar_foto_progreso(%L) $$, :'select_id'), 'Borra la foto');
select is_empty(format($$ select 1 from public.foto_progreso where id = %L $$, :'select_id'), 'y desaparece la fila');
select throws_ok($$ select public.borrar_foto_progreso('00000000-0000-4000-8000-000000000000') $$, 'P0001', 'FOTO_INVALIDA', 'Una foto que no es suya');
select set_config('storage.allow_delete_query', 'true', true);
delete from storage.objects where bucket_id = 'fotos-progreso' and name = :'ruta_frente';
select is_empty(format($$ select 1 from storage.objects where bucket_id = 'fotos-progreso' and name = %L $$, :'ruta_frente'), 'El titular borra su archivo');
reset role;

-- -----------------------------------------------------------------------------
-- Sin confirmar a las 24 horas
-- -----------------------------------------------------------------------------
select is((select count(*)::int from public.fotos_progreso_huerfanas()), 0, 'Recién registradas no son huérfanas');
update public.foto_progreso set creada_en = now() - interval '25 hours' where usuario_id = :'centro' and confirmada_en is null;
select isnt((select count(*)::int from public.fotos_progreso_huerfanas()), 0, 'Sin confirmar a las 24 horas, sí');
select is((select count(*)::int from public.fotos_progreso_huerfanas() h join public.foto_progreso f on f.id = h.id where f.confirmada_en is not null),
  0, 'Las confirmadas nunca');
select throws_ok($$ set local role authenticated; select * from public.fotos_progreso_huerfanas() $$, '42501', null, 'Solo el servidor la llama');
reset role;

select * from finish();
rollback;
