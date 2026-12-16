-- C-20: specs alimentos-y-recetas, registro-nutricional y metas-nutricionales — tablas, enums,
-- checks, snapshot de valores, totales de la receta, comidas guardadas y fecha local
-- (design D1, D2, D3, D6, D7, D8). Corre como postgres: los permisos están en 320 y 330.
begin;
\ir _helpers.psql

select plan(73);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set a_arroz  '''c2000000-0000-4000-8000-000000000001'''
\set a_papa   '''c2000000-0000-4000-8000-000000000002'''
\set a_leche  '''c2000000-0000-4000-8000-000000000003'''
\set a_mio    '''c2000000-0000-4000-8000-000000000011'''
\set a_ajeno  '''c2000000-0000-4000-8000-000000000012'''
\set a_mio_sur '''c2000000-0000-4000-8000-000000000013'''
\set p_unidad '''c2000000-0000-4000-8000-000000000101'''
\set p_taza   '''c2000000-0000-4000-8000-000000000102'''
\set r_guiso  '''c2000000-0000-4000-8000-000000000201'''
\set r_ajena  '''c2000000-0000-4000-8000-000000000202'''
\set ing_papa '''c2000000-0000-4000-8000-000000000302'''
\set c_almuerzo '''c2000000-0000-4000-8000-000000000401'''
\set i_gramos '''c2000000-0000-4000-8000-000000000501'''
\set i_porcion '''c2000000-0000-4000-8000-000000000502'''
\set i_receta '''c2000000-0000-4000-8000-000000000503'''
\set i_rapida '''c2000000-0000-4000-8000-000000000504'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.norte@ejemplo.test') as otro \gset

-- -----------------------------------------------------------------------------
-- Tablas y enums (D1)
-- -----------------------------------------------------------------------------
select has_table('public', t, 'existe la tabla ' || t)
  from unnest(array['meta_nutricional', 'alimento', 'porcion_alimento', 'receta', 'ingrediente_receta',
                    'comida_guardada', 'registro_comida', 'item_registro_comida', 'registro_agua']) as t;

select enum_has_labels('public', 'ambito_alimento', array['global', 'personal'], 'enum ambito_alimento');
select enum_has_labels('public', 'fuente_alimento',
  array['argenfoods', 'usda', 'open_food_facts', 'usuario', 'plataforma'], 'enum fuente_alimento');
select enum_has_labels('public', 'categoria_alimento', array[
  'lacteos', 'carnes', 'pescados_y_mariscos', 'huevos', 'cereales_y_derivados', 'legumbres', 'verduras',
  'frutas', 'frutos_secos_y_semillas', 'grasas_y_aceites', 'azucares_y_dulces', 'bebidas',
  'comidas_preparadas', 'snacks', 'suplementos', 'otros'], 'enum categoria_alimento');
select enum_has_labels('public', 'tipo_dia', array['entreno', 'descanso', 'todos'], 'enum tipo_dia');
select enum_has_labels('public', 'origen_meta', array['calculada', 'manual', 'profesional'], 'enum origen_meta');
select enum_has_labels('public', 'origen_item_comida', array['manual', 'ia', 'rapida', 'copia', 'dieta'], 'enum origen_item_comida');
select enum_has_labels('public', 'momento_comida',
  array['desayuno', 'almuerzo', 'merienda', 'cena', 'colacion'], 'enum momento_comida');
select enum_has_labels('public', 'objetivo_nutricional',
  array['bajar_grasa', 'mantener', 'ganar_musculo'], 'enum objetivo_nutricional');

-- -----------------------------------------------------------------------------
-- Alimentos (D1, D2)
-- -----------------------------------------------------------------------------
insert into public.alimento (id, ambito, nombre, categoria, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g,
                             fuente, fuente_ref, codigo_barras)
values
  (:a_arroz, 'global', 'Arroz blanco cocido', 'cereales_y_derivados', 200, 10, 20, 5, 'usda', 'usda-1', '7790000000001'),
  (:a_papa,  'global', 'Puré de papa',        'verduras',             50,  2,  10, 0, 'usda', 'usda-2', null),
  (:a_leche, 'global', 'Leche entera',        'lacteos',              100, 3,  5,  3, 'plataforma', null, null);
insert into public.alimento (id, ambito, usuario_id, gimnasio_id, nombre, kcal_100g, proteinas_100g, carbohidratos_100g,
                             grasas_100g, fuente)
values
  (:a_mio,     'personal', :'centro', :norte, 'Mi granola casera', 450, 10, 60, 18, 'usuario'),
  (:a_ajeno,   'personal', :'otro',   :norte, 'Granola de otro',   450, 10, 60, 18, 'usuario'),
  (:a_mio_sur, 'personal', :'centro', :sur,   'Granola en Sur',    450, 10, 60, 18, 'usuario');

select is((select count(*)::int from public.alimento where id in (:a_arroz, :a_papa, :a_leche, :a_mio, :a_ajeno, :a_mio_sur)),
  6, 'se guardan alimentos globales y personales válidos');

select throws_ok(
  format($$ insert into public.alimento (ambito, usuario_id, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente)
            values ('global', %L, 'Global con dueño', 100, 1, 1, 1, 'usda') $$, :'centro'),
  '23514', null, 'un alimento global no tiene dueño');
select throws_ok(
  format($$ insert into public.alimento (ambito, usuario_id, gimnasio_id, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente)
            values ('personal', %L, %L, 'Personal de USDA', 100, 1, 1, 1, 'usda') $$, :'centro', :norte),
  '23514', null, 'un alimento personal tiene fuente usuario');
select throws_ok(
  $$ insert into public.alimento (ambito, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente)
     values ('global', 'Global del usuario', 100, 1, 1, 1, 'usuario') $$,
  '23514', null, 'un alimento global no tiene fuente usuario');
select throws_ok(
  format($$ insert into public.alimento (ambito, usuario_id, gimnasio_id, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente, verificado)
            values ('personal', %L, %L, 'Verificado', 100, 1, 1, 1, 'usuario', true) $$, :'centro', :norte),
  '23514', null, 'un alimento personal no está verificado');
select throws_ok(
  $$ insert into public.alimento (ambito, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente)
     values ('global', 'Grasa imposible', 100, 1, 1, 120, 'usda') $$,
  '23514', null, 'grasas por 100 g hasta 100');
select throws_ok(
  $$ insert into public.alimento (ambito, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente)
     values ('global', 'Kcal imposible', 950, 1, 1, 1, 'usda') $$,
  '23514', null, 'kcal por 100 g hasta 900');
select throws_ok(
  $$ insert into public.alimento (ambito, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente, sodio_mg_100g)
     values ('global', 'Sodio imposible', 100, 1, 1, 1, 'usda', 100001) $$,
  '23514', null, 'sodio hasta 100 000 mg');
select throws_ok(
  $$ insert into public.alimento (ambito, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente, codigo_barras)
     values ('global', 'Código raro', 100, 1, 1, 1, 'usda', '12ab') $$,
  '23514', null, 'el código de barras tiene de 8 a 14 dígitos');
select throws_ok(
  $$ insert into public.alimento (ambito, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente)
     values ('global', '  ', 100, 1, 1, 1, 'usda') $$,
  '23514', null, 'el nombre no puede estar vacío');
select throws_ok(
  $$ insert into public.alimento (ambito, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente, fuente_ref)
     values ('global', 'Otro arroz', 100, 1, 1, 1, 'usda', 'usda-1') $$,
  '23505', null, 'no se repite fuente y referencia (importación idempotente)');
select lives_ok(
  $$ insert into public.alimento (ambito, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente, codigo_barras)
     values ('global', 'Arroz de otra fuente', 200, 10, 20, 5, 'open_food_facts', '7790000000001') $$,
  'el código de barras se puede repetir entre fuentes');

select ok(exists (select 1 from pg_indexes where schemaname = 'public' and tablename = 'alimento'
                   and indexdef ilike '%gin_trgm_ops%' and indexdef ilike '%normalizar(nombre)%'),
  'índice trigram sobre el nombre normalizado');
select ok(exists (select 1 from pg_indexes where schemaname = 'public' and tablename = 'alimento'
                   and indexdef ilike '%(codigo_barras)%'),
  'índice por código de barras');

-- Porciones caseras
insert into public.porcion_alimento (id, alimento_id, nombre, gramos)
values (:p_unidad, :a_arroz, 'unidad', 50), (:p_taza, :a_leche, 'taza', 200);
select throws_ok(
  format($$ insert into public.porcion_alimento (alimento_id, nombre, gramos) values (%L, 'plato', 0) $$, :a_arroz),
  '23514', null, 'una porción tiene más de 0 g');
select throws_ok(
  format($$ insert into public.porcion_alimento (alimento_id, nombre, gramos) values (%L, 'Únidad', 30) $$, :a_arroz),
  '23505', null, 'no se repite el nombre de la porción en el alimento (sin acentos ni mayúsculas)');

-- -----------------------------------------------------------------------------
-- Recetas (D6)
-- -----------------------------------------------------------------------------
insert into public.receta (id, usuario_id, gimnasio_id, nombre, porciones)
values (:r_guiso, :'centro', :norte, 'Guiso de prueba', 4),
       (:r_ajena, :'otro',   :norte, 'Receta de otro', 1);
insert into public.ingrediente_receta (receta_id, alimento_id, gramos) values (:r_guiso, :a_leche, 400);
insert into public.ingrediente_receta (id, receta_id, alimento_id, gramos) values (:ing_papa, :r_guiso, :a_papa, 200);

select is((select (gramos_porcion, kcal_porcion) from public.receta where id = :r_guiso),
  (150.0, 125.0)::record, 'receta en 4 porciones: 150 g y 125 kcal por porción');
select is((select (proteinas_porcion_g, carbohidratos_porcion_g, grasas_porcion_g) from public.receta where id = :r_guiso),
  (4.0, 10.0, 3.0)::record, 'macros por porción');

update public.receta set porciones = 5 where id = :r_guiso;
select is((select (gramos_porcion, kcal_porcion) from public.receta where id = :r_guiso),
  (120.0, 100.0)::record, 'al cambiar a 5 porciones: 120 g y 100 kcal');

delete from public.ingrediente_receta where id = :ing_papa;
select is((select (gramos_porcion, kcal_porcion) from public.receta where id = :r_guiso),
  (80.0, 80.0)::record, 'al quitar un ingrediente se recalcula');
insert into public.ingrediente_receta (id, receta_id, alimento_id, gramos) values (:ing_papa, :r_guiso, :a_papa, 200);

select throws_ok(
  format($$ insert into public.ingrediente_receta (receta_id, alimento_id, gramos) values (%L, %L, 100) $$, :r_guiso, :a_ajeno),
  'P0001', 'ALIMENTO_NO_PERMITIDO', 'no usa el alimento personal de otro socio');
select throws_ok(
  format($$ insert into public.ingrediente_receta (receta_id, alimento_id, gramos) values (%L, %L, 100) $$, :r_guiso, :a_mio_sur),
  'P0001', 'ALIMENTO_NO_PERMITIDO', 'no usa su alimento personal de otra cadena');
select throws_ok(
  format($$ insert into public.ingrediente_receta (receta_id, alimento_id, gramos) values (%L, %L, 0) $$, :r_guiso, :a_arroz),
  '23514', null, 'un ingrediente tiene más de 0 g');
select throws_ok(
  format($$ insert into public.receta (usuario_id, gimnasio_id, nombre, porciones) values (%L, %L, 'Sin porciones', 0) $$, :'centro', :norte),
  '23514', null, 'una receta tiene de 1 a 100 porciones');

-- -----------------------------------------------------------------------------
-- Registro de comidas y snapshot (D3, D8)
-- -----------------------------------------------------------------------------
insert into public.registro_comida (id, usuario_id, gimnasio_id, fecha_local, momento)
values (:c_almuerzo, :'centro', :norte, current_date, 'almuerzo');

-- El teléfono manda 999 kcal: la base las ignora.
insert into public.item_registro_comida (id, registro_id, alimento_id, gramos, origen, nombre, kcal, proteinas_g)
values (:i_gramos, :c_almuerzo, :a_arroz, 150, 'manual', 'Cualquier cosa', 999, 999);
select is((select (gramos, kcal, proteinas_g, carbohidratos_g, grasas_g, nombre) from public.item_registro_comida where id = :i_gramos),
  (150.0, 300.0, 15.0, 30.0, 7.5, 'Arroz blanco cocido'::text)::record,
  'ítem por gramos: la base calcula el snapshot e ignora lo que manda el teléfono');

insert into public.item_registro_comida (id, registro_id, alimento_id, porcion_id, cantidad_porciones, origen)
values (:i_porcion, :c_almuerzo, :a_arroz, :p_unidad, 2, 'manual');
select is((select (gramos, kcal) from public.item_registro_comida where id = :i_porcion),
  (100.0, 200.0)::record, 'ítem por porción casera: 2 × 50 g');

insert into public.item_registro_comida (id, registro_id, receta_id, cantidad_porciones, origen)
values (:i_receta, :c_almuerzo, :r_guiso, 2, 'manual');
select is((select (gramos, kcal, nombre) from public.item_registro_comida where id = :i_receta),
  (240.0, 200.0, 'Guiso de prueba'::text)::record, 'ítem por receta: 2 porciones de 120 g y 100 kcal');

-- RN-NU-06: corregir el alimento o la receta no cambia lo guardado.
update public.alimento set kcal_100g = 400 where id = :a_arroz;
update public.receta set porciones = 1 where id = :r_guiso;
select is((select array_agg(kcal order by id) from public.item_registro_comida where id in (:i_gramos, :i_porcion, :i_receta)),
  array[300.0, 200.0, 200.0]::numeric[], 'corregir el alimento o la receta no cambia los ítems guardados');

-- Corregir el ítem es guardarlo de nuevo: toma los valores actuales.
update public.item_registro_comida set gramos = 100 where id = :i_gramos;
select is((select kcal from public.item_registro_comida where id = :i_gramos),
  400.0, 'al corregir los gramos del ítem se recalcula con los valores actuales');
-- Cambiar solo el origen no recalcula.
update public.alimento set kcal_100g = 200 where id = :a_arroz;
update public.item_registro_comida set origen = 'copia' where id = :i_gramos;
select is((select kcal from public.item_registro_comida where id = :i_gramos),
  400.0, 'un cambio que no toca alimento, porción, cantidad ni gramos no recalcula');

-- Carga rápida (sin alimento ni receta)
insert into public.item_registro_comida (id, registro_id, origen, nombre, kcal)
values (:i_rapida, :c_almuerzo, 'rapida', 'Alfajor', 250);
select is((select (kcal, proteinas_g, carbohidratos_g, grasas_g, gramos) from public.item_registro_comida where id = :i_rapida),
  (250.0, 0.0, 0.0, 0.0, null::numeric)::record, 'carga rápida con kcal y macros en 0');
select throws_ok(
  format($$ insert into public.item_registro_comida (registro_id, origen, nombre) values (%L, 'rapida', 'Sin kcal') $$, :c_almuerzo),
  'P0001', 'DATOS_INVALIDOS', 'la carga rápida necesita kcal');
select throws_ok(
  format($$ insert into public.item_registro_comida (registro_id, origen, kcal) values (%L, 'rapida', 100) $$, :c_almuerzo),
  'P0001', 'DATOS_INVALIDOS', 'la carga rápida necesita nombre');
select throws_ok(
  format($$ insert into public.item_registro_comida (registro_id, alimento_id, receta_id, gramos, cantidad_porciones, origen)
            values (%L, %L, %L, 100, 1, 'manual') $$, :c_almuerzo, :a_arroz, :r_guiso),
  '23514', null, 'alimento y receta son excluyentes');
select throws_ok(
  format($$ insert into public.item_registro_comida (registro_id, alimento_id, porcion_id, cantidad_porciones, origen)
            values (%L, %L, %L, 1, 'manual') $$, :c_almuerzo, :a_arroz, :p_taza),
  'P0001', 'PORCION_NO_PERMITIDA', 'la porción es del mismo alimento');
select throws_ok(
  format($$ insert into public.item_registro_comida (registro_id, alimento_id, origen) values (%L, %L, 'manual') $$, :c_almuerzo, :a_arroz),
  'P0001', 'DATOS_INVALIDOS', 'un ítem con alimento necesita gramos o porción');
select throws_ok(
  format($$ insert into public.item_registro_comida (registro_id, receta_id, origen) values (%L, %L, 'manual') $$, :c_almuerzo, :r_guiso),
  'P0001', 'DATOS_INVALIDOS', 'un ítem con receta necesita la cantidad de porciones');
select throws_ok(
  format($$ insert into public.item_registro_comida (registro_id, alimento_id, gramos, origen) values (%L, %L, 6000, 'manual') $$, :c_almuerzo, :a_arroz),
  '23514', null, 'un ítem tiene hasta 5 000 g');
select throws_ok(
  format($$ insert into public.item_registro_comida (registro_id, alimento_id, gramos, origen) values (%L, %L, 100, 'manual') $$, :c_almuerzo, :a_ajeno),
  'P0001', 'ALIMENTO_NO_PERMITIDO', 'un ítem no usa el alimento personal de otro');
select throws_ok(
  format($$ insert into public.item_registro_comida (registro_id, receta_id, cantidad_porciones, origen) values (%L, %L, 1, 'manual') $$, :c_almuerzo, :r_ajena),
  'P0001', 'RECETA_NO_PERMITIDA', 'un ítem no usa la receta de otro');
select lives_ok(
  format($$ insert into public.item_registro_comida (registro_id, alimento_id, gramos, origen) values (%L, %L, 30, 'manual') $$, :c_almuerzo, :a_mio),
  'un ítem usa el alimento personal propio de la misma cadena');

-- Un alimento dado de baja no se usa en ítems nuevos, pero los viejos quedan.
update public.alimento set borrado_en = now() where id = :a_mio;
select throws_ok(
  format($$ insert into public.item_registro_comida (registro_id, alimento_id, gramos, origen) values (%L, %L, 30, 'manual') $$, :c_almuerzo, :a_mio),
  'P0001', 'ALIMENTO_NO_PERMITIDO', 'no se usa un alimento dado de baja');
update public.alimento set borrado_en = null where id = :a_mio;

-- Fecha local y momento (D8)
select throws_ok(
  format($$ insert into public.registro_comida (usuario_id, gimnasio_id, fecha_local, momento) values (%L, %L, current_date + 7, 'cena') $$, :'centro', :norte),
  '23514', null, 'no se registra una comida para dentro de una semana');
select lives_ok(
  format($$ insert into public.registro_comida (usuario_id, gimnasio_id, fecha_local, momento) values (%L, %L, current_date - 30, 'cena') $$, :'centro', :norte),
  'se registra (o copia) una comida en un día pasado');
select lives_ok(
  format($$ insert into public.registro_comida (usuario_id, gimnasio_id, fecha_local, momento, momento_nombre, hora_local)
            values (%L, %L, current_date, 'colacion', 'Post-entreno', '19:30') $$, :'centro', :norte),
  'una colación con nombre propio y hora local');
select throws_ok(
  format($$ insert into public.registro_comida (usuario_id, gimnasio_id, fecha_local, momento, momento_nombre)
            values (%L, %L, current_date, 'colacion', '') $$, :'centro', :norte),
  '23514', null, 'el nombre propio del momento no está vacío');

-- -----------------------------------------------------------------------------
-- Comidas guardadas (D7)
-- -----------------------------------------------------------------------------
select lives_ok(
  format($$ insert into public.comida_guardada (usuario_id, gimnasio_id, nombre, items)
            values (%L, %L, 'Desayuno de siempre', %L::jsonb) $$, :'centro', :norte,
         jsonb_build_array(jsonb_build_object('alimentoId', :a_leche, 'gramos', 250),
                           jsonb_build_object('alimentoId', :a_arroz, 'porcionId', :p_unidad, 'cantidadPorciones', 2),
                           jsonb_build_object('recetaId', :r_guiso, 'cantidadPorciones', 1))),
  'comida guardada con alimento, porción y receta');
select throws_ok(
  format($$ insert into public.comida_guardada (usuario_id, gimnasio_id, nombre, items) values (%L, %L, 'Vacía', '[]') $$, :'centro', :norte),
  'P0001', 'DATOS_INVALIDOS', 'una comida guardada tiene al menos un ítem');
select throws_ok(
  format($$ insert into public.comida_guardada (usuario_id, gimnasio_id, nombre, items)
            values (%L, %L, 'Forma rara', '[{"cosa": 1}]') $$, :'centro', :norte),
  'P0001', 'DATOS_INVALIDOS', 'una comida guardada rechaza ítems con otra forma');
select throws_ok(
  format($$ insert into public.comida_guardada (usuario_id, gimnasio_id, nombre, items) values (%L, %L, 'Ajena', %L::jsonb) $$,
         :'centro', :norte, jsonb_build_array(jsonb_build_object('alimentoId', :a_ajeno, 'gramos', 100))),
  'P0001', 'ALIMENTO_NO_PERMITIDO', 'una comida guardada no usa el alimento personal de otro');
select throws_ok(
  format($$ insert into public.comida_guardada (usuario_id, gimnasio_id, nombre, items) values (%L, %L, 'Gramos de más', %L::jsonb) $$,
         :'centro', :norte, jsonb_build_array(jsonb_build_object('alimentoId', :a_leche, 'gramos', 9000))),
  'P0001', 'DATOS_INVALIDOS', 'una comida guardada respeta el rango de gramos');

-- -----------------------------------------------------------------------------
-- Agua y metas (D1)
-- -----------------------------------------------------------------------------
select throws_ok(
  format($$ insert into public.registro_agua (usuario_id, gimnasio_id, fecha_local, ml) values (%L, %L, current_date, 0) $$, :'centro', :norte),
  '23514', null, 'una toma de agua tiene al menos 1 ml');
select lives_ok(
  format($$ insert into public.registro_agua (usuario_id, gimnasio_id, fecha_local, ml) values (%L, %L, current_date, 500) $$, :'centro', :norte),
  'se registra una toma de agua');

select lives_ok(
  format($$ insert into public.meta_nutricional (usuario_id, gimnasio_id, vigente_desde, tipo_dia, kcal, proteinas_g,
                                                 carbohidratos_g, grasas_g, objetivo, origen)
            values (%L, %L, current_date, 'entreno', 2500, 150, 300, 70, 'mantener', 'calculada') $$, :'centro', :norte),
  'se guarda una meta válida');
select throws_ok(
  format($$ insert into public.meta_nutricional (usuario_id, gimnasio_id, vigente_desde, tipo_dia, kcal, proteinas_g,
                                                 carbohidratos_g, grasas_g, objetivo, origen)
            values (%L, %L, current_date, 'entreno', 2400, 150, 300, 70, 'mantener', 'manual') $$, :'centro', :norte),
  '23505', null, 'no hay dos metas del mismo tipo de día con la misma vigencia');
select throws_ok(
  format($$ insert into public.meta_nutricional (usuario_id, gimnasio_id, vigente_desde, tipo_dia, kcal, proteinas_g,
                                                 carbohidratos_g, grasas_g, objetivo, origen)
            values (%L, %L, current_date, 'descanso', 300, 150, 300, 70, 'mantener', 'manual') $$, :'centro', :norte),
  '23514', null, 'la meta tiene al menos 500 kcal');

select * from finish();
rollback;
