-- C-27: spec fotos-de-comida-con-ia — quién ve, sube y borra (design D5).
-- Solo el titular. Ni el personal de la cadena ni el superadmin ni nadie de otra cadena.
-- `registro_nutricional` corta la lectura; `fotos_ia`, la IA apagada y la cadena suspendida
-- frenan las altas pero no la lectura de lo ya guardado; borrar es siempre posible.
begin;
\ir _helpers.psql

select plan(33);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set f_mia   '''c2700000-0000-4000-8000-000000000201'''
\set f_otra  '''c2700000-0000-4000-8000-000000000202'''
\set f_nueva '''c2700000-0000-4000-8000-000000000203'''
\set f_dos   '''c2700000-0000-4000-8000-000000000204'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.norte@ejemplo.test') as sabrina \gset
select tests.id('socio.dos.cadenas@ejemplo.test') as dos \gset

-- Filas de fotos y análisis que ve quien consulta (security invoker: decide la RLS).
create function tests.fotos_visibles() returns integer language sql as $$
  select (select count(*) from public.foto_comida) + (select count(*) from public.analisis_ia)::integer;
$$;
grant execute on function tests.fotos_visibles() to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Datos de prueba (como postgres)
-- -----------------------------------------------------------------------------
update public.gimnasio set ia_habilitada = true where id = :norte;
delete from public.consentimiento where tipo in ('registro_nutricional', 'fotos_ia');
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'centro', :norte, 'registro_nutricional', 'v-test'), (:'centro', :norte, 'fotos_ia', 'v-test'),
       (:'sabrina', :norte, 'registro_nutricional', 'v-test'), (:'sabrina', :norte, 'fotos_ia', 'v-test'),
       (:'dos', :norte, 'registro_nutricional', 'v-test'), (:'dos', :norte, 'fotos_ia', 'v-test');
insert into public.foto_comida (id, usuario_id, gimnasio_id) values (:f_mia, :'centro', :norte), (:f_otra, :'sabrina', :norte);
insert into public.analisis_ia (foto_id, usuario_id, gimnasio_id, estado, modelo, respuesta_json, intentos,
                                tokens_entrada, tokens_salida, costo_estimado_usd, dia_cadena)
values (:f_mia, :'centro', :norte, 'ok', 'modelo-de-prueba', '{"items": []}', 1, 1300, 500, 0.0004, current_date),
       (:f_otra, :'sabrina', :norte, 'ok', 'modelo-de-prueba', '{"items": []}', 1, 1300, 500, 0.0004, current_date);

-- -----------------------------------------------------------------------------
-- El titular ve lo suyo; nadie más ve nada
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select is(tests.fotos_visibles(), 2, 'el titular ve su foto y su análisis, no los de otra persona');

select tests.como('socio.norte@ejemplo.test');
select is(tests.fotos_visibles(), 2, 'la otra socia ve solo lo suyo');

select tests.como('entrenador.centro@ejemplo.test');
select is(tests.fotos_visibles(), 0, 'el entrenador no ve nada');
select tests.como('admin.centro1@ejemplo.test');
select is(tests.fotos_visibles(), 0, 'el admin de sede no ve nada');
select tests.como('jefe.norte@ejemplo.test');
select is(tests.fotos_visibles(), 0, 'el Jefe de Administradores no ve nada');
select tests.como('superadmin@ejemplo.test');
select is(tests.fotos_visibles(), 0, 'el superadmin no ve nada');
select tests.como('profesional@ejemplo.test');
select is(tests.fotos_visibles(), 0, 'el profesional no ve nada');
select tests.como('jefe.sur@ejemplo.test');
select is(tests.fotos_visibles(), 0, 'el Jefe de otra cadena no ve nada');
select tests.como('socio.sur@ejemplo.test');
select is(tests.fotos_visibles(), 0, 'un socio de otra cadena no ve nada');
select tests.anonimo();
select throws_ok($$ select count(*) from public.foto_comida $$, '42501', null, 'el anónimo no lee fotos');
select throws_ok($$ select count(*) from public.analisis_ia $$, '42501', null, 'el anónimo no lee análisis');

-- Otras personas no escriben sobre la foto ajena.
select tests.como('socio.norte@ejemplo.test');
update public.foto_comida set registro_id = null where id = :f_mia;
select tests.como('entrenador.centro@ejemplo.test');
delete from public.foto_comida where id = :f_mia;
select tests.como('jefe.norte@ejemplo.test');
delete from public.foto_comida where id = :f_mia;
reset role;
select is((select count(*)::integer from public.foto_comida where id = :f_mia), 1, 'nadie más borra la foto del titular');

-- -----------------------------------------------------------------------------
-- Columnas del negocio y escritura de análisis
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select lives_ok(format($$ select id, foto_id, estado, respuesta_json, intentos, error_codigo, creado_en, actualizado_en
  from public.analisis_ia where foto_id = %L $$, :f_mia), 'el socio lee las columnas de su análisis');
select throws_ok($$ select modelo from public.analisis_ia $$, '42501', null, 'el socio no lee el modelo');
select throws_ok($$ select costo_estimado_usd from public.analisis_ia $$, '42501', null, 'el socio no lee el costo');
select throws_ok($$ select tokens_entrada from public.analisis_ia $$, '42501', null, 'el socio no lee los tokens');
select throws_ok(format($$ insert into public.analisis_ia (foto_id, usuario_id, gimnasio_id, estado, dia_cadena)
  values (%L, %L, %L, 'pendiente', current_date) $$, :f_mia, :'centro', :norte),
  '42501', null, 'el socio no crea análisis');
select throws_ok(format($$ update public.analisis_ia set estado = 'error' where foto_id = %L $$, :f_mia),
  '42501', null, 'el socio no cambia un análisis');
select throws_ok(format($$ delete from public.analisis_ia where foto_id = %L $$, :f_mia),
  '42501', null, 'el socio no borra un análisis suelto');

-- -----------------------------------------------------------------------------
-- Altas: IA encendida, cadena activa y los dos consentimientos
-- -----------------------------------------------------------------------------
select lives_ok(format($$ insert into public.foto_comida (id, gimnasio_id) values (%L, %L) $$, :f_nueva, :norte),
  'con todo en regla registra una foto');
reset role;

-- Retira fotos_ia: ve lo guardado, no suma fotos nuevas.
update public.consentimiento set retirado_en = now() where usuario_id = :'centro' and gimnasio_id = :norte and tipo = 'fotos_ia';
select tests.como('socio.centro@ejemplo.test');
select is(tests.fotos_visibles(), 3, 'sin fotos_ia sigue viendo lo guardado');
select throws_ok(format($$ insert into public.foto_comida (gimnasio_id) values (%L) $$, :norte),
  '42501', null, 'sin fotos_ia no registra fotos nuevas');
reset role;
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto) values (:'centro', :norte, 'fotos_ia', 'v-test-2');
select tests.como('socio.centro@ejemplo.test');
select lives_ok(format($$ insert into public.foto_comida (id, gimnasio_id) values (%L, %L) $$, :f_dos, :norte),
  'al volver a otorgar fotos_ia registra otra vez');
reset role;

-- IA apagada por la cadena.
update public.gimnasio set ia_habilitada = false where id = :norte;
select tests.como('socio.centro@ejemplo.test');
select is(tests.fotos_visibles(), 4, 'con la IA apagada sigue viendo lo guardado');
select throws_ok(format($$ insert into public.foto_comida (gimnasio_id) values (%L) $$, :norte),
  '42501', null, 'con la IA apagada no registra fotos');
reset role;
update public.gimnasio set ia_habilitada = true where id = :norte;

-- Cadena suspendida: lee, no escribe.
update public.gimnasio set estado = 'suspendido' where id = :norte;
select tests.como('socio.centro@ejemplo.test');
select is(tests.fotos_visibles(), 4, 'con la cadena suspendida lee');
select throws_ok(format($$ insert into public.foto_comida (gimnasio_id) values (%L) $$, :norte),
  '42501', null, 'con la cadena suspendida no registra fotos');
reset role;
update public.gimnasio set estado = 'activo' where id = :norte;

-- Retira registro_nutricional: se corta la lectura, sin borrar nada.
update public.consentimiento set retirado_en = now()
 where usuario_id = :'centro' and gimnasio_id = :norte and tipo = 'registro_nutricional';
select tests.como('socio.centro@ejemplo.test');
select is(tests.fotos_visibles(), 0, 'sin registro_nutricional no ve fotos ni análisis');
select throws_ok(format($$ insert into public.foto_comida (gimnasio_id) values (%L) $$, :norte),
  '42501', null, 'sin registro_nutricional no registra fotos');
reset role;
select is((select count(*)::integer from public.foto_comida where usuario_id = :'centro'), 3, 'las fotos siguen en la base');

-- Con registro_nutricional retirado no alcanza ni a sus filas: tampoco las borra (como el resto de la nutrición).
select tests.como('socio.centro@ejemplo.test');
delete from public.foto_comida where id = :f_mia;
reset role;
select is((select count(*)::integer from public.foto_comida where id = :f_mia), 1, 'sin registro_nutricional no borra sus fotos');

-- Con el consentimiento vigente y sin fotos_ia ni IA, sí las borra.
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto) values (:'centro', :norte, 'registro_nutricional', 'v-test-3');
update public.gimnasio set ia_habilitada = false where id = :norte;
select tests.como('socio.centro@ejemplo.test');
delete from public.foto_comida where id = :f_mia;
reset role;
select is((select count(*)::integer from public.foto_comida where id = :f_mia), 0, 'con la IA apagada y sin fotos_ia borra su foto');
select is((select count(*)::integer from public.analisis_ia where foto_id = :f_mia), 0, 'y se van sus análisis');

select * from finish();
rollback;
