-- C-23: specs registro-nutricional (agregar a una comida, recientes) y alimentos-y-recetas
-- (búsqueda para el socio) — design D1 a D3. Las tres funciones son security invoker: decide la
-- RLS de C-20 (solo el titular, en su cadena, con el consentimiento vigente).
begin;
\ir _helpers.psql

select plan(24);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set arroz '''f7000000-0000-4000-8000-000000000001'''
\set banana '''f7000000-0000-4000-8000-000000000003'''
\set pan   '''f7000000-0000-4000-8000-000000000005'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.norte@ejemplo.test') as otro \gset

-- -----------------------------------------------------------------------------
-- Datos de prueba (como postgres)
-- -----------------------------------------------------------------------------
delete from public.consentimiento where tipo = 'registro_nutricional';
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'centro', :norte, 'registro_nutricional', 'v-test'), (:'otro', :norte, 'registro_nutricional', 'v-test');

insert into public.alimento (ambito, nombre, sinonimos, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente, fuente_ref)
values ('global', 'Palta de prueba', array['aguacate de prueba'], 160, 2, 8.5, 14.7, 'usda', 'prueba-1'),
       ('global', 'Ñoquis de prueba', '{}', 135, 3.9, 26.5, 1.5, 'plataforma', 'plato:prueba-2');
insert into public.alimento (ambito, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente, fuente_ref, borrado_en)
values ('global', 'Borrado de prueba', 100, 1, 1, 1, 'usda', 'prueba-3', now());
insert into public.alimento (ambito, usuario_id, gimnasio_id, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente)
values ('personal', :'otro', :norte, 'Secreto de Norte', 200, 1, 1, 1, 'usuario'),
       ('personal', :'centro', :norte, 'Mi tarta casera', 250, 8, 20, 15, 'usuario');

select id as p_pan from public.porcion_alimento where alimento_id = :pan and nombre = 'unidad' \gset
select id as p_banana from public.porcion_alimento where alimento_id = :banana and nombre = 'unidad' \gset
select id as a_ajeno from public.alimento where nombre = 'Secreto de Norte' \gset

-- -----------------------------------------------------------------------------
-- Agregar a una comida del día (D1)
-- -----------------------------------------------------------------------------
select has_function('public', 'agregar_a_comida', array['uuid', 'date', 'momento_comida', 'jsonb'], 'existe agregar_a_comida');

select tests.como('socio.centro@ejemplo.test');
select is((public.agregar_a_comida(:norte, current_date, 'almuerzo', jsonb_build_object('alimentoId', :arroz, 'gramos', 150))).kcal,
  195.0, 'Primera comida del momento: por gramos, 150 g de arroz son 195 kcal');
select is((public.agregar_a_comida(:norte, current_date, 'almuerzo',
            jsonb_build_object('alimentoId', :pan, 'porcionId', :'p_pan', 'cantidadPorciones', 2))).gramos,
  120.0, 'por porción casera: 2 unidades de 60 g');
select is((select count(*)::int from public.registro_comida where fecha_local = current_date and momento = 'almuerzo' and borrado_en is null),
  1, 'Comida existente: el segundo ítem queda en la misma comida');
select is((select (i.origen, i.nombre, i.kcal, i.proteinas_g, i.grasas_g)
             from public.agregar_a_comida(:norte, current_date, 'merienda', '{"nombre": "Alfajor del kiosco", "kcal": 250}') i),
  ('rapida'::public.origen_item_comida, 'Alfajor del kiosco'::text, 250.0, 0.0, 0.0)::record,
  'carga rápida: nombre y kcal, macros en 0');
select is((public.agregar_a_comida(:norte, current_date, 'cena',
            jsonb_build_object('alimentoId', :arroz, 'gramos', 100, 'kcal', 999))).kcal,
  130.0, 'el snapshot lo calcula la base aunque el teléfono mande otras kcal');
select throws_ok(format('select public.agregar_a_comida(%L, current_date, %L, %L)', :norte, 'cena', '{"kcal": 100}'),
  'P0001', 'DATOS_INVALIDOS', 'un ítem sin alimento ni nombre se rechaza');
select throws_ok(format('select public.agregar_a_comida(%L, current_date, %L, %L)', :norte, 'cena',
                        jsonb_build_object('alimentoId', :'a_ajeno', 'gramos', 50)),
  'P0001', 'ALIMENTO_NO_PERMITIDO', 'el alimento personal de otro socio no se puede usar');
select throws_ok(format('select public.agregar_a_comida(%L, current_date, %L, %L)', :sur, 'cena', '{"nombre": "X", "kcal": 10}'),
  '42501', null, 'en otra cadena se rechaza');

-- La comida borrada no se reusa: se crea otra.
reset role;
update public.registro_comida set borrado_en = now() where fecha_local = current_date and momento = 'cena';
select tests.como('socio.centro@ejemplo.test');
select lives_ok(format('select public.agregar_a_comida(%L, current_date, %L, %L)', :norte, 'cena', '{"nombre": "Sopa", "kcal": 80}'),
  'agregar a un momento cuya comida se borró');
select is((select count(*)::int from public.registro_comida where fecha_local = current_date and momento = 'cena' and borrado_en is null),
  1, 'queda una sola cena vigente');

select tests.como('socio.dos.cadenas@ejemplo.test');
select throws_ok(format('select public.agregar_a_comida(%L, current_date, %L, %L)', :norte, 'cena', '{"nombre": "X", "kcal": 10}'),
  '42501', null, 'Sin consentimiento: la base lo rechaza');

-- -----------------------------------------------------------------------------
-- Búsqueda (D2)
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select is((select array_agg(nombre) from public.buscar_alimentos(:norte, 'aguacate')), array['Palta de prueba'],
  'por sinónimo');
select is((select array_agg(nombre) from public.buscar_alimentos(:norte, 'NOQUIS')), array['Ñoquis de prueba'],
  'Sin acentos ni mayúsculas');
select is((select nombre from public.buscar_alimentos(:norte, 'arroz') limit 1), 'Arroz blanco cocido',
  'primero los que empiezan con el texto');
select ok((select porciones from public.buscar_alimentos(:norte, 'arroz') limit 1) @> '[{"nombre": "taza", "gramos": 160}]',
  'trae las porciones caseras');
select is_empty($$ select 1 from public.buscar_alimentos('b0000000-0000-4000-8000-000000000001', 'borrado de prueba')
                    where nombre = 'Borrado de prueba' $$,
  'Alimento dado de baja: no aparece (los parecidos "de prueba" sí)');
select is_empty($$ select 1 from public.buscar_alimentos('b0000000-0000-4000-8000-000000000001', 'secreto de norte') $$,
  'Personal ajeno: no aparece');
select is((select array_agg(nombre) from public.buscar_alimentos(:norte, 'tarta casera')), array['Mi tarta casera'],
  'el personal propio sí aparece');
select is_empty($$ select 1 from public.buscar_alimentos('b0000000-0000-4000-8000-000000000001', 'a') $$,
  'con menos de 2 letras no busca');

-- -----------------------------------------------------------------------------
-- Recientes (D3)
-- -----------------------------------------------------------------------------
select public.agregar_a_comida(:norte, current_date - 2, 'desayuno',
  jsonb_build_object('alimentoId', :banana, 'porcionId', :'p_banana', 'cantidadPorciones', 1));
select public.agregar_a_comida(:norte, current_date - 1, 'desayuno',
  jsonb_build_object('alimentoId', :banana, 'porcionId', :'p_banana', 'cantidadPorciones', 2));
select is((select count(*)::int from public.alimentos_recientes(:norte) where nombre = 'Banana'), 1,
  'cada alimento aparece una sola vez');
select is((select (porcion_nombre, cantidad_porciones) from public.alimentos_recientes(:norte) where nombre = 'Banana'),
  ('unidad'::text, 2.00::numeric(6, 2))::record, 'Último uso: con la cantidad de la última vez');
-- En un test todo se crea con el mismo now(): el arroz pasa a ser lo último cargado.
reset role;
update public.item_registro_comida set creado_en = creado_en + interval '1 minute' where alimento_id = :arroz;
select tests.como('socio.centro@ejemplo.test');
select is((select nombre from public.alimentos_recientes(:norte) order by orden limit 1), 'Arroz blanco cocido',
  'primero lo usado más recientemente');

-- Los ítems de comidas borradas no cuentan; tampoco los de otros socios.
select public.agregar_a_comida(:norte, current_date - 3, 'cena', jsonb_build_object('alimentoId', :pan, 'gramos', 30));
reset role;
update public.registro_comida set borrado_en = now() where fecha_local = current_date - 3;
insert into public.registro_comida (id, usuario_id, gimnasio_id, fecha_local, momento)
values ('c3800000-0000-4000-8000-000000000001', :'otro', :norte, current_date, 'cena');
insert into public.item_registro_comida (registro_id, alimento_id, gramos, origen)
select 'c3800000-0000-4000-8000-000000000001', id, 100, 'manual' from public.alimento where nombre = 'Palta de prueba';
select tests.como('socio.centro@ejemplo.test');
select is((select array_agg(nombre order by nombre) from public.alimentos_recientes(:norte)),
  array['Arroz blanco cocido', 'Banana', 'Pan francés'],
  'sin repetir, sin comidas borradas y sin ítems de otros socios');

select * from finish();
rollback;
