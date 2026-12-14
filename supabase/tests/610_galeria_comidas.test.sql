-- C-30: spec galeria-de-comidas — la hora y la nota las cambia solo el titular, y borrar la foto
-- deja la comida con sus ítems. Quién ve y borra fotos ya lo cubren 592 y 596.
begin;
\ir _helpers.psql

select plan(12);

\set norte  '''b0000000-0000-4000-8000-000000000001'''
\set comida '''c3000000-0000-4000-8000-000000000401'''
\set f_mia  '''c3000000-0000-4000-8000-000000000501'''

select tests.id('socio.centro@ejemplo.test') as centro \gset

delete from public.consentimiento where tipo = 'registro_nutricional';
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'centro', :norte, 'registro_nutricional', 'v-test'),
       (tests.id('socio.norte@ejemplo.test'), :norte, 'registro_nutricional', 'v-test');
insert into public.registro_comida (id, usuario_id, gimnasio_id, fecha_local, momento)
values (:comida, :'centro', :norte, current_date, 'almuerzo');
insert into public.item_registro_comida (registro_id, gramos, origen, nombre, kcal)
values (:comida, 150, 'manual', 'Milanesa', 461);
insert into public.foto_comida (id, usuario_id, gimnasio_id, registro_id) values (:f_mia, :'centro', :norte, :comida);

-- El titular carga y quita la hora y la nota.
select tests.como('socio.centro@ejemplo.test');
select lives_ok(format($$ update public.registro_comida set hora_local = '21:30', nota = 'Cumple de Ana' where id = %L $$, :comida),
  'el titular carga la hora y la nota');
select is((select to_char(hora_local, 'HH24:MI') || ' ' || nota from public.registro_comida where id = :comida),
  '21:30 Cumple de Ana', 'quedan guardadas');
select lives_ok(format($$ update public.registro_comida set nota = null where id = %L $$, :comida), 'el titular quita la nota');
select throws_ok(format($$ update public.registro_comida set nota = repeat('a', 501) where id = %L $$, :comida),
  '23514', null, 'una nota de más de 500 caracteres no entra');

-- Nadie más la cambia.
select tests.como('socio.norte@ejemplo.test');
update public.registro_comida set nota = 'ajena' where id = :comida;
select tests.como('entrenador.centro@ejemplo.test');
update public.registro_comida set nota = 'ajena' where id = :comida;
select tests.como('admin.centro1@ejemplo.test');
update public.registro_comida set nota = 'ajena' where id = :comida;
select tests.como('socio.sur@ejemplo.test');
update public.registro_comida set nota = 'ajena' where id = :comida;
reset role;
select is((select nota from public.registro_comida where id = :comida), null::text, 'ni otro socio, ni el personal, ni otra cadena');

-- Sin consentimiento no escribe.
update public.consentimiento set retirado_en = now() where usuario_id = :'centro' and tipo = 'registro_nutricional';
select tests.como('socio.centro@ejemplo.test');
update public.registro_comida set nota = 'sin permiso' where id = :comida;
reset role;
select is((select nota from public.registro_comida where id = :comida), null::text, 'sin registro_nutricional no cambia nada');
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto) values (:'centro', :norte, 'registro_nutricional', 'v-test-2');

-- Borrar la foto deja la comida.
select tests.como('socio.centro@ejemplo.test');
select lives_ok(format($$ delete from public.foto_comida where id = %L $$, :f_mia), 'el titular borra la foto');
reset role;
select is((select count(*)::integer from public.foto_comida where id = :f_mia), 0, 'la foto se fue');
select is((select count(*)::integer from public.registro_comida where id = :comida), 1, 'la comida queda');
select is((select borrado_en from public.registro_comida where id = :comida), null::timestamptz, 'y sigue vigente');
select is((select count(*)::integer from public.item_registro_comida where registro_id = :comida), 1, 'con sus ítems');
select is((select to_char(hora_local, 'HH24:MI') from public.registro_comida where id = :comida), '21:30', 'y su hora');

select * from finish();
rollback;
