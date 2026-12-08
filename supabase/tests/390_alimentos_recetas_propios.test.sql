-- C-24: spec alimentos-y-recetas (alta y edición en una operación, recetas al día con sus
-- alimentos, búsqueda de recetas) y registro-nutricional (agregar una receta) — design D1 a D4.
-- Las RPC son security invoker: decide la RLS de C-20 (solo el titular, en su cadena, con el
-- consentimiento vigente).
begin;
\ir _helpers.psql

select plan(37);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set arroz '''f7000000-0000-4000-8000-000000000001'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.norte@ejemplo.test') as otro \gset

-- Arma el alimento como lo manda la app: valores por 100 g y una porción de referencia.
create function tests.alim(p_nombre text, p_kcal numeric, p_porcion text default '100 g', p_gramos numeric default 100,
                           p_extra jsonb default '{}')
returns jsonb language sql as $$
  select jsonb_build_object('nombre', p_nombre, 'kcal100g', p_kcal, 'proteinas100g', 5, 'carbohidratos100g', 10,
                            'grasas100g', 1, 'porcion', jsonb_build_object('nombre', p_porcion, 'gramos', p_gramos)) || p_extra;
$$;
grant execute on function tests.alim(text, numeric, text, numeric, jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- Datos de prueba (como postgres)
-- -----------------------------------------------------------------------------
delete from public.consentimiento where tipo = 'registro_nutricional';
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'centro', :norte, 'registro_nutricional', 'v-test'), (:'otro', :norte, 'registro_nutricional', 'v-test');

insert into public.alimento (ambito, usuario_id, gimnasio_id, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente)
values ('personal', :'otro', :norte, 'Secreto de Norte', 200, 1, 1, 1, 'usuario');
select id as a_ajeno from public.alimento where nombre = 'Secreto de Norte' \gset
insert into public.receta (usuario_id, gimnasio_id, nombre, porciones)
values (:'otro', :norte, 'Receta secreta de Norte', 1);
select id as r_ajena from public.receta where nombre = 'Receta secreta de Norte' \gset

-- -----------------------------------------------------------------------------
-- Alimento propio (D1)
-- -----------------------------------------------------------------------------
select has_function('public', 'guardar_alimento_personal', array['uuid', 'jsonb'], 'existe guardar_alimento_personal');

select tests.como('socio.centro@ejemplo.test');
select public.guardar_alimento_personal(:norte, tests.alim('Yogur de prueba', 80, 'unidad', 50,
         '{"marca": "Marca de prueba", "fibra100g": 0.5}')) as a_yogur \gset
select is((select (ambito, fuente, verificado, usuario_id, kcal_100g, marca, fibra_100g)
             from public.alimento where id = :'a_yogur'),
  ('personal'::public.ambito_alimento, 'usuario'::public.fuente_alimento, false, :'centro'::uuid, 80.0::numeric(5, 1),
   'Marca de prueba'::text, 0.50::numeric(5, 2))::record,
  'Alta con porción: alimento personal del socio, fuente usuario, sin verificar');
select is((select array_agg((nombre, gramos)::text) from public.porcion_alimento where alimento_id = :'a_yogur'),
  array['(unidad,50.0)'], 'queda su porción "unidad" de 50 g');

select lives_ok(format('select public.guardar_alimento_personal(%L, %L)', :norte,
                       tests.alim('Yogur de prueba', 90, 'pote', 125) || jsonb_build_object('id', :'a_yogur')),
  'edición del alimento propio');
select is((select array_agg((nombre, gramos)::text) from public.porcion_alimento where alimento_id = :'a_yogur'),
  array['(pote,125.0)'], 'la edición reemplaza la porción de referencia');
select is((select kcal_100g from public.alimento where id = :'a_yogur'), 90.0::numeric(5, 1), 'y los valores');

select throws_ok(format('select public.guardar_alimento_personal(%L, %L)', :norte, tests.alim('Fuera de rango', 950)),
  'P0001', 'DATOS_INVALIDOS', 'Valores fuera de rango: 950 kcal cada 100 g se rechaza');
select is((select count(*)::int from public.alimento where nombre = 'Fuera de rango'), 0, 'sin restos del alimento');
select throws_ok(format('select public.guardar_alimento_personal(%L, %L)', :norte, tests.alim(' ', 100)),
  'P0001', 'DATOS_INVALIDOS', 'sin nombre se rechaza');
select throws_ok(format('select public.guardar_alimento_personal(%L, %L)', :norte,
                        tests.alim('Robado', 100) || jsonb_build_object('id', :'a_ajeno')),
  'P0001', 'ALIMENTO_NO_PERMITIDO', 'Alimento ajeno: no se puede editar');
reset role;
select is((select nombre from public.alimento where id = :'a_ajeno'), 'Secreto de Norte', 'el ajeno queda igual');

select tests.como('socio.dos.cadenas@ejemplo.test');
select throws_ok(format('select public.guardar_alimento_personal(%L, %L)', :norte, tests.alim('Sin permiso', 100)),
  '42501', null, 'sin consentimiento: la base lo rechaza');

-- -----------------------------------------------------------------------------
-- Receta (D2)
-- -----------------------------------------------------------------------------
select has_function('public', 'guardar_receta', array['uuid', 'jsonb'], 'existe guardar_receta');

select tests.como('socio.centro@ejemplo.test');
select public.guardar_alimento_personal(:norte, tests.alim('Lenteja de prueba', 100)) as a_lenteja \gset
select public.guardar_alimento_personal(:norte, tests.alim('Cebolla de prueba', 40)) as a_cebolla \gset

-- 200 g de arroz (260 kcal) + 300 g de lenteja (300) + 100 g de cebolla (40) = 600 kcal en 2 porciones.
select (public.guardar_receta(:norte, jsonb_build_object('nombre', 'Guiso de lentejas', 'porciones', 2, 'ingredientes',
         jsonb_build_array(jsonb_build_object('alimentoId', :arroz, 'gramos', 200),
                           jsonb_build_object('alimentoId', :'a_lenteja', 'gramos', 300),
                           jsonb_build_object('alimentoId', :'a_cebolla', 'gramos', 100))))).id as r_guiso \gset
select is((select (kcal_porcion, gramos_porcion) from public.receta where id = :'r_guiso'),
  (300.0::numeric(8, 1), 300.0::numeric(8, 1))::record, 'alta: totales por porción calculados por la base');
select is((select count(*)::int from public.ingrediente_receta where receta_id = :'r_guiso'), 3, 'con sus 3 ingredientes');

select is((public.guardar_receta(:norte, jsonb_build_object('id', :'r_guiso', 'nombre', 'Guiso de lentejas', 'porciones', 2,
            'ingredientes', jsonb_build_array(jsonb_build_object('alimentoId', :arroz, 'gramos', 200),
                                              jsonb_build_object('alimentoId', :'a_lenteja', 'gramos', 300))))).kcal_porcion,
  280.0::numeric(8, 1), 'Reemplazar ingredientes: totales recalculados');
select is((select count(*)::int from public.ingrediente_receta where receta_id = :'r_guiso'), 2, 'quedan esos 2');

select throws_ok(format('select public.guardar_receta(%L, %L)', :norte,
                        jsonb_build_object('nombre', 'Receta mala', 'porciones', 1, 'ingredientes',
                          jsonb_build_array(jsonb_build_object('alimentoId', :arroz, 'gramos', 100),
                                            jsonb_build_object('alimentoId', :'a_ajeno', 'gramos', 100)))),
  'P0001', 'ALIMENTO_NO_PERMITIDO', 'Ingrediente no permitido: el alimento de otro socio');
select is((select count(*)::int from public.receta where nombre = 'Receta mala'), 0, 'se rechaza la receta entera');
select throws_ok(format('select public.guardar_receta(%L, %L)', :norte,
                        '{"nombre": "Vacía", "porciones": 1, "ingredientes": []}'),
  'P0001', 'DATOS_INVALIDOS', 'sin ingredientes se rechaza');
select throws_ok(format('select public.guardar_receta(%L, %L)', :norte,
                        jsonb_build_object('id', :'r_ajena', 'nombre', 'Mía', 'porciones', 1, 'ingredientes',
                          jsonb_build_array(jsonb_build_object('alimentoId', :arroz, 'gramos', 100)))),
  'P0001', 'RECETA_NO_PERMITIDA', 'la receta de otro socio no se puede editar');

-- Un ingrediente dado de baja puede quedar al editar, pero no se puede sumar a otra receta.
update public.alimento set borrado_en = now() where id = :'a_lenteja';
select lives_ok(format('select public.guardar_receta(%L, %L)', :norte,
                       jsonb_build_object('id', :'r_guiso', 'nombre', 'Guiso de lentejas', 'porciones', 2, 'ingredientes',
                         jsonb_build_array(jsonb_build_object('alimentoId', :arroz, 'gramos', 200),
                                           jsonb_build_object('alimentoId', :'a_lenteja', 'gramos', 200)))),
  'editar una receta que tiene un alimento dado de baja');
select throws_ok(format('select public.guardar_receta(%L, %L)', :norte,
                        jsonb_build_object('nombre', 'Otra', 'porciones', 1, 'ingredientes',
                          jsonb_build_array(jsonb_build_object('alimentoId', :'a_lenteja', 'gramos', 100)))),
  'P0001', 'ALIMENTO_NO_PERMITIDO', 'un alimento dado de baja no se suma a una receta nueva');

-- -----------------------------------------------------------------------------
-- Recetas al día con sus alimentos (D3)
-- -----------------------------------------------------------------------------
select public.guardar_alimento_personal(:norte, tests.alim('Base de prueba', 100)) as a_base \gset
select (public.guardar_receta(:norte, jsonb_build_object('nombre', 'Receta simple', 'porciones', 1, 'ingredientes',
         jsonb_build_array(jsonb_build_object('alimentoId', :'a_base', 'gramos', 100))))).id as r_simple \gset
select (public.agregar_a_comida(:norte, current_date, 'almuerzo',
         jsonb_build_object('recetaId', :'r_simple', 'cantidadPorciones', 1))).id as i_simple \gset
select is((select kcal from public.item_registro_comida where id = :'i_simple'), 100.0::numeric(7, 1),
  'la receta registrada en el almuerzo: 100 kcal');

select public.guardar_alimento_personal(:norte, tests.alim('Base de prueba', 200) || jsonb_build_object('id', :'a_base'));
select is((select kcal_porcion from public.receta where id = :'r_simple'), 200.0::numeric(8, 1),
  'Editar un alimento de una receta: la receta pasa a 200 kcal por porción');
select is((select kcal from public.item_registro_comida where id = :'i_simple'), 100.0::numeric(7, 1),
  'y el ítem del almuerzo sigue con 100 kcal');

-- Un alimento global corregido (superadmin o importación) también recalcula.
reset role;
update public.alimento set kcal_100g = 140 where id = :arroz;
select is((select kcal_porcion from public.receta where id = :'r_guiso'), 240.0::numeric(8, 1),
  'corregir un alimento global recalcula las recetas que lo usan');

select tests.como('socio.centro@ejemplo.test');
update public.receta set borrado_en = now() where id = :'r_simple';
select public.guardar_alimento_personal(:norte, tests.alim('Base de prueba', 300) || jsonb_build_object('id', :'a_base'));
select is((select kcal_porcion from public.receta where id = :'r_simple'), 200.0::numeric(8, 1),
  'una receta dada de baja no se recalcula');

-- -----------------------------------------------------------------------------
-- Búsqueda de recetas (D4)
-- -----------------------------------------------------------------------------
select has_function('public', 'buscar_recetas', array['uuid', 'text', 'integer'], 'existe buscar_recetas');

select public.guardar_alimento_personal(:norte, tests.alim('Avena de prueba', 250)) as a_avena \gset
select (public.guardar_receta(:norte, jsonb_build_object('nombre', 'Budín de avena', 'porciones', 1, 'ingredientes',
         jsonb_build_array(jsonb_build_object('alimentoId', :'a_avena', 'gramos', 100))))).id as r_budin \gset

select is((select array_agg(nombre) from public.buscar_recetas(:norte, 'guiso lenteja')), array['Guiso de lentejas'],
  'Sin acentos: "guiso lenteja" encuentra "Guiso de lentejas"');
select is((select array_agg(nombre) from public.buscar_recetas(:norte, 'BUDIN')), array['Budín de avena'],
  'sin acentos ni mayúsculas');
select is((select array_agg(nombre order by nombre) from public.buscar_recetas(:norte, '')),
  array['Budín de avena', 'Guiso de lentejas'], 'sin texto: todas las propias no borradas, por nombre');
select is_empty($$ select 1 from public.buscar_recetas('b0000000-0000-4000-8000-000000000001', 'secreta de norte') $$,
  'Receta ajena: no aparece');
select is_empty($$ select 1 from public.buscar_recetas('b0000000-0000-4000-8000-000000000001', 'receta simple') $$,
  'la dada de baja no aparece');

-- -----------------------------------------------------------------------------
-- Agregar una receta a una comida (registro-nutricional)
-- -----------------------------------------------------------------------------
select is((select (i.nombre, i.kcal, i.receta_id)
             from public.agregar_a_comida(:norte, current_date, 'merienda',
                    jsonb_build_object('recetaId', :'r_budin', 'cantidadPorciones', 1.5)) i),
  ('Budín de avena'::text, 375.0::numeric(7, 1), :'r_budin'::uuid)::record,
  'Receta por porciones: 1,5 porciones de 250 kcal son 375 kcal, con el nombre de la receta');
select throws_ok(format('select public.agregar_a_comida(%L, current_date, %L, %L)', :norte, 'cena',
                        jsonb_build_object('recetaId', :'r_ajena', 'cantidadPorciones', 1)),
  'P0001', 'RECETA_NO_PERMITIDA', 'Receta ajena: la base lo rechaza');
select throws_ok(format('select public.agregar_a_comida(%L, current_date, %L, %L)', :norte, 'cena',
                        jsonb_build_object('recetaId', :'r_budin')),
  'P0001', 'DATOS_INVALIDOS', 'una receta sin cantidad de porciones se rechaza');

select * from finish();
rollback;
