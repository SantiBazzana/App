-- C-55: specs dietas, metas-nutricionales, registro-nutricional, nutricionista-de-cadena y datos-del-titular.
begin;
\ir _helpers.psql
\ir _nutri.psql
select no_plan();

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.menor@ejemplo.test') as menor \gset
select tests.id('nutri.centro@ejemplo.test') as nc \gset
select tests.sumar_nutri('nutri.centro@ejemplo.test', :norte, :centro_sede);
select tests.sumar_nutri('nutri.dos@ejemplo.test', :norte, :centro_sede);
select tests.sumar_nutri('nutri.sur@ejemplo.test', :sur, 'c0000000-0000-4000-8000-000000000003');
insert into public.dispositivo_push (usuario_id, gimnasio_id, expo_token, plataforma)
values (:'centro', :norte, 'ExponentPushToken[c55]', 'android');

insert into public.alimento (id, ambito, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente)
values ('f7150000-0000-4000-8000-000000000001', 'global', 'Pan integral de prueba', 250, 10, 40, 4, 'plataforma');
insert into public.porcion_alimento (id, alimento_id, nombre, gramos)
values ('f7150000-0000-4000-8000-000000000002', 'f7150000-0000-4000-8000-000000000001', 'rodaja', 30);
insert into public.alimento (id, ambito, usuario_id, gimnasio_id, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g)
values ('f7150000-0000-4000-8000-000000000003', 'personal', :'centro', :norte, 'Personal de prueba', 100, 1, 1, 1);

create function tests.dieta(p_items jsonb default null, p_nombre text default 'Plan de prueba') returns jsonb language sql as $$
  select jsonb_build_object('nombre', p_nombre, 'indicaciones', 'Tomá agua', 'items', coalesce(p_items, jsonb_build_array(
    jsonb_build_object('dia', 1, 'momento', 'desayuno', 'alimentoId', 'f7150000-0000-4000-8000-000000000001',
                       'porcionId', 'f7150000-0000-4000-8000-000000000002', 'cantidadPorciones', 2, 'nota', 'Tostado',
                       'kcal', 9999),
    jsonb_build_object('dia', 1, 'momento', 'almuerzo', 'nombre', 'Ensalada', 'cantidadTexto', 'a gusto')))) $$;
create function tests.guardar(p_version int, p_items jsonb default null, p_socio text default 'socio.centro@ejemplo.test')
returns int language sql as $$
  select public.guardar_dieta('b0000000-0000-4000-8000-000000000001', tests.id(p_socio), tests.dieta(p_items), p_version) $$;
grant execute on function tests.dieta(jsonb, text), tests.guardar(int, jsonb, text) to authenticated;

select tests.como('socio.centro@ejemplo.test');
select tests.elegir('nutri.centro@ejemplo.test');

-- Quién puede ------------------------------------------------------------------
select tests.como('nutri.dos@ejemplo.test');
select throws_ok($$ select tests.guardar(0) $$, 'P0001', 'SIN_PERMISO', 'Otra nutricionista de la sede no');
select is(public.ficha_socio_nutricion(:norte, :'centro', 7) ->> 'resultado', 'NO_DISPONIBLE', 'ni abre la ficha');
select is((select count(*) from public.mis_socios_nutricion(:norte)), 0::bigint, 'ni lo lista');
select tests.como('nutri.sur@ejemplo.test');
select throws_ok($$ select tests.guardar(0) $$, 'P0001', 'SIN_PERMISO', 'Otra cadena no');
select tests.como('jefe.norte@ejemplo.test');
select throws_ok($$ select tests.guardar(0) $$, 'P0001', 'SIN_PERMISO', 'El Jefe no');
select throws_ok($$ select public.mis_socios_nutricion('b0000000-0000-4000-8000-000000000001') $$, 'P0001', 'SIN_PERMISO', 'ni lista');

-- Guardar ----------------------------------------------------------------------
select tests.como('nutri.centro@ejemplo.test');
select is((select count(*) from public.mis_socios_nutricion(:norte)), 1::bigint, 'La elegida lo lista');
select throws_ok($$ select tests.guardar(0, '[{"dia":1,"momento":"cena","alimentoId":"f7150000-0000-4000-8000-000000000003","gramos":100}]') $$,
  'P0001', 'ALIMENTO_NO_PERMITIDO', 'Un alimento personal no');
select throws_ok($$ select tests.guardar(0, '[{"dia":8,"momento":"cena","nombre":"x"}]') $$, 'P0001', 'DATOS_INVALIDOS', 'Día inválido');
select throws_ok($$ select tests.guardar(0, (select jsonb_agg(jsonb_build_object('dia',1,'momento','cena','nombre','x')) from generate_series(1,16))) $$,
  'P0001', 'DATOS_INVALIDOS', 'Hasta 15 por comida');
select throws_ok($$ select public.guardar_dieta('b0000000-0000-4000-8000-000000000001', tests.id('socio.centro@ejemplo.test'), tests.dieta(null, ''), 0) $$,
  'P0001', 'DATOS_INVALIDOS', 'El nombre es obligatorio');
select is(tests.guardar(0), 1, 'Guarda el borrador');
select throws_ok($$ select tests.guardar(0) $$, 'P0001', 'DIETA_CAMBIADA', 'Una pestaña vieja no pisa');
reset role;
select results_eq($$ select nombre, gramos, kcal, proteinas_g, porcion_nombre from public.dieta_item where momento = 'desayuno' $$,
  $$ values ('Pan integral de prueba', 60.0::numeric(6,1), 150.0::numeric(7,1), 6.0::numeric(6,1), 'rodaja') $$,
  'La base congela los valores e ignora lo que manda el cliente');
select is((select kcal from public.dieta_item where momento = 'almuerzo'), null::numeric, 'Ítem libre sin valores');

select tests.como('socio.centro@ejemplo.test');
select is(public.mi_dieta(:norte) -> 'dieta', 'null'::jsonb, 'El socio no ve el borrador');
select is((select count(*) from public.dieta), 0::bigint, 'ni por la tabla');
select is((select count(*) from public.dieta_item), 0::bigint, 'ni sus ítems');

-- Publicar ---------------------------------------------------------------------
select tests.como('nutri.centro@ejemplo.test');
select throws_ok($$ select public.publicar_dieta('b0000000-0000-4000-8000-000000000001', tests.id('socio.centro@ejemplo.test'), 7) $$,
  'P0001', 'DIETA_CAMBIADA', 'Publicar con versión vieja no');
select lives_ok($$ select public.publicar_dieta('b0000000-0000-4000-8000-000000000001', tests.id('socio.centro@ejemplo.test'), 1) $$, 'Publica');
reset role;
update public.alimento set kcal_100g = 500 where id = 'f7150000-0000-4000-8000-000000000001';
select is((select count(*) from public.notificacion where usuario_id = :'centro' and tipo::text = 'dieta' and push_estado = 'pendiente'), 1::bigint, 'Aviso');

select tests.como('socio.centro@ejemplo.test');
select is(public.mi_dieta(:norte) #>> '{dieta,nombre}', 'Plan de prueba', 'El socio la ve');
select is((public.mi_dieta(:norte) ->> 'seguimiento')::boolean, true, 'con seguimiento');
select is((public.mi_dieta(:norte) #>> '{dieta,items,0,kcal}')::numeric, 150.0, 'Corregir el catálogo no cambia lo publicado');
select is((select count(*) from public.dieta_item), 2::bigint, 'y sus ítems por la tabla');
select throws_ok($$ delete from public.dieta $$, '42501', null, 'No borra directo');
select tests.como('socio.norte@ejemplo.test');
select is((select count(*) from public.dieta), 0::bigint, 'Otra socia no la ve');
select tests.como('jefe.norte@ejemplo.test');
select is((select count(*) from public.dieta), 0::bigint, 'El Jefe no la ve');
select tests.como('superadmin@ejemplo.test');
select is((select count(*) from public.dieta_item), 0::bigint, 'El superadmin tampoco');
select tests.como('nutri.centro@ejemplo.test');
select is((select count(*) from public.dieta), 0::bigint, 'La nutricionista no lee la tabla');
select is((select count(*) from public.registro_comida), 0::bigint, 'ni las comidas directo');

-- Editar lo publicado -----------------------------------------------------------
select is((public.dieta_para_editar(:norte, :'centro') ->> 'version')::int, 1, 'Edita a partir de la publicada');
select is(jsonb_array_length(public.dieta_para_editar(:norte, :'centro') -> 'items'), 2, 'con sus ítems');
select is(tests.guardar(1, '[{"dia":2,"momento":"cena","nombre":"Sopa"}]'), 2, 'Nuevo borrador');
select tests.como('socio.centro@ejemplo.test');
select is(jsonb_array_length(public.mi_dieta(:norte) #> '{dieta,items}'), 2, 'El socio sigue viendo la anterior');

-- Diario y metas ---------------------------------------------------------------
reset role;
insert into public.registro_comida (id, usuario_id, gimnasio_id, fecha_local, momento, nota)
values ('f7150000-0000-4000-8000-000000000011', :'centro', :norte, current_date - 1, 'almuerzo', 'nota privada');
insert into public.item_registro_comida (registro_id, nombre, kcal, origen)
values ('f7150000-0000-4000-8000-000000000011', 'Milanesa', 500, 'rapida');
select tests.como('nutri.centro@ejemplo.test');
select public.ficha_socio_nutricion(:norte, :'centro', 7) as f \gset
select is(:'f'::jsonb ->> 'resultado', 'OK', 'Abre la ficha');
select is(:'f'::jsonb #>> '{comidas,0,items,0,nombre}', 'Milanesa', 've las comidas');
select ok(:'f' not like '%nota privada%', 'sin la nota');
select ok(not (:'f'::jsonb -> 'comidas' -> 0 ? 'creadoEn'), 'sin la hora');
select throws_ok($$ select public.ficha_socio_nutricion('b0000000-0000-4000-8000-000000000001', tests.id('socio.centro@ejemplo.test'), 91) $$,
  'P0001', 'RANGO_INVALIDO', 'Como mucho 90 días');
select lives_ok($$ select public.guardar_meta_nutricionista('b0000000-0000-4000-8000-000000000001', tests.id('socio.centro@ejemplo.test'),
  '{"objetivo":"mantener","metas":[{"tipoDia":"todos","kcal":2100,"proteinasG":130,"carbohidratosG":240,"grasasG":65}]}') $$, 'Guarda metas');
reset role;
select results_eq(format($$ select origen::text, editada_por, kcal from public.meta_nutricional where usuario_id = %L $$, :'centro'),
  format($$ values ('profesional', %L::uuid, 2100) $$, :'nc'), 'Con origen profesional y autoría');
select is((select aperturas from public.vinculo_nutricionista where socio_id = :'centro' and terminado_en is null), 1, 'Cuenta las aperturas');
select is((select count(*) from public.notificacion where usuario_id = :'centro' and tipo::text = 'meta_nutricionista'), 1::bigint, 'Aviso de metas');
select tests.como('nutri.dos@ejemplo.test');
select throws_ok($$ select public.guardar_meta_nutricionista('b0000000-0000-4000-8000-000000000001', tests.id('socio.centro@ejemplo.test'), '{}') $$,
  'P0001', 'SIN_PERMISO', 'Otra nutricionista no toca metas');

-- Menor ------------------------------------------------------------------------
reset role;
update public.perfil_cadena set tutor_autorizado_en = now() where usuario_id = :'menor' and gimnasio_id = :norte;
select tests.como('socio.menor@ejemplo.test');
select tests.elegir('nutri.centro@ejemplo.test');
select tests.como('nutri.centro@ejemplo.test');
select throws_ok($$ select public.guardar_meta_nutricionista('b0000000-0000-4000-8000-000000000001', tests.id('socio.menor@ejemplo.test'),
  '{"objetivo":"bajar_grasa","metas":[{"tipoDia":"todos","kcal":2000,"proteinasG":100,"carbohidratosG":250,"grasasG":60}]}') $$,
  'P0001', 'OBJETIVO_NO_PERMITIDO_MENOR', 'Bajar grasa a un menor no');

-- Cortar -----------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select public.retirar_consentimiento(:norte, 'compartir_nutricionista');
select is(public.mi_dieta(:norte) #>> '{dieta,nombre}', 'Plan de prueba', 'Conserva la dieta');
select is((public.mi_dieta(:norte) ->> 'seguimiento')::boolean, false, 'sin seguimiento');
reset role;
select is((select count(*) from public.dieta where socio_id = :'centro' and estado = 'borrador'), 0::bigint, 'El borrador se borra');
select tests.como('nutri.centro@ejemplo.test');
select throws_ok($$ select tests.guardar(1) $$, 'P0001', 'SIN_PERMISO', 'La nutricionista ya no la toca');

-- Datos del titular -------------------------------------------------------------
reset role;
select public.exportar_datos_titular(:'centro', :norte) as e \gset
select is(jsonb_array_length(:'e'::jsonb -> 'dietas'), 1, 'Exporta la dieta publicada');
select is(jsonb_array_length(:'e'::jsonb -> 'items_dieta'), 2, 'con sus ítems');
select is(jsonb_array_length(:'e'::jsonb -> 'vinculos_nutricionista'), 1, 'y con quién compartió');

-- Quitar -----------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select lives_ok($$ select public.quitar_mi_dieta('b0000000-0000-4000-8000-000000000001') $$, 'El socio la quita');
select is(public.mi_dieta(:norte) -> 'dieta', 'null'::jsonb, 'Ya no la ve');
select tests.elegir('nutri.centro@ejemplo.test');
select tests.como('nutri.centro@ejemplo.test');
select is(tests.guardar(0), 1, 'Empieza de nuevo');
select public.publicar_dieta(:norte, :'centro', 1);
select lives_ok($$ select public.quitar_dieta('b0000000-0000-4000-8000-000000000001', tests.id('socio.centro@ejemplo.test')) $$, 'La nutricionista la quita');
reset role;
select is((select count(*) from public.dieta where socio_id = :'centro' and estado = 'publicada'), 0::bigint, 'No queda publicada');

select tests.como('nutri.centro@ejemplo.test');
select tests.guardar(0);
select public.publicar_dieta(:norte, :'centro', 1);
reset role;
select public.borrar_datos_titular(:'centro', :norte);
select is((select count(*) from public.dieta where socio_id = :'centro') + (select count(*) from public.vinculo_nutricionista where socio_id = :'centro'),
  0::bigint, 'Borrar la cuenta se lleva dietas y vínculos');

select tests.anonimo();
select throws_ok($$ select public.mi_dieta('b0000000-0000-4000-8000-000000000001') $$, '42501', null, 'Anónimo no');

select * from finish();
rollback;
