-- C-53: specs favoritos-y-comidas-guardadas, diario-de-comidas (copiar y comidas sin ítems) e
-- historial-nutricional — design D1 a D5. Todo es security invoker: decide la RLS de C-20
-- (solo el titular, en su cadena, con el consentimiento vigente).
begin;
\ir _helpers.psql

select plan(50);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set arroz '''f7000000-0000-4000-8000-000000000001'''
\set pan   '''f7000000-0000-4000-8000-000000000005'''
\set d1 '''2025-03-03'''
\set d2 '''2025-03-04'''
\set d3 '''2025-03-05'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.norte@ejemplo.test') as otro \gset

-- -----------------------------------------------------------------------------
-- Datos de prueba (como postgres)
-- -----------------------------------------------------------------------------
delete from public.consentimiento where tipo = 'registro_nutricional';
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'centro', :norte, 'registro_nutricional', 'v-test'), (:'otro', :norte, 'registro_nutricional', 'v-test');

insert into public.alimento (ambito, usuario_id, gimnasio_id, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente)
values ('personal', :'centro', :norte, 'Granola de prueba', 400, 10, 60, 12, 'usuario'),
       ('personal', :'otro', :norte, 'Secreto de Norte', 200, 1, 1, 1, 'usuario');
select id as a_granola from public.alimento where nombre = 'Granola de prueba' \gset
select id as a_ajeno from public.alimento where nombre = 'Secreto de Norte' \gset
select id as p_pan from public.porcion_alimento where alimento_id = :pan and nombre = 'unidad' \gset
insert into public.receta (usuario_id, gimnasio_id, nombre, porciones)
values (:'centro', :norte, 'Budín de prueba', 1);
select id as r_budin from public.receta where nombre = 'Budín de prueba' \gset
-- 62,5 g de granola (400 kcal cada 100 g): 250 kcal por porción.
insert into public.ingrediente_receta (receta_id, alimento_id, gramos) values (:'r_budin', :'a_granola', 62.5);

-- -----------------------------------------------------------------------------
-- Favoritos (D1)
-- -----------------------------------------------------------------------------
select has_table('public', 'favorito_nutricion', 'existe favorito_nutricion');
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.favorito_nutricion'::regclass),
  'favorito_nutricion tiene RLS forzada');

select tests.como('socio.centro@ejemplo.test');
select lives_ok(format('insert into public.favorito_nutricion (gimnasio_id, alimento_id) values (%L, %L)', :norte, :arroz),
  'Marcar un favorito: un alimento global');
select lives_ok(format('insert into public.favorito_nutricion (gimnasio_id, alimento_id) values (%L, %L)', :norte, :'a_granola'),
  'un alimento propio');
select lives_ok(format('insert into public.favorito_nutricion (gimnasio_id, receta_id) values (%L, %L)', :norte, :'r_budin'),
  'y una receta propia');
select throws_ok(format('insert into public.favorito_nutricion (gimnasio_id, alimento_id) values (%L, %L)', :norte, :arroz),
  '23505', null, 'el mismo favorito dos veces se rechaza');
select throws_ok(format('insert into public.favorito_nutricion (gimnasio_id, alimento_id) values (%L, %L)', :norte, :'a_ajeno'),
  'P0001', 'ALIMENTO_NO_PERMITIDO', 'el alimento de otro socio no se puede marcar');
select throws_ok(format('insert into public.favorito_nutricion (gimnasio_id) values (%L)', :norte),
  '23514', null, 'un favorito sin alimento ni receta se rechaza');
select throws_ok(format('insert into public.favorito_nutricion (gimnasio_id, alimento_id, receta_id) values (%L, %L, %L)',
                        :norte, :arroz, :'r_budin'),
  '23514', null, 'y con los dos también');

select is((select array_agg((tipo, nombre)::text order by nombre) from public.favoritos_nutricion(:norte)),
  array['(alimento,"Arroz blanco cocido")', '(receta,"Budín de prueba")', '(alimento,"Granola de prueba")'],
  'favoritos_nutricion devuelve los tres, por nombre');
select is((select (kcal_100g, jsonb_array_length(porciones) > 0) from public.favoritos_nutricion(:norte) where id = :arroz),
  (130.0::numeric, true), 'con sus valores por 100 g y sus porciones');
select is((select kcal_porcion from public.favoritos_nutricion(:norte) where id = :'r_budin'), 250.0::numeric,
  'y la receta con sus valores por porción');

select tests.como('socio.norte@ejemplo.test');
select is_empty($$ select 1 from public.favorito_nutricion $$, 'Otra persona: no ve los favoritos ajenos');
select is_empty($$ select 1 from public.favoritos_nutricion('b0000000-0000-4000-8000-000000000001') $$,
  'ni por la RPC');
delete from public.favorito_nutricion;
select tests.como('socio.dos.cadenas@ejemplo.test');
select throws_ok(format('insert into public.favorito_nutricion (gimnasio_id, alimento_id) values (%L, %L)', :norte, :arroz),
  '42501', null, 'sin consentimiento: no puede marcar');
select tests.como('entrenador.centro@ejemplo.test');
select is_empty($$ select 1 from public.favorito_nutricion $$, 'el entrenador no ve favoritos');
select tests.anonimo();
select throws_ok('select 1 from public.favorito_nutricion', '42501', null, 'sin sesión: sin acceso');
reset role;
select is((select count(*)::int from public.favorito_nutricion where usuario_id = :'centro'), 3,
  'el borrado de otra persona no tocó los favoritos');

select tests.como('socio.centro@ejemplo.test');
update public.alimento set borrado_en = now() where id = :'a_granola';
select is((select count(*)::int from public.favoritos_nutricion(:norte) where id = :'a_granola'), 0,
  'Favorito dado de baja: no aparece');
update public.alimento set borrado_en = null where id = :'a_granola';
select lives_ok(format('delete from public.favorito_nutricion where alimento_id = %L', :arroz), 'Desmarcar');
select is((select count(*)::int from public.favoritos_nutricion(:norte) where id = :arroz), 0, 'ya no aparece');

-- -----------------------------------------------------------------------------
-- Guardar una comida y cargarla (D2)
-- -----------------------------------------------------------------------------
select public.agregar_a_comida(:norte, :d1, 'desayuno', jsonb_build_object('alimentoId', :pan, 'porcionId', :'p_pan', 'cantidadPorciones', 2));
select public.agregar_a_comida(:norte, :d1, 'desayuno', jsonb_build_object('alimentoId', :'a_granola', 'gramos', 50));
select public.agregar_a_comida(:norte, :d1, 'desayuno', jsonb_build_object('recetaId', :'r_budin', 'cantidadPorciones', 1));
select public.agregar_a_comida(:norte, :d1, 'desayuno', jsonb_build_object('nombre', 'Café con leche', 'kcal', 80, 'proteinas', 4));

select (public.guardar_comida(:norte, :d1, 'desayuno', ' Desayuno de siempre ')).id as cg \gset
select is((select (nombre, jsonb_array_length(items)) from public.comida_guardada where id = :'cg'),
  ('Desayuno de siempre'::text, 4), 'Guardar el desayuno: con su nombre y los 4 ítems');
-- Dentro de una transacción todos los ítems tienen el mismo creado_en: se comparan ordenados.
select is((select jsonb_agg(x order by x::text) from public.comida_guardada c, jsonb_array_elements(c.items) x where c.id = :'cg'),
  (select jsonb_agg(x order by x::text) from jsonb_array_elements(jsonb_build_array(jsonb_build_object('alimentoId', :pan, 'porcionId', :'p_pan', 'cantidadPorciones', 2),
                    jsonb_build_object('alimentoId', :'a_granola', 'gramos', 50),
                    jsonb_build_object('recetaId', :'r_budin', 'cantidadPorciones', 1),
                    jsonb_build_object('nombre', 'Café con leche', 'kcal', 80, 'proteinas', 4, 'carbohidratos', 0, 'grasas', 0))) x),
  'cada ítem en su forma: porción, gramos, receta y carga rápida');
select throws_ok(format('select public.guardar_comida(%L, %L, %L, %L)', :norte, :d1, 'cena', 'Vacía'),
  'P0001', 'DATOS_INVALIDOS', 'un momento sin ítems no se puede guardar');
select throws_ok(format('insert into public.comida_guardada (gimnasio_id, nombre, items) values (%L, %L, %L)', :norte, 'Mala',
                        '[{"nombre": "X", "kcal": -1, "proteinas": 0, "carbohidratos": 0, "grasas": 0}]'),
  'P0001', 'DATOS_INVALIDOS', 'una carga rápida con kcal negativas se rechaza');

select is((select (nombre, items, kcal > 0) from public.comidas_guardadas(:norte) where id = :'cg'),
  ('Desayuno de siempre'::text, 4, true), 'comidas_guardadas: nombre, ítems y kcal');

select is(public.cargar_comida_guardada(:norte, :'cg', :d2, 'desayuno'),
  '{"agregados": 4, "omitidos": []}'::jsonb, 'Cargar en el desayuno de otro día: se agregan los 4');
select is((select array_agg((i.origen, i.kcal)::text order by i.kcal)
             from public.item_registro_comida i join public.registro_comida r on r.id = i.registro_id
            where r.fecha_local = :d2 and r.momento = 'desayuno' and r.borrado_en is null),
          (select array_agg(('copia', i.kcal)::text order by i.kcal)
             from public.item_registro_comida i join public.registro_comida r on r.id = i.registro_id
            where r.fecha_local = :d1 and r.momento = 'desayuno' and r.borrado_en is null),
  'con origen copia y las mismas kcal');

update public.alimento set borrado_en = now() where id = :'a_granola';
select is(public.cargar_comida_guardada(:norte, :'cg', :d3, 'merienda'),
  '{"agregados": 3, "omitidos": ["Granola de prueba"]}'::jsonb,
  'Un alimento ya no está: se carga el resto y se informa cuál no');

delete from public.comida_guardada where id = :'cg';
select is((select count(*)::int from public.item_registro_comida i join public.registro_comida r on r.id = i.registro_id
            where r.fecha_local = :d2 and r.momento = 'desayuno'), 4, 'Borrar la comida guardada no cambia el diario');

-- -----------------------------------------------------------------------------
-- Copiar una comida y un día (D3)
-- -----------------------------------------------------------------------------
select public.agregar_a_comida(:norte, :d1, 'cena', jsonb_build_object('alimentoId', :arroz, 'gramos', 200));
select public.agregar_a_comida(:norte, :d1, 'cena', jsonb_build_object('nombre', 'Ensalada mixta', 'kcal', 120));
reset role;
update public.alimento set kcal_100g = 140 where id = :arroz;
select tests.como('socio.centro@ejemplo.test');

select is(public.copiar_comida(:norte, :d1, 'cena', :d3, 'almuerzo'), '{"agregados": 2, "omitidos": []}'::jsonb,
  'Copiar la cena al almuerzo de otro día');
select is((select array_agg((i.nombre, i.kcal, i.origen)::text order by i.kcal)
             from public.item_registro_comida i join public.registro_comida r on r.id = i.registro_id
            where r.fecha_local = :d3 and r.momento = 'almuerzo' and r.borrado_en is null),
  array['("Ensalada mixta",120.0,copia)', '("Arroz blanco cocido",280.0,copia)'],
  'Snapshot nuevo: el arroz con su valor actual (280) y la carga rápida tal cual');
select is((select i.kcal from public.item_registro_comida i join public.registro_comida r on r.id = i.registro_id
            where r.fecha_local = :d1 and r.momento = 'cena' and i.alimento_id = :arroz), 260.0::numeric(7, 1),
  'la cena original sigue con 260');
select is(public.copiar_comida(:norte, :d1, 'desayuno', :d3, 'desayuno'), '{"agregados": 3, "omitidos": ["Granola de prueba"]}'::jsonb,
  'Copiar con un alimento dado de baja: se copia el resto');
select throws_ok(format('select public.copiar_comida(%L, %L, %L, %L, %L)', :norte, :d1, 'merienda', :d3, 'merienda'),
  'P0001', 'DATOS_INVALIDOS', 'copiar un momento vacío se rechaza');

select is(public.copiar_dia(:norte, :d1, :d2), '{"agregados": 5, "omitidos": ["Granola de prueba"]}'::jsonb,
  'Copiar el día: los ítems de cada momento');
select is((select array_agg(distinct r.momento::text order by r.momento::text)
             from public.registro_comida r join public.item_registro_comida i on i.registro_id = r.id
            where r.fecha_local = :d2 and r.borrado_en is null and i.origen = 'copia'),
  array['cena', 'desayuno'], 'cada uno en su mismo momento');
select throws_ok(format('select public.copiar_dia(%L, %L, %L)', :norte, '2025-01-01', :d2),
  'P0001', 'DATOS_INVALIDOS', 'copiar un día sin ítems se rechaza');

select tests.como('socio.norte@ejemplo.test');
select throws_ok(format('select public.copiar_dia(%L, %L, %L)', :norte, :d1, :d2),
  'P0001', 'DATOS_INVALIDOS', 'Otra persona no copia los ítems ajenos');
select throws_ok(format('select public.cargar_comida_guardada(%L, %L, %L, %L)', :norte, gen_random_uuid(), :d2, 'cena'),
  'P0001', 'DATOS_INVALIDOS', 'ni carga una comida guardada que no es suya');
select tests.como('socio.dos.cadenas@ejemplo.test');
select throws_ok(format('select public.guardar_comida(%L, %L, %L, %L)', :norte, :d1, 'cena', 'X'),
  'P0001', 'DATOS_INVALIDOS', 'sin consentimiento no ve los ítems que guardaría');
select tests.anonimo();
select throws_ok(format('select public.copiar_dia(%L, %L, %L)', :norte, :d1, :d2), '42501', null, 'sin sesión: sin acceso');

-- -----------------------------------------------------------------------------
-- Comidas sin ítems (D4)
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select (public.agregar_a_comida(:norte, :d1, 'merienda', jsonb_build_object('alimentoId', :arroz, 'gramos', 100))).id as i_merienda \gset
select registro_id as r_merienda from public.item_registro_comida where id = :'i_merienda' \gset
delete from public.item_registro_comida where id = :'i_merienda';
select isnt((select borrado_en from public.registro_comida where id = :'r_merienda'), null,
  'Borrar el último ítem: la comida queda borrada');
select isnt((public.agregar_a_comida(:norte, :d1, 'merienda', jsonb_build_object('alimentoId', :arroz, 'gramos', 100))).registro_id,
  :'r_merienda'::uuid, 'agregar después crea una comida nueva');
reset role;
select is_empty($$ select 1 from public.registro_comida r where r.borrado_en is null
                     and not exists (select 1 from public.item_registro_comida i where i.registro_id = r.id) $$,
  'no queda ninguna comida sin ítems sin borrar');

-- -----------------------------------------------------------------------------
-- Historial (D5)
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select is((select (kcal, proteinas_g) from public.dias_nutricion(:norte, :d1, :d3) where fecha_local = :d1),
  (select (sum(i.kcal), sum(i.proteinas_g)) from public.item_registro_comida i join public.registro_comida r on r.id = i.registro_id
    where r.fecha_local = :d1 and r.usuario_id = :'centro' and r.borrado_en is null),
  'dias_nutricion: los totales del día');
select is((select array_agg(fecha_local order by fecha_local) from public.dias_nutricion(:norte, :d1, :d3)),
  array[:d1, :d2, :d3]::date[], 'solo los días con ítems del rango');
select is((select count(*)::int from public.dias_nutricion(:norte, '2025-01-01', '2025-01-31')), 0, 'un mes sin registros');
select throws_ok(format('select * from public.dias_nutricion(%L, %L, %L)', :norte, '2025-01-01', '2025-06-01'),
  'P0001', 'DATOS_INVALIDOS', 'un rango de más de 62 días se rechaza');
select tests.como('socio.norte@ejemplo.test');
select is((select count(*)::int from public.dias_nutricion(:norte, :d1, :d3)), 0, 'otra persona no ve esos días');

select * from finish();
rollback;
