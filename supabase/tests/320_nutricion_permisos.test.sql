-- C-20: spec registro-nutricional y alimentos-y-recetas — quién ve y escribe los datos de
-- nutrición (design D4). Solo el titular, en su cadena, con el consentimiento
-- `registro_nutricional` vigente; nadie más, ni el admin ni el superadmin (RN-GI-04).
begin;
\ir _helpers.psql

select plan(50);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set a_glob   '''c3200000-0000-4000-8000-000000000001'''
\set a_mio    '''c3200000-0000-4000-8000-000000000002'''
\set p_glob   '''c3200000-0000-4000-8000-000000000101'''
\set p_mia    '''c3200000-0000-4000-8000-000000000102'''
\set r_mia    '''c3200000-0000-4000-8000-000000000201'''
\set c_mia    '''c3200000-0000-4000-8000-000000000401'''
\set c_dos_n  '''c3200000-0000-4000-8000-000000000402'''
\set c_dos_s  '''c3200000-0000-4000-8000-000000000403'''
\set c_baja   '''c3200000-0000-4000-8000-000000000404'''
\set i_mio    '''c3200000-0000-4000-8000-000000000501'''
\set m_mia    '''c3200000-0000-4000-8000-000000000601'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.dos.cadenas@ejemplo.test') as dos \gset
select tests.id('socio.baja@ejemplo.test') as baja \gset

-- Filas personales de nutrición que ve quien hace la consulta (security invoker: decide la RLS).
create function tests.nutricion_visible() returns integer language sql as $$
  select (select count(*) from public.meta_nutricional)
       + (select count(*) from public.alimento where ambito = 'personal')
       + (select count(*) from public.porcion_alimento p join public.alimento a on a.id = p.alimento_id where a.ambito = 'personal')
       + (select count(*) from public.receta)
       + (select count(*) from public.ingrediente_receta)
       + (select count(*) from public.comida_guardada)
       + (select count(*) from public.registro_comida)
       + (select count(*) from public.item_registro_comida)
       + (select count(*) from public.registro_agua)::integer;
$$;
grant execute on function tests.nutricion_visible() to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Datos de prueba (como postgres)
-- -----------------------------------------------------------------------------
delete from public.consentimiento where tipo = 'registro_nutricional';
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values
  (:'centro', :norte, 'registro_nutricional', 'v-test'),
  (:'centro', :norte, 'compartir_entrenador', 'v-test'),
  (tests.id('socio.norte@ejemplo.test'), :norte, 'registro_nutricional', 'v-test'),
  (tests.id('socio.sur@ejemplo.test'), :sur, 'registro_nutricional', 'v-test'),
  (:'dos', :norte, 'registro_nutricional', 'v-test'),
  (:'baja', :norte, 'registro_nutricional', 'v-test')
on conflict do nothing;

insert into public.alimento (id, ambito, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente)
values (:a_glob, 'global', 'Banana de prueba', 90, 1, 23, 0.3, 'plataforma');
insert into public.porcion_alimento (id, alimento_id, nombre, gramos) values (:p_glob, :a_glob, 'unidad', 120);
insert into public.alimento (id, ambito, usuario_id, gimnasio_id, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente)
values (:a_mio, 'personal', :'centro', :norte, 'Mi budín', 380, 6, 50, 17, 'usuario');
insert into public.porcion_alimento (id, alimento_id, nombre, gramos) values (:p_mia, :a_mio, 'rodaja', 60);
insert into public.meta_nutricional (id, usuario_id, gimnasio_id, vigente_desde, kcal, proteinas_g, carbohidratos_g, grasas_g, objetivo)
values (:m_mia, :'centro', :norte, current_date, 2500, 150, 300, 70, 'mantener');
insert into public.receta (id, usuario_id, gimnasio_id, nombre, porciones) values (:r_mia, :'centro', :norte, 'Licuado', 2);
insert into public.ingrediente_receta (receta_id, alimento_id, gramos) values (:r_mia, :a_glob, 240);
insert into public.comida_guardada (usuario_id, gimnasio_id, nombre, items)
values (:'centro', :norte, 'Merienda', jsonb_build_array(jsonb_build_object('alimentoId', :a_glob, 'gramos', 120)));
insert into public.registro_comida (id, usuario_id, gimnasio_id, fecha_local, momento)
values (:c_mia,   :'centro', :norte, current_date, 'merienda'),
       (:c_dos_n, :'dos',    :norte, current_date, 'cena'),
       (:c_dos_s, :'dos',    :sur,   current_date, 'cena'),
       (:c_baja,  :'baja',   :norte, current_date, 'cena');
insert into public.item_registro_comida (id, registro_id, alimento_id, gramos) values (:i_mio, :c_mia, :a_glob, 120);
insert into public.registro_agua (usuario_id, gimnasio_id, fecha_local, ml) values (:'centro', :norte, current_date, 500);

-- -----------------------------------------------------------------------------
-- El titular ve lo suyo; nadie más ve nada
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select is(tests.nutricion_visible(), 9, 'el titular ve sus 9 filas de nutrición');

select tests.como('socio.norte@ejemplo.test');
select is(tests.nutricion_visible(), 0, 'otro socio de la misma cadena no ve nada');
select tests.como('socio.sur@ejemplo.test');
select is(tests.nutricion_visible(), 0, 'un socio de otra cadena no ve nada');
select tests.como('entrenador.centro@ejemplo.test');
select is(tests.nutricion_visible(), 0, 'la entrenadora no ve nada aunque el socio le comparta sus entrenamientos');
select tests.como('entrenador.dos@ejemplo.test');
select is(tests.nutricion_visible(), 0, 'un entrenador que también es socio no ve los datos de otros');
select tests.como('admin.centro1@ejemplo.test');
select is(tests.nutricion_visible(), 0, 'el admin de sede no ve nada (RN-GI-04)');
select tests.como('admin.norte@ejemplo.test');
select is(tests.nutricion_visible(), 0, 'otro admin de sede no ve nada');
select tests.como('jefe.norte@ejemplo.test');
select is(tests.nutricion_visible(), 0, 'el jefe de administradores no ve nada');
select tests.como('superadmin@ejemplo.test');
select is(tests.nutricion_visible(), 0, 'el superadmin no ve nada');
select tests.como('profesional@ejemplo.test');
select is(tests.nutricion_visible(), 0, 'el profesional no ve nada en F1');
select tests.como('sin.gimnasio@ejemplo.test');
select is(tests.nutricion_visible(), 0, 'alguien sin gimnasio no ve nada');
select tests.como('socio.baja@ejemplo.test');
select is(tests.nutricion_visible(), 0, 'un socio dado de baja no ve sus datos de esa cadena');

select tests.anonimo();
select throws_ok($$ select count(*) from public.registro_comida $$, '42501', null, 'un anónimo no lee comidas');
select throws_ok($$ select count(*) from public.alimento $$, '42501', null, 'un anónimo no lee el catálogo');

-- Nadie más escribe
select tests.como('admin.centro1@ejemplo.test');
select throws_ok(
  format($$ insert into public.registro_comida (usuario_id, gimnasio_id, fecha_local, momento) values (%L, %L, current_date, 'cena') $$, :'centro', :norte),
  '42501', null, 'el admin no registra comidas por el socio');
with u as (update public.registro_comida set nota = 'x' where id = :c_mia returning 1)
select is(count(*)::int, 0, 'el admin no edita comidas del socio') from u;
select tests.como('superadmin@ejemplo.test');
select throws_ok(
  format($$ insert into public.meta_nutricional (usuario_id, gimnasio_id, vigente_desde, kcal, proteinas_g, carbohidratos_g, grasas_g, objetivo)
            values (%L, %L, current_date + 1, 2000, 100, 200, 60, 'mantener') $$, :'centro', :norte),
  '42501', null, 'el superadmin no escribe metas del socio');
select tests.como('socio.norte@ejemplo.test');
with u as (delete from public.item_registro_comida where id = :i_mio returning 1)
select is(count(*)::int, 0, 'otro socio no borra ítems ajenos') from u;
select throws_ok(
  format($$ insert into public.item_registro_comida (registro_id, alimento_id, gramos) values (%L, %L, 100) $$, :c_mia, :a_glob),
  '42501', null, 'otro socio no agrega ítems a una comida ajena');

-- -----------------------------------------------------------------------------
-- Catálogo global
-- -----------------------------------------------------------------------------
select tests.como('socio.menor@ejemplo.test');
select is((select count(*)::int from public.alimento where id = :a_glob), 1, 'el catálogo lo lee un socio sin consentimiento');
select is((select count(*)::int from public.porcion_alimento where id = :p_glob), 1, 'y sus porciones');
select tests.como('admin.centro1@ejemplo.test');
select is((select count(*)::int from public.alimento where id = :a_glob), 1, 'el catálogo lo lee el admin');
with u as (update public.alimento set nombre = 'Cambiado' where id = :a_glob returning 1)
select is(count(*)::int, 0, 'el admin no edita el catálogo') from u;
select tests.como('socio.centro@ejemplo.test');
select throws_ok(
  $$ insert into public.alimento (ambito, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente)
     values ('global', 'Global del socio', 100, 1, 1, 1, 'plataforma') $$,
  '42501', null, 'un socio no crea alimentos globales');
select throws_ok(
  format($$ insert into public.porcion_alimento (alimento_id, nombre, gramos) values (%L, 'plato', 300) $$, :a_glob),
  '42501', null, 'un socio no agrega porciones a un alimento global');
select tests.como('superadmin@ejemplo.test');
select lives_ok(
  $$ insert into public.alimento (ambito, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente)
     values ('global', 'Manzana de prueba', 52, 0.3, 14, 0.2, 'plataforma') $$,
  'el superadmin crea alimentos globales');
with u as (update public.alimento set verificado = true where id = :a_glob returning 1)
select is(count(*)::int, 1, 'el superadmin verifica un alimento global') from u;
select throws_ok(
  format($$ insert into public.porcion_alimento (alimento_id, nombre, gramos) values (%L, 'porción', 30) $$, :a_mio),
  '42501', null, 'el superadmin no toca las porciones de un alimento personal');

-- -----------------------------------------------------------------------------
-- El titular escribe lo suyo, sin cambiar titular ni cadena
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select lives_ok(
  format($$ insert into public.registro_comida (usuario_id, gimnasio_id, fecha_local, momento) values (%L, %L, current_date, 'cena') $$, :'centro', :norte),
  'el titular registra una comida');
select lives_ok(
  format($$ insert into public.item_registro_comida (registro_id, alimento_id, porcion_id, cantidad_porciones) values (%L, %L, %L, 1) $$, :c_mia, :a_mio, :p_mia),
  'el titular agrega un ítem con su alimento personal');
select lives_ok(
  format($$ insert into public.item_registro_comida (registro_id, origen, nombre, kcal) values (%L, 'rapida', 'Alfajor', 250) $$, :c_mia),
  'el titular hace una carga rápida');
select throws_ok(
  format($$ insert into public.item_registro_comida (registro_id, origen, nombre, kcal) values (%L, 'ia', 'Plato', 500) $$, :c_mia),
  '42501', null, 'el titular no crea ítems de IA');
select lives_ok(
  format($$ update public.registro_comida set borrado_en = now() where id = %L $$, :c_mia),
  'el titular borra una comida (borrado lógico)');
select lives_ok(
  format($$ update public.alimento set nombre = 'Mi budín de limón' where id = %L $$, :a_mio),
  'el titular edita su alimento personal');
select throws_ok(
  format($$ update public.alimento set verificado = true where id = %L $$, :a_mio),
  '23514', null, 'el titular no verifica su alimento personal');
select throws_ok(
  format($$ update public.registro_comida set gimnasio_id = %L where id = %L $$, :sur, :c_mia),
  '42501', null, 'no se cambia la cadena de una comida');
select throws_ok(
  format($$ update public.meta_nutricional set usuario_id = %L where id = %L $$, tests.id('socio.norte@ejemplo.test'), :m_mia),
  '42501', null, 'no se cambia el titular de una meta');
select throws_ok(
  format($$ update public.receta set kcal_porcion = 1 where id = %L $$, :r_mia),
  '42501', null, 'el titular no escribe los totales de la receta');
select throws_ok(
  format($$ insert into public.registro_comida (usuario_id, gimnasio_id, fecha_local, momento) values (%L, %L, current_date, 'cena') $$,
         tests.id('socio.norte@ejemplo.test'), :norte),
  '42501', null, 'el titular no registra comidas a nombre de otro');
select throws_ok(
  format($$ insert into public.registro_comida (usuario_id, gimnasio_id, fecha_local, momento) values (%L, %L, current_date, 'cena') $$, :'centro', :sur),
  '42501', null, 'el titular no escribe en una cadena donde no es socio');

-- -----------------------------------------------------------------------------
-- Retiro del consentimiento (RN-CO-03): corta lectura y escritura sin borrar
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select public.retirar_consentimiento(:norte, 'registro_nutricional');
select is(tests.nutricion_visible(), 0, 'tras retirar el consentimiento no ve nada');
select throws_ok(
  format($$ insert into public.registro_agua (usuario_id, gimnasio_id, fecha_local, ml) values (%L, %L, current_date, 250) $$, :'centro', :norte),
  '42501', null, 'tras retirar el consentimiento no escribe');
select is((select count(*)::int from public.alimento where id = :a_glob), 1, 'sin consentimiento sigue leyendo el catálogo');
select public.otorgar_consentimiento(:norte, 'registro_nutricional', 'v2');
-- 9 iniciales + 1 comida + 2 ítems; la comida borrada lógicamente la sigue viendo su titular.
select is(tests.nutricion_visible(), 12, 'al volver a otorgarlo ve los mismos datos');
select is((select count(*)::int from public.registro_comida where id = :c_mia and borrado_en is not null), 1,
  'sus datos no se borraron');

-- -----------------------------------------------------------------------------
-- Socio de dos cadenas, cadena suspendida
-- -----------------------------------------------------------------------------
select tests.como('socio.dos.cadenas@ejemplo.test');
select is((select array_agg(id) from public.registro_comida), array[:c_dos_n]::uuid[],
  'socio de dos cadenas con consentimiento solo en una: ve solo las comidas de esa');
select throws_ok(
  format($$ insert into public.registro_comida (usuario_id, gimnasio_id, fecha_local, momento) values (%L, %L, current_date, 'cena') $$, :'dos', :sur),
  '42501', null, 'y no escribe en la otra');

reset role;
update public.gimnasio set estado = 'suspendido' where id = :norte;
select tests.como('socio.centro@ejemplo.test');
select is(tests.nutricion_visible(), 12, 'con la cadena suspendida el socio lee');
select throws_ok(
  format($$ insert into public.registro_agua (usuario_id, gimnasio_id, fecha_local, ml) values (%L, %L, current_date, 250) $$, :'centro', :norte),
  '42501', null, 'con la cadena suspendida el socio no escribe');
with u as (update public.meta_nutricional set kcal = 2600 where id = :m_mia returning 1)
select is(count(*)::int, 0, 'con la cadena suspendida no edita su meta') from u;

select * from finish();
rollback;
