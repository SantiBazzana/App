-- C-55b: specs seguimiento-del-nutricionista, metas-nutricionales y consentimientos.
begin;
\ir _helpers.psql
\ir _nutri.psql
select no_plan();

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.menor@ejemplo.test') as menor \gset
select tests.id('nutri.centro@ejemplo.test') as nc \gset
select tests.sumar_nutri('nutri.centro@ejemplo.test', :norte, :centro_sede);
select tests.sumar_nutri('nutri.dos@ejemplo.test', :norte, :centro_sede);
select privado.dia_cadena(:norte) as hoy \gset
update public.perfil_cadena set tutor_autorizado_en = now() where usuario_id = :'menor' and gimnasio_id = :norte;
insert into public.dispositivo_push (usuario_id, gimnasio_id, expo_token, plataforma)
values (:'menor', :norte, 'ExponentPushToken[c55b]', 'android');

-- Sin lo que ya trae el seed, para contar los pesos.
delete from public.entrenamiento where usuario_id = :'centro';
delete from public.medida_corporal where usuario_id = :'centro';
-- Datos del socio: comida con foto, peso, medidas y foto de progreso.
insert into public.registro_comida (id, usuario_id, gimnasio_id, fecha_local, momento)
values ('f7250000-0000-4000-8000-000000000011', :'centro', :norte, :'hoy', 'almuerzo');
insert into public.item_registro_comida (registro_id, nombre, kcal, origen)
values ('f7250000-0000-4000-8000-000000000011', 'Milanesa', 500, 'rapida');
insert into public.foto_comida (id, usuario_id, gimnasio_id, registro_id, storage_path)
values ('f7250000-0000-4000-8000-000000000012', :'centro', :norte, 'f7250000-0000-4000-8000-000000000011',
        :'centro' || '/b0000000-0000-4000-8000-000000000001/f7250000-0000-4000-8000-000000000012.jpg');
insert into public.medida_corporal (usuario_id, gimnasio_id, fecha, peso_kg, cintura_cm)
values (:'centro', :norte, :'hoy'::date - 2, 64.5, 71);
insert into public.entrenamiento (id, usuario_id, gimnasio_id, version, dispositivo_id, titulo, inicio, fin, peso_corporal_kg)
values (gen_random_uuid(), :'centro', :norte, 1, 'd', 'Con medición', ((:'hoy'::date - 2) + time '12:00') at time zone 'America/Argentina/Buenos_Aires', ((:'hoy'::date - 2) + time '13:00') at time zone 'America/Argentina/Buenos_Aires', 65),
       (gen_random_uuid(), :'centro', :norte, 1, 'd', 'Sin medición', ((:'hoy'::date - 1) + time '12:00') at time zone 'America/Argentina/Buenos_Aires', ((:'hoy'::date - 1) + time '13:00') at time zone 'America/Argentina/Buenos_Aires', 64.8);
insert into public.foto_progreso (id, usuario_id, gimnasio_id, fecha, pose, storage_path, confirmada_en)
values ('f7250000-0000-4000-8000-000000000013', :'centro', :norte, :'hoy', 'frente',
        :'centro' || '/b0000000-0000-4000-8000-000000000001/f7250000-0000-4000-8000-000000000013.jpg', now());

create function tests.ficha() returns jsonb language sql as $$
  select public.ficha_socio_nutricion('b0000000-0000-4000-8000-000000000001', tests.id('socio.centro@ejemplo.test'), 30) $$;
create function tests.compartir(p text[]) returns void language sql as $$
  select public.compartir_con_nutricionista('b0000000-0000-4000-8000-000000000001', p) $$;
grant execute on function tests.ficha(), tests.compartir(text[]) to authenticated;

-- Elegir: nada opcional -----------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select tests.elegir('nutri.centro@ejemplo.test');
select is(public.mi_nutricionista(:norte) #> '{vinculo,secciones}', '[]'::jsonb, 'Empieza con todo apagado');
select tests.como('nutri.centro@ejemplo.test');
select tests.ficha() as f \gset
select is(:'f'::jsonb -> 'secciones', '[]'::jsonb, 'La ficha dice que no comparte nada más');
select ok(not (:'f'::jsonb ?| array['peso', 'medidas', 'fotosProgreso']), 'ni trae esos datos');
select ok(not (:'f'::jsonb #> '{comidas,0}' ? 'fotoRuta'), 'ni la foto del plato');

-- Versión del consentimiento -------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select throws_ok($$ select tests.compartir('{peso}') $$, 'P0001', 'CONSENTIMIENTO_DESACTUALIZADO', 'Con la versión vieja no prende nada');
select public.otorgar_consentimiento(:norte, 'compartir_nutricionista', '2026-12-provisorio-2');
select is((select count(*) from public.vinculo_nutricionista where terminado_en is null), 1::bigint, 'Aceptar la nueva no corta el vínculo');
select throws_ok($$ select tests.compartir('{entrenamientos}') $$, 'P0001', 'SECCIONES_INVALIDAS', 'Una sección que no existe');
select throws_ok($$ select tests.compartir('{medidas}') $$, 'P0001', 'SIN_CONSENTIMIENTO', 'Medidas sin su consentimiento');
select public.otorgar_consentimiento(:norte, 'medidas_corporales', 'v1');
select lives_ok($$ select tests.compartir('{peso,fotos}') $$, 'Prende peso y fotos');
select is(public.mi_nutricionista(:norte) #> '{vinculo,secciones}', '["fotos", "peso"]'::jsonb, 'Quedan guardadas');
reset role;
select ok((select secciones_cambiadas_en is not null from public.vinculo_nutricionista where socio_id = :'centro'), 'con fecha');

select tests.como('nutri.centro@ejemplo.test');
select tests.ficha() as f \gset
select is(jsonb_array_length(:'f'::jsonb -> 'peso'), 2, 'Peso de dos días');
select is((:'f'::jsonb #>> '{peso,0,kg}')::numeric, 64.5, 'La medición gana al entrenamiento del mismo día');
select is((:'f'::jsonb #>> '{peso,1,kg}')::numeric, 64.8, 'y sin medición vale el del entrenamiento');
select ok(:'f'::jsonb #>> '{comidas,0,fotoRuta}' like '%000000000012.jpg', 'Foto del plato');
select ok(not (:'f'::jsonb ? 'medidas'), 'Medidas no');

-- Medidas y fotos de progreso -------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select public.otorgar_consentimiento(:norte, 'medidas_corporales', 'v1');
select tests.compartir('{medidas,fotos_progreso}');
select tests.como('nutri.centro@ejemplo.test');
select tests.ficha() as f \gset
select is((:'f'::jsonb #>> '{medidas,0,cinturaCm}')::numeric, 71.0, 'Medidas');
select is(:'f'::jsonb #>> '{fotosProgreso,0,pose}', 'frente', 'Fotos de progreso');
select ok(not (:'f'::jsonb ? 'peso') and not (:'f'::jsonb #> '{comidas,0}' ? 'fotoRuta'), 'Lo apagado desaparece en la consulta siguiente');
select tests.como('socio.centro@ejemplo.test');
select public.retirar_consentimiento(:norte, 'medidas_corporales');
select is(public.mi_nutricionista(:norte) #> '{vinculo,secciones}', '["medidas", "fotos_progreso"]'::jsonb, 'Lo elegido no cambia');
select lives_ok($$ select tests.compartir('{fotos_progreso}') $$, 'Apagar siempre se puede');
select tests.como('nutri.centro@ejemplo.test');
select ok(not (tests.ficha() ?| array['medidas', 'fotosProgreso']), 'Sin el consentimiento no se ven');

-- Nadie del gimnasio -----------------------------------------------------------------------
select tests.como('entrenador.centro@ejemplo.test');
select is((select count(*) from public.vinculo_nutricionista), 0::bigint, 'El entrenador no lee el vínculo');
select is((select count(*) from public.foto_progreso), 0::bigint, 'ni las fotos');
select tests.como('jefe.norte@ejemplo.test');
select is((select count(*) from public.vinculo_nutricionista), 0::bigint, 'El Jefe tampoco');
select tests.como('nutri.dos@ejemplo.test');
select is(tests.ficha() ->> 'resultado', 'NO_DISPONIBLE', 'Otra nutricionista nada');

-- Cambiar de nutricionista arranca de cero --------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select public.elegir_nutricionista(:norte, tests.id('nutri.dos@ejemplo.test'));
select is(public.mi_nutricionista(:norte) #> '{vinculo,secciones}', '[]'::jsonb, 'El nuevo no hereda secciones');

-- Menor: fotos de progreso ------------------------------------------------------------------
select tests.como('socio.menor@ejemplo.test');
select tests.elegir('nutri.centro@ejemplo.test');
select public.otorgar_consentimiento(:norte, 'compartir_nutricionista', '2026-12-provisorio-2');
select public.otorgar_consentimiento(:norte, 'medidas_corporales', 'v1');
select throws_ok($$ select tests.compartir('{fotos_progreso}') $$, 'P0001', 'SECCIONES_INVALIDAS', 'Un menor no comparte fotos de progreso');
select lives_ok($$ select tests.compartir('{peso,medidas}') $$, 'Peso y medidas sí');

-- Menor: bajar grasa ------------------------------------------------------------------------
reset role;
create function tests.metas_deficit() returns jsonb language sql as $$
  select '{"objetivo":"bajar_grasa","metas":[{"tipoDia":"todos","kcal":2000,"proteinasG":100,"carbohidratosG":250,"grasasG":60}]}'::jsonb $$;
create function tests.habilitar(p boolean, p_socio text default 'socio.menor@ejemplo.test') returns void language sql as $$
  select public.habilitar_deficit_menor_nutricionista('b0000000-0000-4000-8000-000000000001', tests.id(p_socio), p) $$;
grant execute on function tests.metas_deficit(), tests.habilitar(boolean, text) to authenticated;
select tests.como('socio.menor@ejemplo.test');

select throws_ok($$ select tests.habilitar(true) $$, 'P0001', 'SIN_PERMISO', 'El propio socio no');
select tests.como('nutri.dos@ejemplo.test');
select throws_ok($$ select tests.habilitar(true) $$, 'P0001', 'SIN_PERMISO', 'Otra nutricionista no');
select tests.como('jefe.norte@ejemplo.test');
select throws_ok($$ select tests.habilitar(true) $$, 'P0001', 'SIN_PERMISO', 'El Jefe no');
select throws_ok($$ select tests.habilitar(true, 'socio.centro@ejemplo.test') $$, 'P0001', 'SIN_PERMISO', 'ni a un mayor');
select tests.como('nutri.dos@ejemplo.test');
select throws_ok($$ select tests.habilitar(true, 'socio.centro@ejemplo.test') $$, 'P0001', 'NO_ES_MENOR', 'A un mayor no hace falta');

select tests.como('nutri.centro@ejemplo.test');
select lives_ok($$ select tests.habilitar(true) $$, 'La suya habilita');
reset role;
select ok((select deficit_habilitado_por = :'nc' and deficit_habilitado_en is not null
             from public.vinculo_nutricionista where socio_id = :'menor' and terminado_en is null), 'Queda quién y cuándo');
select is((select count(*) from public.notificacion where usuario_id = :'menor' and tipo::text = 'deficit_nutricionista' and push_estado = 'pendiente'), 1::bigint, 'Aviso');
select tests.como('nutri.centro@ejemplo.test');
select is((tests.habilitar(true))::text, '', 'Repetir no falla');
reset role;
select is((select count(*) from public.notificacion where usuario_id = :'menor' and tipo::text = 'deficit_nutricionista'), 1::bigint, 'ni avisa dos veces');
select tests.como('nutri.centro@ejemplo.test');
select lives_ok($$ select public.guardar_meta_nutricionista('b0000000-0000-4000-8000-000000000001', tests.id('socio.menor@ejemplo.test'), tests.metas_deficit()) $$, 'Guarda metas con déficit');
select is((public.ficha_socio_nutricion(:norte, :'menor', 7) ->> 'deficitHabilitado')::boolean, true, 'La ficha lo muestra');
select tests.como('socio.menor@ejemplo.test');
select is(public.deficit_menor_habilitado(:norte), true, 'El socio lo sabe');
select is(public.mi_nutricionista(:norte) #>> '{vinculo,secciones,0}', 'peso', 'y sigue igual');

-- Quitar
select tests.como('nutri.centro@ejemplo.test');
select tests.habilitar(false);
select throws_ok($$ select public.guardar_meta_nutricionista('b0000000-0000-4000-8000-000000000001', tests.id('socio.menor@ejemplo.test'), tests.metas_deficit()) $$,
  'P0001', 'OBJETIVO_NO_PERMITIDO_MENOR', 'Al quitarlo ya no');

-- Se pierde al cambiar de nutricionista y no vuelve
select tests.habilitar(true);
select tests.como('socio.menor@ejemplo.test');
select public.elegir_nutricionista(:norte, tests.id('nutri.dos@ejemplo.test'));
select is(public.deficit_menor_habilitado(:norte), false, 'Cambiar de nutricionista lo quita');
reset role;
select is((select count(*) from public.vinculo_nutricionista where socio_id = :'menor' and terminado_en is not null and deficit_habilitado_en is not null), 0::bigint, 'y se limpia');

-- Se pierde sin sede en común, y con el tutor revocado
select tests.como('nutri.dos@ejemplo.test');
select tests.habilitar(true);
reset role;
update public.perfil_cadena set tutor_autorizado_en = null where usuario_id = :'menor' and gimnasio_id = :norte;
select tests.como('socio.menor@ejemplo.test');
select is(public.deficit_menor_habilitado(:norte), false, 'Sin tutor vigente no vale');

-- Datos del titular ----------------------------------------------------------------------
reset role;
select public.exportar_datos_titular(:'centro', :norte) as e \gset
select ok((:'e'::jsonb #> '{vinculos_nutricionista,0}') ?& array['secciones','secciones_cambiadas_en','deficit_habilitado_en'], 'La exportación dice qué compartió');

select * from finish();
rollback;
