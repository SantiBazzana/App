-- C-21: specs importacion-de-alimentos y alimentos-y-recetas (sinónimos) — design D4 y D5.
-- La carga en lote la hace solo la service role, es idempotente por (fuente, fuente_ref), no toca
-- lo que decidió el superadmin y nunca borra porciones.
begin;
\ir _helpers.psql

select plan(30);

-- Un alimento a importar, con valores por 100 g y porciones.
create function tests.imp(p_fuente text, p_ref text, p_nombre text, p_prot numeric, p_porciones jsonb,
                          p_sinonimos jsonb default '[]') returns jsonb
language sql as $$
  select jsonb_build_object(
    'fuente', p_fuente, 'fuenteRef', p_ref, 'nombre', p_nombre, 'categoria', 'cereales_y_derivados',
    'sinonimos', p_sinonimos, 'kcal', 130, 'proteinas', p_prot, 'carbohidratos', 28, 'grasas', 0.3,
    'fibra', 0.4, 'azucares', null, 'sodioMg', 1, 'porciones', p_porciones);
$$;

create function tests.como_servicio() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  perform set_config('role', 'service_role', true);
end;
$$;
grant usage on schema tests to service_role;
grant execute on all functions in schema tests to anon, authenticated, service_role;

\set lote '''[{"fuente":"usda","fuenteRef":"9001","nombre":"Arroz importado","categoria":"cereales_y_derivados","sinonimos":["arroz cocido"],"kcal":130,"proteinas":2.7,"carbohidratos":28,"grasas":0.3,"fibra":0.4,"azucares":null,"sodioMg":1,"porciones":[{"nombre":"taza","gramos":160},{"nombre":"plato","gramos":250}]},{"fuente":"plataforma","fuenteRef":"plato:milanesa-prueba","nombre":"Milanesa de prueba","categoria":"comidas_preparadas","sinonimos":[],"kcal":260,"proteinas":20,"carbohidratos":14,"grasas":14,"fibra":null,"azucares":null,"sodioMg":null,"porciones":[{"nombre":"unidad","gramos":180}]}]'''

-- -----------------------------------------------------------------------------
-- Sinónimos (D5)
-- -----------------------------------------------------------------------------
select has_column('public', 'alimento', 'sinonimos', 'alimento tiene sinónimos');
select is((select sinonimos from public.alimento where id = 'f7000000-0000-4000-8000-000000000003'), '{}'::text[],
  'sin sinónimos, la lista queda vacía');
select lives_ok($$ update public.alimento set sinonimos = array['plátano']
                    where id = 'f7000000-0000-4000-8000-000000000003' $$, 'un alimento acepta un sinónimo');
select throws_ok($$ update public.alimento set sinonimos = array_fill('x'::text, array[11])
                     where id = 'f7000000-0000-4000-8000-000000000003' $$,
  '23514', null, 'más de 10 sinónimos se rechazan');
select throws_ok($$ update public.alimento set sinonimos = array['  ']
                     where id = 'f7000000-0000-4000-8000-000000000003' $$,
  '23514', null, 'un sinónimo vacío se rechaza');
select throws_ok($$ update public.alimento set sinonimos = array[repeat('a', 61)]
                     where id = 'f7000000-0000-4000-8000-000000000003' $$,
  '23514', null, 'un sinónimo de más de 60 caracteres se rechaza');

-- -----------------------------------------------------------------------------
-- Solo la service role carga en lote (D4)
-- -----------------------------------------------------------------------------
select has_function('public', 'importar_alimentos', array['jsonb'], 'existe importar_alimentos(jsonb)');
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format('select public.importar_alimentos(%L::jsonb)', :lote), '42501', null, 'un socio no puede cargar');
select tests.como('superadmin@ejemplo.test');
select throws_ok(format('select public.importar_alimentos(%L::jsonb)', :lote), '42501', null, 'el superadmin tampoco');
select tests.anonimo();
select throws_ok(format('select public.importar_alimentos(%L::jsonb)', :lote), '42501', null, 'un anónimo tampoco');

-- -----------------------------------------------------------------------------
-- Primera carga
-- -----------------------------------------------------------------------------
select tests.como_servicio();
select is(public.importar_alimentos(:lote::jsonb) - 'porcionesAusentes',
  '{"insertados": 2, "actualizados": 0, "sinCambios": 0, "porcionesNuevas": 3, "porcionesActualizadas": 0, "omitidos": []}'::jsonb,
  'primera carga: 2 alimentos y 3 porciones nuevos');
reset role;
select is((select (ambito, fuente, verificado, nombre, sinonimos, proteinas_100g) from public.alimento
            where fuente = 'usda' and fuente_ref = '9001'),
  ('global'::public.ambito_alimento, 'usda'::public.fuente_alimento, true, 'Arroz importado'::text,
   array['arroz cocido'], 2.70::numeric(5, 2))::record,
  'el alimento de USDA queda global, verificado, con su referencia y sus sinónimos');
select is((select array_agg(p.nombre || ':' || p.gramos order by p.nombre) from public.porcion_alimento p
             join public.alimento a on a.id = p.alimento_id where a.fuente_ref = '9001'),
  array['plato:250.0', 'taza:160.0'], 'con sus porciones caseras');
select is((select fuente::text from public.alimento where fuente_ref = 'plato:milanesa-prueba'), 'plataforma',
  'el plato típico queda con fuente plataforma');

-- -----------------------------------------------------------------------------
-- Segunda carga igual: idempotente
-- -----------------------------------------------------------------------------
select count(*) as alimentos_antes from public.alimento \gset
select count(*) as porciones_antes from public.porcion_alimento \gset
select tests.como_servicio();
select is(public.importar_alimentos(:lote::jsonb) - 'porcionesAusentes',
  '{"insertados": 0, "actualizados": 0, "sinCambios": 2, "porcionesNuevas": 0, "porcionesActualizadas": 0, "omitidos": []}'::jsonb,
  'segunda carga sin cambios: no inserta nada');
reset role;
select is((select count(*) from public.alimento), :alimentos_antes::bigint, 'misma cantidad de alimentos');
select is((select count(*) from public.porcion_alimento), :porciones_antes::bigint, 'misma cantidad de porciones');

-- -----------------------------------------------------------------------------
-- Valor corregido, con un ítem ya registrado (snapshot de C-20)
-- -----------------------------------------------------------------------------
select id as a_imp from public.alimento where fuente_ref = '9001' \gset
insert into public.registro_comida (id, usuario_id, gimnasio_id, fecha_local, momento)
values ('c3000000-0000-4000-8000-000000000001', tests.id('socio.centro@ejemplo.test'),
        'b0000000-0000-4000-8000-000000000001', current_date, 'almuerzo');
insert into public.item_registro_comida (id, registro_id, alimento_id, gramos, origen)
values ('c3000000-0000-4000-8000-000000000002', 'c3000000-0000-4000-8000-000000000001', :'a_imp', 100, 'manual');

select tests.como_servicio();
select is(public.importar_alimentos(jsonb_build_array(
            tests.imp('usda', '9001', 'Arroz importado', 3.1,
                      '[{"nombre":"taza","gramos":160},{"nombre":"plato","gramos":250}]', '["arroz cocido"]'))) - 'porcionesAusentes',
  '{"insertados": 0, "actualizados": 1, "sinCambios": 0, "porcionesNuevas": 0, "porcionesActualizadas": 0, "omitidos": []}'::jsonb,
  'valor corregido: actualiza el alimento');
reset role;
select is((select proteinas_100g from public.alimento where id = :'a_imp'), 3.10::numeric(5, 2), 'queda el valor nuevo');
select is((select proteinas_g from public.item_registro_comida where id = 'c3000000-0000-4000-8000-000000000002'),
  2.7::numeric, 'el ítem ya registrado conserva su valor');

-- -----------------------------------------------------------------------------
-- Lo que decidió el superadmin no se toca
-- -----------------------------------------------------------------------------
update public.alimento set verificado = false, borrado_en = now() where id = :'a_imp';
select tests.como_servicio();
select lives_ok(format('select public.importar_alimentos(%L::jsonb)', :lote), 'se vuelve a importar');
reset role;
select is((select (verificado, borrado_en is not null) from public.alimento where id = :'a_imp'), (false, true),
  'sigue sin verificar y dado de baja');

-- -----------------------------------------------------------------------------
-- Porciones: se agregan y se actualizan, nunca se borran
-- -----------------------------------------------------------------------------
select tests.como_servicio();
select is(public.importar_alimentos(jsonb_build_array(
            tests.imp('usda', '9001', 'Arroz importado', 2.7,
                      '[{"nombre":"Taza","gramos":170},{"nombre":"cucharada","gramos":15}]', '["arroz cocido"]'))),
  '{"insertados": 0, "actualizados": 0, "sinCambios": 1, "porcionesNuevas": 1, "porcionesActualizadas": 1, "omitidos": [],
    "porcionesAusentes": [{"fuenteRef": "9001", "porcion": "plato"}]}'::jsonb,
  'agrega cucharada, actualiza taza e informa plato como ausente');
reset role;
select is((select array_agg(nombre || ':' || gramos order by nombre) from public.porcion_alimento where alimento_id = :'a_imp'),
  array['cucharada:15.0', 'plato:250.0', 'taza:170.0'], 'el plato sigue existiendo');

-- -----------------------------------------------------------------------------
-- Rechazos: todo el lote o nada
-- -----------------------------------------------------------------------------
select count(*) as antes from public.alimento \gset
select tests.como_servicio();
select throws_ok(format('select public.importar_alimentos(%L::jsonb)',
                        jsonb_build_array(tests.imp('usda', '9100', 'Nuevo', 1, '[]'),
                                          tests.imp('usuario', '9101', 'Personal', 1, '[]'))),
  'P0001', 'FUENTE_NO_PERMITIDA', 'la fuente "usuario" no se carga en lote');
select throws_ok(format('select public.importar_alimentos(%L::jsonb)',
                        jsonb_build_array(tests.imp('argenfoods', '9102', 'Sin tabla', 1, '[]'))),
  'P0001', 'FUENTE_NO_PERMITIDA', 'ARGENFOODS no se carga en C-21');
select throws_ok(format('select public.importar_alimentos(%L::jsonb)',
                        jsonb_build_array(tests.imp('usda', '9103', 'Nuevo', 1, '[]') - 'fuenteRef')),
  'P0001', 'FALTA_REFERENCIA', 'sin referencia en la fuente se rechaza');
select throws_ok(format('select public.importar_alimentos(%L::jsonb)',
                        jsonb_build_array(tests.imp('usda', '9104', 'Imposible', 120, '[]'))),
  '23514', null, 'valores fuera de rango se rechazan');
select throws_ok(format('select public.importar_alimentos(%L::jsonb)',
                        (select jsonb_agg(tests.imp('usda', (9200 + g)::text, 'Lote ' || g, 1, '[]'))
                           from generate_series(1, 501) g)),
  'P0001', 'LOTE_DEMASIADO_GRANDE', 'más de 500 alimentos por llamada se rechaza');
reset role;
select is((select count(*) from public.alimento), :antes::bigint, 'un lote rechazado no deja nada cargado');

select * from finish();
rollback;
