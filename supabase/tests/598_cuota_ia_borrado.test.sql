-- C-27: spec fotos-de-comida-con-ia — borrar una foto no devuelve la cuota diaria ya consumida.
-- El titular puede borrar (y la limpieza de 24 h borra las fotos sin comida), pero lo consumido
-- sigue contando. Un análisis terminado en error sigue devolviendo su lugar.
begin;
\ir _helpers.psql

select plan(13);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set f1 '''c2700000-0000-4000-8000-000000000501'''
\set f2 '''c2700000-0000-4000-8000-000000000502'''
\set f3 '''c2700000-0000-4000-8000-000000000503'''
\set f4 '''c2700000-0000-4000-8000-000000000504'''
\set s1 '''c2700000-0000-4000-8000-000000000511'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.norte@ejemplo.test') as sabrina \gset

update public.gimnasio set ia_habilitada = true where id = :norte;
delete from public.consentimiento where tipo in ('registro_nutricional', 'fotos_ia');
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
select u, :norte, t, 'v-test'
  from (values (:'centro'::uuid), (:'sabrina'::uuid)) a(u)
  cross join (values ('registro_nutricional'::public.tipo_consentimiento), ('fotos_ia'::public.tipo_consentimiento)) c(t);
insert into public.foto_comida (id, usuario_id, gimnasio_id)
values (:f1, :'centro', :norte), (:f2, :'centro', :norte), (:f3, :'centro', :norte), (:s1, :'sabrina', :norte);

set local role service_role;
select (public.reservar_analisis_ia(:'centro', :f1)).id as a1 \gset
select public.reservar_analisis_ia(:'centro', :f2);
select public.reservar_analisis_ia(:'centro', :f3);
select public.registrar_resultado_analisis_ia(:'a1', 'ok', 'modelo-de-prueba', '{"items": []}', 1300, 500, 0.0004, null, null);
select (public.reservar_analisis_ia(:'sabrina', :s1)).id as as1 \gset
select public.registrar_resultado_analisis_ia(:'as1', 'error', 'modelo-de-prueba', null, 1300, 0, 0.0002, 'MODELO_NO_RESPONDE', null);

-- -----------------------------------------------------------------------------
-- El titular borra: un análisis terminado y otro en curso
-- -----------------------------------------------------------------------------
reset role;
select tests.como('socio.centro@ejemplo.test');
select lives_ok(format($$ delete from public.foto_comida where id in (%L, %L) $$, :f1, :f2),
  'el titular borra sus fotos');
reset role;
select is((select count(*)::integer from public.foto_comida where id in (:f1, :f2))
        + (select count(*)::integer from public.analisis_ia where foto_id in (:f1, :f2)), 0,
  'desaparecen las fotos y sus análisis');
reset role;
select tests.como('socio.centro@ejemplo.test');
select is((select usados || '/' || restantes from public.mi_cuota_ia(:norte)), '3/0',
  'borrar no devuelve cuota');
select lives_ok(format($$ insert into public.foto_comida (id, gimnasio_id) values (%L, %L) $$, :f4, :norte),
  'registra otra foto');
reset role;
set local role service_role;
select throws_ok(format($$ select public.reservar_analisis_ia(%L, %L) $$, :'centro', :f4),
  'P0001', 'CUOTA_AGOTADA', 'con la cuota agotada, borrar no habilita otro análisis');

-- -----------------------------------------------------------------------------
-- La limpieza de 24 h (borra como servidor) tampoco devuelve cuota
-- -----------------------------------------------------------------------------
select lives_ok(format($$ delete from public.foto_comida where id = %L $$, :f3),
  'el servidor borra la foto sin comida');
reset role;
select tests.como('socio.centro@ejemplo.test');
select is((select usados || '/' || restantes from public.mi_cuota_ia(:norte)), '3/0',
  'la limpieza no devuelve cuota');

-- -----------------------------------------------------------------------------
-- Un error sigue devolviendo el lugar, también si después se borra la foto
-- -----------------------------------------------------------------------------
reset role;
select tests.como('socio.norte@ejemplo.test');
select is((select usados || '/' || restantes from public.mi_cuota_ia(:norte)), '0/3',
  'un análisis en error no cuenta');
delete from public.foto_comida where id = :s1;
select is((select usados || '/' || restantes from public.mi_cuota_ia(:norte)), '0/3',
  'y borrar su foto no cambia nada');

-- -----------------------------------------------------------------------------
-- El registro de consumo: solo del servidor, se purga y se va con la cuenta
-- -----------------------------------------------------------------------------
reset role;
select ok((select relrowsecurity from pg_class where oid = 'privado.consumo_ia'::regclass)
      and not has_table_privilege('authenticated', 'privado.consumo_ia', 'select, insert, update, delete')
      and not has_table_privilege('anon', 'privado.consumo_ia', 'select, insert, update, delete'),
  'el registro de consumo tiene RLS y ningún acceso desde el cliente');

-- Al anotar un consumo nuevo se purgan los de más de un día de esa persona y cadena.
update privado.consumo_ia set dia_cadena = dia_cadena - 5 where usuario_id = :'centro';
insert into public.foto_comida (id, usuario_id, gimnasio_id) values (:f1, :'centro', :norte);
set local role service_role;
select public.reservar_analisis_ia(:'centro', :f1);
reset role;
select is((select count(*)::integer from privado.consumo_ia where usuario_id = :'centro'), 1,
  'los consumos viejos se purgan');

select lives_ok(format($$ select public.borrar_datos_titular(%L, %L) $$, :'centro', :norte),
  'borra sus datos de la cadena');
select is((select count(*)::integer from privado.consumo_ia where usuario_id = :'centro'), 0,
  'y con ellos el registro de consumo');

select * from finish();
rollback;
