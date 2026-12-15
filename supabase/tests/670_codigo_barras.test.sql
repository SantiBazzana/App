-- C-45: spec codigo-de-barras, alimentos-y-recetas (código del alimento propio), catalogo-global y
-- plataforma-superadmin (métricas y códigos cargados por socios) — design D2 a D8.
-- buscar_por_codigo_barras es security definer (suma la métrica sin que el teléfono pueda mentir) y
-- aplica las mismas condiciones que la RLS de nutrición. Las funciones del servidor solo las llama
-- la service role: la Edge Function buscar-codigo-barras.
begin;
\ir _helpers.psql

select plan(78);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur '''b0000000-0000-4000-8000-000000000002'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.norte@ejemplo.test') as otro \gset
select tests.id('socio.dos.cadenas@ejemplo.test') as dos \gset
select tests.id('socio.sur@ejemplo.test') as sur_socio \gset
select tests.id('socio.menor@ejemplo.test') as menor \gset

-- Cambia el rol a la service role dentro de la transacción del test.
create function tests.como_servicio() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  perform set_config('role', 'service_role', true);
end;
$$;
grant execute on function tests.como_servicio() to authenticated, service_role;
grant usage on schema tests to service_role;
grant execute on all functions in schema tests to anon, authenticated, service_role;

create function tests.alim(p_nombre text, p_extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('nombre', p_nombre, 'kcal100g', 100, 'proteinas100g', 5, 'carbohidratos100g', 10,
                            'grasas100g', 1, 'porcion', jsonb_build_object('nombre', '100 g', 'gramos', 100)) || p_extra;
$$;
create function tests.off(p_codigo text, p_extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('codigo', p_codigo, 'nombre', 'Gelatina de prueba', 'marca', 'Marca de prueba',
                            'categoria', 'azucares_y_dulces', 'kcal100g', 358, 'proteinas100g', 6,
                            'carbohidratos100g', 84, 'grasas100g', 0) || p_extra;
$$;
grant execute on all functions in schema tests to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Datos de prueba (como postgres)
-- -----------------------------------------------------------------------------
delete from public.consentimiento where tipo = 'registro_nutricional';
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'centro', :norte, 'registro_nutricional', 'v-test'), (:'otro', :norte, 'registro_nutricional', 'v-test'),
       (:'dos', :norte, 'registro_nutricional', 'v-test'), (:'dos', :sur, 'registro_nutricional', 'v-test'),
       (:'sur_socio', :sur, 'registro_nutricional', 'v-test');

-- -----------------------------------------------------------------------------
-- Código del alimento propio (alimentos-y-recetas)
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select public.guardar_alimento_personal(:norte, tests.alim('Alfajor propio', '{"codigoBarras": "7790040000019"}')) as a_alf \gset
reset role;
select is((select codigo_barras from public.alimento where id = :'a_alf'), '7790040000019', 'el alimento propio guarda su código');

select tests.como('socio.centro@ejemplo.test');
select is(public.guardar_alimento_personal(:norte, tests.alim('Alfajor editado', '{"codigoBarras": "7790040000019"}')), :'a_alf'::uuid,
  'guardar otro con el mismo código edita el que ya tenía');
reset role;
select is((select count(*)::int from public.alimento where usuario_id = :'centro' and codigo_barras = '7790040000019' and borrado_en is null),
  1, 'no queda duplicado');
select is((select nombre from public.alimento where id = :'a_alf'), 'Alfajor editado', 'y quedó con los datos nuevos');

select tests.como('socio.centro@ejemplo.test');
select throws_ok(format('select public.guardar_alimento_personal(%L, %L)', :norte, tests.alim('Corto', '{"codigoBarras": "12345"}')),
  'P0001', 'DATOS_INVALIDOS', 'un código de 5 dígitos se rechaza');
select throws_ok(format('select public.guardar_alimento_personal(%L, %L)', :norte, tests.alim('Largo', '{"codigoBarras": "12345678901234"}')),
  'P0001', 'DATOS_INVALIDOS', 'uno de 14 dígitos tampoco: solo la forma canónica de 8 o 13');
select throws_ok(format('select public.guardar_alimento_personal(%L, %L)', :norte, tests.alim('Letras', '{"codigoBarras": "77900400000AB"}')),
  'P0001', 'DATOS_INVALIDOS', 'con letras se rechaza');

select lives_ok(format('select public.guardar_alimento_personal(%L, %L)', :norte,
  tests.alim('Alfajor editado', '{}') || jsonb_build_object('id', :'a_alf')), 'editar sin tocar el código');
reset role;
select is((select codigo_barras from public.alimento where id = :'a_alf'), '7790040000019', 'si el pedido no trae codigoBarras, se conserva');

select tests.como('socio.centro@ejemplo.test');
select lives_ok(format('select public.guardar_alimento_personal(%L, %L)', :norte,
  tests.alim('Alfajor editado', '{"codigoBarras": null}') || jsonb_build_object('id', :'a_alf')), 'editar quitando el código');
reset role;
select is((select codigo_barras from public.alimento where id = :'a_alf'), null, 'con codigoBarras nulo, se quita');
update public.alimento set codigo_barras = '7790040000019' where id = :'a_alf';

select tests.como('socio.norte@ejemplo.test');
select lives_ok(format('select public.guardar_alimento_personal(%L, %L)', :norte, tests.alim('Alfajor de Sabrina', '{"codigoBarras": "7790040000019"}')),
  'otro socio puede tener el mismo código en su propio alimento');
reset role;

-- -----------------------------------------------------------------------------
-- buscar_por_codigo_barras
-- -----------------------------------------------------------------------------
select has_function('public', 'buscar_por_codigo_barras', array['uuid', 'text'], 'existe buscar_por_codigo_barras');

insert into public.alimento (ambito, nombre, marca, categoria, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente, fuente_ref, codigo_barras, verificado)
values ('global', 'Galletitas globales', 'Marca G', 'snacks', 450, 7, 70, 15, 'open_food_facts', '7790040000026', '7790040000026', false),
       ('global', 'Alfajor global', 'Marca G', 'azucares_y_dulces', 400, 5, 60, 18, 'plataforma', null, '7790040000019', true),
       ('global', 'Mermelada sin verificar', 'Marca G', 'azucares_y_dulces', 250, 0, 62, 0, 'open_food_facts', '7790040000033', '7790040000033', false),
       ('global', 'Mermelada verificada', 'Marca G', 'azucares_y_dulces', 240, 0, 60, 0, 'plataforma', null, '7790040000033', true),
       ('global', 'Producto borrado', 'Marca G', 'otros', 100, 1, 1, 1, 'plataforma', null, '7790040000040', false);
update public.alimento set borrado_en = now() where nombre = 'Producto borrado';
insert into public.porcion_alimento (alimento_id, nombre, gramos)
select id, 'porción', 30 from public.alimento where nombre = 'Galletitas globales';
insert into public.alimento (ambito, usuario_id, gimnasio_id, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente, codigo_barras)
values ('personal', :'otro', :norte, 'Secreto de Sabrina', 100, 1, 1, 1, 'usuario', '7790040000057'),
       ('personal', :'dos', :sur, 'Propio de Dolores en Sur', 100, 1, 1, 1, 'usuario', '7790040000064');

select tests.como('socio.centro@ejemplo.test');
select is((select origen from public.buscar_por_codigo_barras(:norte, '7790040000019')), 'propio', 'el propio gana sobre el global');
select is((select nombre from public.buscar_por_codigo_barras(:norte, '7790040000019')), 'Alfajor editado', 'y es el del socio');
select is((select origen || ':' || nombre from public.buscar_por_codigo_barras(:norte, '7790040000026')), 'base:Galletitas globales',
  'sin propio, devuelve el global');
select is((select porciones -> 0 ->> 'gramos' from public.buscar_por_codigo_barras(:norte, '7790040000026')), '30.0',
  'con sus porciones');
select is((select nombre from public.buscar_por_codigo_barras(:norte, '7790040000033')), 'Mermelada verificada',
  'verificado antes que no verificado');
select is((select count(*)::int from public.buscar_por_codigo_barras(:norte, '7790040000040')), 0, 'un global borrado no se devuelve');
select is((select count(*)::int from public.buscar_por_codigo_barras(:norte, '7790040000057')), 0, 'el propio de otro socio no se devuelve');
select is((select count(*)::int from public.buscar_por_codigo_barras(:norte, '7790040000064')), 0, 'ni el de otra cadena');
select is((select count(*)::int from public.buscar_por_codigo_barras(:norte, '7799999999998')), 0, 'un código desconocido no devuelve filas');
select throws_ok(format('select * from public.buscar_por_codigo_barras(%L, %L)', :norte, 'abc'),
  'P0001', 'CODIGO_INVALIDO', 'un código mal formado se rechaza');

select tests.como('socio.sur@ejemplo.test');
select throws_ok(format('select * from public.buscar_por_codigo_barras(%L, %L)', :norte, '7790040000026'),
  'P0001', 'SIN_PERMISO', 'un socio de otra cadena no puede buscar en esta');
select tests.como('socio.menor@ejemplo.test');
select throws_ok(format('select * from public.buscar_por_codigo_barras(%L, %L)', :norte, '7790040000026'),
  'P0001', 'SIN_PERMISO', 'sin consentimiento de nutrición tampoco');
select tests.anonimo();
select throws_ok(format('select * from public.buscar_por_codigo_barras(%L, %L)', :norte, '7790040000026'),
  '42501', null, 'sin sesión, la base lo rechaza');
reset role;

-- Métricas: cada búsqueda que encuentra suma un completo en su origen, sin datos del socio.
select is((select cantidad from public.metrica_codigo_barras where fecha = current_date and origen = 'propio' and resultado = 'completo'),
  2::bigint, 'las dos búsquedas de un alimento propio sumaron en la métrica');
select is((select cantidad from public.metrica_codigo_barras where fecha = current_date and origen = 'base' and resultado = 'completo'),
  3::bigint, 'y las tres de la base');
select is((select array_agg(column_name::text order by column_name) from information_schema.columns
            where table_schema = 'public' and table_name = 'metrica_codigo_barras'),
  array['cantidad', 'fecha', 'origen', 'resultado'], 'la métrica no guarda socio, cadena ni código');

-- -----------------------------------------------------------------------------
-- guardar_alimento_open_food_facts (solo servidor)
-- -----------------------------------------------------------------------------
select has_function('public', 'guardar_alimento_open_food_facts', array['jsonb'], 'existe guardar_alimento_open_food_facts');
select ok(not has_function_privilege('authenticated', 'public.guardar_alimento_open_food_facts(jsonb)', 'execute'),
  'un socio no puede guardar alimentos globales');
select ok(has_function_privilege('service_role', 'public.guardar_alimento_open_food_facts(jsonb)', 'execute'),
  'solo la service role');

select tests.como_servicio();
select public.guardar_alimento_open_food_facts(tests.off('7790580143701', '{"porcion": {"nombre": "porción", "gramos": 8}}')) as a_off \gset
reset role;
select is((select (ambito, fuente, fuente_ref, codigo_barras, verificado, usuario_id, gimnasio_id, kcal_100g)
             from public.alimento where id = :'a_off'),
  ('global'::public.ambito_alimento, 'open_food_facts'::public.fuente_alimento, '7790580143701'::text, '7790580143701'::text,
   false, null::uuid, null::uuid, 358.0::numeric(5, 1))::record,
  'queda global, de Open Food Facts, sin verificar y con su código');
select is((select array_agg((nombre, gramos)::text) from public.porcion_alimento where alimento_id = :'a_off'),
  array['(porción,8.0)'], 'con la porción que informó Open Food Facts');

select tests.como_servicio();
select is(public.guardar_alimento_open_food_facts(tests.off('7790580143701', '{"nombre": "Otro nombre"}')), :'a_off'::uuid,
  'guardar el mismo código dos veces devuelve el mismo alimento');
reset role;
select is((select count(*)::int from public.alimento where fuente = 'open_food_facts' and fuente_ref = '7790580143701'), 1, 'sin duplicados');
select is((select nombre from public.alimento where id = :'a_off'), 'Gelatina de prueba', 'y no pisa lo ya guardado');

update public.alimento set borrado_en = now() where id = :'a_off';
select tests.como_servicio();
select is(public.guardar_alimento_open_food_facts(tests.off('7790580143701')), null::uuid,
  'si la superadministradora lo borró, no se vuelve a crear');
select throws_ok(format('select public.guardar_alimento_open_food_facts(%L)', tests.off('7790580143718', '{"kcal100g": 1200}')),
  'P0001', 'DATOS_INVALIDOS', 'valores fuera de rango se rechazan');
select throws_ok(format('select public.guardar_alimento_open_food_facts(%L)', tests.off('12345')),
  'P0001', 'DATOS_INVALIDOS', 'un código que no es canónico se rechaza');
select throws_ok(format('select public.guardar_alimento_open_food_facts(%L)', tests.off('7790580143718', '{"nombre": " "}')),
  'P0001', 'DATOS_INVALIDOS', 'sin nombre se rechaza');
reset role;

-- -----------------------------------------------------------------------------
-- Tope de consultas a Open Food Facts
-- -----------------------------------------------------------------------------
select is(privado.tope_consultas_codigo_barras(), 30, 'el tope es de 30 consultas');
select is(privado.ventana_consultas_codigo_barras(), interval '10 minutes', 'cada 10 minutos');
select ok(not has_function_privilege('authenticated', 'public.registrar_consulta_codigo_barras(uuid, uuid)', 'execute'),
  'un socio no registra consultas por su cuenta');

select tests.como_servicio();
select lives_ok(format('select public.registrar_consulta_codigo_barras(%L, %L) from generate_series(1, 30)', :'centro', :norte),
  'las primeras 30 consultas pasan');
select throws_ok(format('select public.registrar_consulta_codigo_barras(%L, %L)', :'centro', :norte),
  'P0001', 'DEMASIADAS_CONSULTAS', 'la 31 se rechaza');
select lives_ok(format('select public.registrar_consulta_codigo_barras(%L, %L)', :'otro', :norte), 'el tope es por socio');
select throws_ok(format('select public.registrar_consulta_codigo_barras(%L, %L)', :'sur_socio', :norte),
  'P0001', 'SIN_PERMISO', 'un socio sin permiso en la cadena no consulta');
select throws_ok(format('select public.registrar_consulta_codigo_barras(%L, %L)', :'menor', :norte),
  'P0001', 'SIN_PERMISO', 'ni sin el consentimiento de nutrición');
reset role;

update public.consulta_codigo_barras set creado_en = now() - interval '11 minutes' where usuario_id = :'centro';
select tests.como_servicio();
select lives_ok(format('select public.registrar_consulta_codigo_barras(%L, %L)', :'centro', :norte),
  'las consultas de hace más de 10 minutos no cuentan');
reset role;

select is((select array_agg(column_name::text order by column_name) from information_schema.columns
            where table_schema = 'public' and table_name = 'consulta_codigo_barras'),
  array['creado_en', 'id', 'usuario_id'], 'el registro del tope no guarda el código ni el producto');
select tests.como('socio.centro@ejemplo.test');
select is((select count(*)::int from public.consulta_codigo_barras), 0, 'un socio no lee ese registro (RLS sin políticas)');
select is((select count(*)::int from public.metrica_codigo_barras), 0, 'ni las métricas');
reset role;

update public.consulta_codigo_barras set creado_en = now() - interval '2 days' where usuario_id = :'otro';
select is(privado.limpiar_consultas_codigo_barras(), 1, 'la limpieza borra lo de más de un día y deja lo reciente');
select ok(exists (select 1 from cron.job where jobname = 'limpiar-consultas-codigo-barras'), 'hay un job diario de limpieza');

-- -----------------------------------------------------------------------------
-- Métricas del servidor
-- -----------------------------------------------------------------------------
select ok(not has_function_privilege('authenticated', 'public.registrar_metrica_codigo_barras(text, text)', 'execute'),
  'un socio no suma métricas por su cuenta');
select tests.como_servicio();
select lives_ok($$ select public.registrar_metrica_codigo_barras('open_food_facts', 'no_encontrado') $$, 'suma un no encontrado');
select lives_ok($$ select public.registrar_metrica_codigo_barras('open_food_facts', 'no_encontrado') $$, 'y otro');
select throws_ok($$ select public.registrar_metrica_codigo_barras('otro', 'completo') $$, 'P0001', 'DATOS_INVALIDOS', 'origen inválido');
select throws_ok($$ select public.registrar_metrica_codigo_barras('base', 'raro') $$, 'P0001', 'DATOS_INVALIDOS', 'resultado inválido');
reset role;
select is((select cantidad from public.metrica_codigo_barras where fecha = current_date and origen = 'open_food_facts' and resultado = 'no_encontrado'),
  2::bigint, 'las suma en la fila del día');

-- -----------------------------------------------------------------------------
-- Plataforma: métricas y códigos cargados por socios
-- -----------------------------------------------------------------------------
insert into public.metrica_codigo_barras (fecha, origen, resultado, cantidad) values (current_date - 40, 'base', 'completo', 999);

select tests.como('superadmin@ejemplo.test');
select is((select cantidad from public.admin_plataforma_metricas_codigo_barras() where origen = 'open_food_facts' and resultado = 'no_encontrado'),
  2::bigint, 'la superadministradora ve las métricas');
select is((select cantidad from public.admin_plataforma_metricas_codigo_barras() where origen = 'base' and resultado = 'completo'),
  3::bigint, 'de los últimos 30 días (lo de hace 40 días no entra)');
select tests.como('jefe.norte@ejemplo.test');
select throws_ok($$ select * from public.admin_plataforma_metricas_codigo_barras() $$, 'P0001', 'SIN_PERMISO', 'el jefe de una cadena no las ve');
select throws_ok($$ select * from public.admin_plataforma_codigos_pendientes() $$, 'P0001', 'SIN_PERMISO', 'ni los códigos pendientes');
select tests.como('socio.centro@ejemplo.test');
select throws_ok($$ select * from public.admin_plataforma_metricas_codigo_barras() $$, 'P0001', 'SIN_PERMISO', 'un socio tampoco');
reset role;

-- Tres socios cargaron 7791234567898; dos cargaron 7791234567911 (uno en dos cadenas); tres cargaron
-- 7790040000019, que ya está en la base global.
insert into public.alimento (ambito, usuario_id, gimnasio_id, nombre, marca, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente, codigo_barras)
values ('personal', :'centro', :norte, 'Alfajor de maicena', 'Ejemplo Dulces', 420, 5, 60, 17, 'usuario', '7791234567898'),
       ('personal', :'otro', :norte, 'Alfajor de maicena', 'Ejemplo Dulces', 430, 5.2, 62, 18, 'usuario', '7791234567898'),
       ('personal', :'sur_socio', :sur, 'Alfajor maicena', 'Ejemplo Dulces', 440, 5.4, 64, 19, 'usuario', '7791234567898'),
       ('personal', :'centro', :norte, 'Yogur firme', 'Ejemplo', 98, 3.4, 15, 2.6, 'usuario', '7791234567911'),
       ('personal', :'dos', :norte, 'Yogur firme', 'Ejemplo', 98, 3.4, 15, 2.6, 'usuario', '7791234567911'),
       ('personal', :'dos', :sur, 'Yogur firme', 'Ejemplo', 98, 3.4, 15, 2.6, 'usuario', '7791234567911'),
       ('personal', :'sur_socio', :sur, 'Alfajor propio de Simón', null, 400, 5, 60, 18, 'usuario', '7790040000019');

select tests.como('superadmin@ejemplo.test');
select is((select count(*)::int from public.admin_plataforma_codigos_pendientes() where codigo = '7791234567898'), 1,
  'un código cargado por 3 socios aparece');
select is((select (socios, kcal, nombre, marca) from public.admin_plataforma_codigos_pendientes() where codigo = '7791234567898'),
  (3::bigint, 430.0::numeric, 'Alfajor de maicena'::text, 'Ejemplo Dulces'::text)::record,
  'con la mediana de kcal, el nombre y la marca más repetidos');
select is((select count(*)::int from public.admin_plataforma_codigos_pendientes() where codigo = '7791234567911'), 0,
  'dos socios (uno en dos cadenas) no alcanzan: se cuenta cada socio una vez');
select is((select count(*)::int from public.admin_plataforma_codigos_pendientes() where codigo = '7790040000019'), 0,
  'un código que ya está en la base global no aparece');
select ok(not exists (select 1 from public.admin_plataforma_codigos_pendientes() p, jsonb_each(to_jsonb(p)) j
                       where j.key in ('usuario_id', 'gimnasio_id', 'socio_id')),
  'la lista no dice quiénes ni de qué cadena');

-- Crear el global con el código la saca de la lista.
select public.admin_plataforma_guardar_alimento(null, jsonb_build_object(
  'nombre', 'Alfajor de maicena', 'marca', 'Ejemplo Dulces', 'categoria', 'azucares_y_dulces', 'kcal', 430, 'proteinas', 5.2,
  'carbohidratos', 62, 'grasas', 18, 'codigoBarras', '7791234567898')) as g_nuevo \gset
reset role;
select is((select codigo_barras from public.alimento where id = :'g_nuevo'), '7791234567898', 'el alimento global guarda el código');
select tests.como('superadmin@ejemplo.test');
select is((select count(*)::int from public.admin_plataforma_codigos_pendientes() where codigo = '7791234567898'), 0,
  'y sale de la lista de pendientes');
select throws_ok($$ select public.admin_plataforma_guardar_alimento(null, jsonb_build_object(
  'nombre', 'Con código malo', 'categoria', 'otros', 'kcal', 100, 'proteinas', 1, 'carbohidratos', 1, 'grasas', 1, 'codigoBarras', '123')) $$,
  'P0001', 'DATOS_INVALIDOS', 'un código inválido en el global se rechaza');
select lives_ok(format($$ select public.admin_plataforma_guardar_alimento(%L, jsonb_build_object(
  'nombre', 'Alfajor de maicena', 'categoria', 'azucares_y_dulces', 'kcal', 430, 'proteinas', 5.2, 'carbohidratos', 62, 'grasas', 18,
  'codigoBarras', null)) $$, :'g_nuevo'), 'editar quitando el código');
reset role;
select is((select codigo_barras from public.alimento where id = :'g_nuevo'), null, 'el código se quitó');

-- Producto de Open Food Facts: la superadministradora lo corrige sin cambiar su fuente.
select tests.como('superadmin@ejemplo.test');
select lives_ok(format($$ select public.admin_plataforma_guardar_alimento(%L, jsonb_build_object(
  'nombre', 'Galletitas corregidas', 'categoria', 'snacks', 'kcal', 440, 'proteinas', 7, 'carbohidratos', 70, 'grasas', 14,
  'codigoBarras', '7790040000026')) $$, (select id from public.alimento where nombre = 'Galletitas globales')),
  'editar un producto de Open Food Facts');
reset role;
select is((select (fuente, editado_en_plataforma, kcal_100g) from public.alimento where codigo_barras = '7790040000026' and ambito = 'global'),
  ('open_food_facts'::public.fuente_alimento, true, 440.0::numeric(5, 1))::record,
  'conserva la fuente y queda marcado como editado');

select * from finish();
rollback;
