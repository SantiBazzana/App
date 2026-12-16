-- C-25: spec datos-del-titular — exportar todos los datos del socio en una cadena y borrarlos
-- (design D1, D2 y D4). Las funciones son solo para el servidor (service_role): las llaman las
-- Edge Functions con la service role, después de verificar la sesión del socio.
begin;
\ir _helpers.psql

select plan(41);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set banca '''f1000000-0000-4000-8000-000000000001'''
\set arroz '''f7000000-0000-4000-8000-000000000001'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.dos.cadenas@ejemplo.test') as dos \gset
select tests.id('entrenador.centro@ejemplo.test') as elena \gset

-- Filas del titular en una cadena, en todas las tablas que guardan algo suyo (también las hijas).
create function tests.filas_titular(p_u uuid, p_g uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select
      (select count(*) from public.perfil_cadena where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.membresia where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.membresia_sede ms join public.membresia m on m.id = ms.membresia_id
        where m.usuario_id = p_u and m.gimnasio_id = p_g)
    + (select count(*) from public.consentimiento where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.entrenamiento where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.ejercicio_de_entrenamiento ee join public.entrenamiento e on e.id = ee.entrenamiento_id
        where e.usuario_id = p_u and e.gimnasio_id = p_g)
    + (select count(*) from public.serie_registrada s join public.ejercicio_de_entrenamiento ee on ee.id = s.ejercicio_entrenamiento_id
        join public.entrenamiento e on e.id = ee.entrenamiento_id where e.usuario_id = p_u and e.gimnasio_id = p_g)
    + (select count(*) from public.comentario c join public.entrenamiento e on e.id = c.entrenamiento_id
        where e.gimnasio_id = p_g and (e.usuario_id = p_u or c.autor_id = p_u))
    + (select count(*) from public.record_personal where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.rutina where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.carpeta_rutina where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.ejercicio where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.asignacion_rutina where socio_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.meta_nutricional where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.registro_comida where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.item_registro_comida i join public.registro_comida r on r.id = i.registro_id
        where r.usuario_id = p_u and r.gimnasio_id = p_g)
    + (select count(*) from public.registro_agua where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.alimento where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.receta where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.comida_guardada where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.favorito_nutricion where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.participacion_desafio where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.logro_usuario where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.notificacion where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.dispositivo_push where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.preferencia_notificacion where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.foto_comida where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.analisis_ia where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.pedido_autorizacion_tutor where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.autorizacion_tutor where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.enlace_compartido where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.acceso_profesional where socio_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.invitacion_profesional where socio_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.medida_corporal where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.zona_medida where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.foto_progreso where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.perfil_social where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.publicacion_social where usuario_id = p_u and gimnasio_id = p_g)
    + (select count(*) from public.seguimiento_social where (seguidor_id = p_u or seguido_id = p_u) and gimnasio_id = p_g)
    + (select count(*) from public.bloqueo_social where (bloqueador_id = p_u or bloqueado_id = p_u) and gimnasio_id = p_g);
$$;

-- -----------------------------------------------------------------------------
-- Datos de prueba
-- -----------------------------------------------------------------------------
-- socio.centro (solo Cadena Norte): el seed ya le da entrenamientos, récords, una rutina y una
-- rutina asignada; se suma todo lo demás.
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'centro', :norte, 'registro_nutricional', 'v-test'), (:'centro', :norte, 'medidas_corporales', 'v-test'),
       (:'dos', :norte, 'registro_nutricional', 'v-test'), (:'dos', :sur, 'registro_nutricional', 'v-test');

select tests.como('socio.centro@ejemplo.test');
select public.guardar_alimento_personal(:norte, jsonb_build_object('nombre', 'Barrita de prueba', 'kcal100g', 400,
  'proteinas100g', 10, 'carbohidratos100g', 60, 'grasas100g', 12, 'porcion', jsonb_build_object('nombre', 'unidad', 'gramos', 40)))
  as a_barrita \gset
select (public.guardar_receta(:norte, jsonb_build_object('nombre', 'Tarta de prueba', 'porciones', 4, 'ingredientes',
  jsonb_build_array(jsonb_build_object('alimentoId', :arroz, 'gramos', 300),
                    jsonb_build_object('alimentoId', :'a_barrita', 'gramos', 80))))).id as r_tarta \gset
select public.agregar_a_comida(:norte, current_date, 'almuerzo', jsonb_build_object('recetaId', :'r_tarta', 'cantidadPorciones', 1));
select public.agregar_a_comida(:norte, current_date, 'merienda', '{"nombre": "Alfajor del kiosco", "kcal": 250}');
reset role;

insert into public.registro_agua (usuario_id, gimnasio_id, fecha_local, ml) values (:'centro', :norte, current_date, 500);
insert into public.pedido_autorizacion_tutor (usuario_id, gimnasio_id, via, email, token_hash, vence_en)
values (:'centro', :norte, 'email', 'tutora@ejemplo.test', repeat('b', 64), now() + interval '1 day');
insert into public.autorizacion_tutor (usuario_id, gimnasio_id, via, tutor_nombre, vinculo)
values (:'centro', :norte, 'email', 'Tutora de Prueba', 'madre');
insert into public.enlace_compartido (usuario_id, gimnasio_id, token_hash, desde, hasta, secciones, vence_en)
values (:'centro', :norte, repeat('c', 64), current_date - 1, current_date, '{entrenamientos}', now() + interval '7 days');
insert into public.invitacion_profesional (socio_id, gimnasio_id, email, token_hash, secciones, historial_desde, dias, vence_en)
values (:'centro', :norte, 'nutri.invitada@ejemplo.test', repeat('d', 64), '{comidas}', current_date - 10, 90, now() + interval '7 days');
insert into public.acceso_profesional (socio_id, gimnasio_id, profesional_id, secciones, historial_desde, vence_en)
values (:'centro', :norte, tests.id('profesional@ejemplo.test'), '{comidas}', current_date - 10, now() + interval '90 days');
insert into public.meta_nutricional (usuario_id, gimnasio_id, vigente_desde, kcal, proteinas_g, carbohidratos_g, grasas_g, objetivo)
values (:'centro', :norte, current_date, 2200, 150, 250, 70, 'mantener');
insert into public.comida_guardada (usuario_id, gimnasio_id, nombre, items) values (:'centro', :norte, 'Desayuno de siempre', jsonb_build_array(jsonb_build_object('alimentoId', :arroz, 'gramos', 100)));
insert into public.favorito_nutricion (usuario_id, gimnasio_id, alimento_id) values (:'centro', :norte, :arroz);
insert into public.carpeta_rutina (usuario_id, gimnasio_id, nombre) values (:'centro', :norte, 'Mis rutinas');
insert into public.ejercicio (ambito, usuario_id, gimnasio_id, nombre, equipamiento, musculo_primario, tipo)
values ('personal', :'centro', :norte, 'Curl en casa', 'mancuerna', 'biceps', 'peso_reps');
select id as e_centro from public.entrenamiento where usuario_id = :'centro' order by inicio limit 1 \gset
update public.entrenamiento set foto_path = :'centro' || '/' || :'e_centro' || '/foto.jpg' where id = :'e_centro';
-- C-27: una foto de comida con su análisis.
insert into public.foto_comida (id, usuario_id, gimnasio_id) values ('c2700000-0000-4000-8000-000000000601', :'centro', :norte);
insert into public.analisis_ia (foto_id, usuario_id, gimnasio_id, estado, dia_cadena)
values ('c2700000-0000-4000-8000-000000000601', :'centro', :norte, 'ok', current_date);
-- C-34: una medición con una zona propia y una foto de progreso.
insert into public.medida_corporal (id, usuario_id, gimnasio_id, fecha, peso_kg) values ('c3400000-0000-4000-8000-000000000601', :'centro', :norte, current_date, 70);
insert into public.zona_medida (id, usuario_id, gimnasio_id, nombre, nombre_norm, tipo) values ('c3400000-0000-4000-8000-000000000602', :'centro', :norte, 'Abdomen', 'abdomen', 'perimetro');
insert into public.valor_zona_medida (medida_id, zona_id, valor) values ('c3400000-0000-4000-8000-000000000601', 'c3400000-0000-4000-8000-000000000602', 90);
insert into public.foto_progreso (id, usuario_id, gimnasio_id, fecha, storage_path) values ('c3400000-0000-4000-8000-000000000603', :'centro', :norte, current_date, :'centro' || '/' || :norte || '/c3400000-0000-4000-8000-000000000603.jpg');
insert into public.comentario (entrenamiento_id, autor_id, texto) values (:'e_centro', :'elena', 'Muy bien');

-- socio.dos.cadenas: un entrenamiento y una comida en cada cadena.
select tests.como('socio.dos.cadenas@ejemplo.test');
select public.sync_entrenamiento(tests.pedido('e2500000-0000-4000-8000-000000000001', 1,
  jsonb_build_array(tests.ej('e2500000-0000-4000-8000-000000000101', :banca, 1,
    jsonb_build_array(tests.serie('e2500000-0000-4000-8000-000000000201', 1, 60, 8)))),
  '{"titulo": "Torso en Norte"}'));
select public.sync_entrenamiento(tests.pedido('e2500000-0000-4000-8000-000000000002', 1,
  jsonb_build_array(tests.ej('e2500000-0000-4000-8000-000000000102', :banca, 1,
    jsonb_build_array(tests.serie('e2500000-0000-4000-8000-000000000202', 1, 50, 8)))),
  jsonb_build_object('titulo', 'Torso en Sur', 'gimnasioId', :sur)));
select public.agregar_a_comida(:norte, current_date, 'cena', '{"nombre": "Cena en Norte", "kcal": 600}');
select public.agregar_a_comida(:sur, current_date, 'cena', '{"nombre": "Cena en Sur", "kcal": 500}');
reset role;

-- C-41: un desafío en el que participan él y otra persona, y dos logros suyos.
insert into public.desafio (id, gimnasio_id, titulo, tipo, objetivo, inicio, fin)
values ('e2500000-0000-4000-8000-000000000301', :norte, 'Desafío de prueba', 'cantidad_entrenamientos', 5, current_date, current_date + 20);
insert into public.participacion_desafio (desafio_id, usuario_id, gimnasio_id, alias_publico, progreso)
values ('e2500000-0000-4000-8000-000000000301', :'centro', :norte, 'La Topo', 3),
       ('e2500000-0000-4000-8000-000000000301', :'dos', :norte, 'Don Remo', 1);
insert into public.logro_usuario (usuario_id, gimnasio_id, logro)
values (:'centro', :norte, 'primer_entrenamiento'), (:'centro', :norte, 'sesiones_10')
on conflict do nothing;
-- C-43: un dispositivo, sus preferencias y un aviso del gimnasio (la notificación del comentario la crea el trigger).
insert into public.dispositivo_push (usuario_id, gimnasio_id, expo_token, plataforma)
values (:'centro', :norte, 'ExponentPushToken[prueba-centro-1]', 'android');
insert into public.preferencia_notificacion (usuario_id, gimnasio_id, resumen) values (:'centro', :norte, false);
insert into public.aviso (id, gimnasio_id, titulo, cuerpo, enviado_en, destinatarios)
values ('e2500000-0000-4000-8000-000000000401', :norte, 'Aviso de prueba', 'Texto', now(), 1);
insert into public.notificacion (usuario_id, gimnasio_id, tipo, aviso_id) values (:'centro', :norte, 'aviso', 'e2500000-0000-4000-8000-000000000401');

-- C-46: perfil social, una publicación, a quién sigue y a quién bloqueó.
-- C-55: su nutricionista y una dieta publicada.
insert into public.vinculo_nutricionista (socio_id, gimnasio_id, nutricionista_id) values (:'centro', :norte, :'elena');
insert into public.dieta (id, socio_id, gimnasio_id, nombre, estado, version, publicada_en)
values ('c5500000-0000-4000-8000-000000000601', :'centro', :norte, 'Plan', 'publicada', 1, now());
insert into public.dieta_item (dieta_id, dia, momento, orden, nombre) values ('c5500000-0000-4000-8000-000000000601', 1, 'cena', 1, 'Sopa');

select tests.id('socio.norte@ejemplo.test') as vecino \gset
insert into public.perfil_social (usuario_id, gimnasio_id, alias) values (:'centro', :norte, 'Titular'), (:'vecino', :norte, 'Vecino');
insert into public.seguimiento_social (gimnasio_id, seguidor_id, seguido_id) values (:norte, :'centro', :'vecino');
insert into public.bloqueo_social (gimnasio_id, bloqueador_id, bloqueado_id) values (:norte, :'centro', :'vecino');
insert into public.publicacion_social (usuario_id, gimnasio_id, tipo, logro, datos) values (:'centro', :norte, 'logro', 'primer_entrenamiento', '{}');

select tests.filas_titular(:'centro', :norte) as filas_centro \gset
select count(*) as ajenos_antes from public.entrenamiento where usuario_id <> :'centro' and usuario_id <> :'dos' \gset

-- -----------------------------------------------------------------------------
-- Funciones y permisos (D1)
-- -----------------------------------------------------------------------------
select has_function('public', 'exportar_datos_titular', array['uuid', 'uuid'], 'existe exportar_datos_titular');
select has_function('public', 'resumen_borrado_titular', array['uuid', 'uuid'], 'existe resumen_borrado_titular');
select has_function('public', 'borrar_datos_titular', array['uuid', 'uuid'], 'existe borrar_datos_titular');
select ok(has_function_privilege('service_role', 'public.borrar_datos_titular(uuid, uuid)', 'execute')
      and has_function_privilege('service_role', 'public.exportar_datos_titular(uuid, uuid)', 'execute')
      and has_function_privilege('service_role', 'public.resumen_borrado_titular(uuid, uuid)', 'execute'),
  'el servidor (service_role) puede ejecutarlas');
select ok(not has_function_privilege('authenticated', 'public.borrar_datos_titular(uuid, uuid)', 'execute')
      and not has_function_privilege('authenticated', 'public.exportar_datos_titular(uuid, uuid)', 'execute')
      and not has_function_privilege('authenticated', 'public.resumen_borrado_titular(uuid, uuid)', 'execute')
      and not has_function_privilege('anon', 'public.borrar_datos_titular(uuid, uuid)', 'execute')
      and not has_function_privilege('anon', 'public.exportar_datos_titular(uuid, uuid)', 'execute')
      and not has_function_privilege('anon', 'public.resumen_borrado_titular(uuid, uuid)', 'execute'),
  'ni un socio ni un pedido sin sesión pueden ejecutarlas');
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format('select public.borrar_datos_titular(%L, %L)', :'centro', :norte), '42501', null,
  'Llamada directa desde la app: rechazada');
reset role;

-- -----------------------------------------------------------------------------
-- Exportar (D1, spec "Exportar mis datos de la cadena")
-- -----------------------------------------------------------------------------
select public.exportar_datos_titular(:'centro', :norte) as exp_centro \gset

select is((:'exp_centro'::jsonb ->> 'version')::int, 1, 'el archivo lleva la versión del formato');
select is(:'exp_centro'::jsonb #>> '{cadena,nombre}', 'Cadena Norte', 'y la cadena');
select is(
  array(select k from jsonb_object_keys(:'exp_centro'::jsonb) k
         where k not in ('version', 'exportado_en', 'cadena') order by k),
  array['accesos_profesional', 'alimentos', 'analisis_ia', 'asignaciones_rutina', 'autorizaciones_tutor', 'bloqueados', 'carpetas_rutina', 'comentarios', 'comidas', 'comidas_guardadas',
        'consentimientos', 'dietas', 'dispositivos_push', 'ejercicios', 'ejercicios_de_entrenamiento', 'ejercicios_de_rutina', 'enlaces_compartidos', 'entrenamientos', 'favoritos_nutricion', 'fotos_comida', 'fotos_progreso',
        'ingredientes_receta', 'invitaciones_profesional', 'items_comida', 'items_dieta', 'logros', 'medidas_corporales', 'membresias', 'metas_nutricionales', 'notificaciones', 'participaciones_desafio', 'pedidos_autorizacion_tutor',
        'perfil_cadena', 'perfil_social', 'porciones_alimento', 'preferencias_notificacion', 'publicaciones_sociales', 'recetas', 'records', 'registros_agua', 'rutinas', 'series', 'siguiendo', 'valores_zona_medida', 'vinculos_nutricionista', 'zonas_medida'],
  'una clave por tabla del titular');
select is(
  array(select k from jsonb_each(:'exp_centro'::jsonb) e(k, v)
         where jsonb_typeof(v) = 'array' and jsonb_array_length(v) = 0 order by k),
  array[]::text[], 'con las filas de cada una');
select is(
  (select array_agg(distinct x #>> '{}') from jsonb_path_query(:'exp_centro'::jsonb, '$.*[*].usuario_id') x),
  array[:'centro'], 'nada de otras personas');
select is(jsonb_array_length(:'exp_centro'::jsonb -> 'comentarios'), 1, 'incluye el comentario de su entrenador');

-- Con el consentimiento de nutrición retirado, las comidas siguen en el archivo.
update public.consentimiento set retirado_en = now()
 where usuario_id = :'centro' and gimnasio_id = :norte and tipo = 'registro_nutricional';
select is(jsonb_array_length(public.exportar_datos_titular(:'centro', :norte) -> 'items_comida'), 2,
  'Consentimiento de nutrición retirado: el archivo incluye igual sus comidas');

select is(
  (select array_agg(x #>> '{}' order by 1) from jsonb_path_query(public.exportar_datos_titular(:'dos', :norte), '$.entrenamientos[*].titulo') x),
  array['Torso en Norte'], 'Socia de dos cadenas: el archivo de Norte no trae lo de Sur');
select is(
  (select array_agg(x #>> '{}' order by 1) from jsonb_path_query(public.exportar_datos_titular(:'dos', :norte), '$.items_comida[*].nombre') x),
  array['Cena en Norte'], 'ni sus comidas de Sur');

-- -----------------------------------------------------------------------------
-- Antes de borrar (D3, D5)
-- -----------------------------------------------------------------------------
select is(public.resumen_borrado_titular(:'centro', :norte),
  jsonb_build_object('personal', false, 'tieneDatos', true, 'otrasCadenas', 0,
                     'fotos', jsonb_build_array(:'centro' || '/' || :'e_centro' || '/foto.jpg'),
                     'fotosComida', jsonb_build_array(:'centro' || '/' || :norte || '/' || 'c2700000-0000-4000-8000-000000000601' || '.jpg'),
                     'fotosProgreso', jsonb_build_array(:'centro' || '/' || :norte || '/c3400000-0000-4000-8000-000000000603.jpg')),
  'Resumen: sin rol de personal, con datos, sin otras cadenas y las rutas de sus fotos');
select is(public.resumen_borrado_titular(:'dos', :norte) ->> 'otrasCadenas', '1', 'la socia de dos cadenas tiene otra');
select is(public.resumen_borrado_titular(tests.id('entrenador.dos@ejemplo.test'), :norte) ->> 'personal', 'true',
  'Entrenadora que también es socia: personal');
select is(public.resumen_borrado_titular(tests.id('superadmin@ejemplo.test'), :norte) ->> 'personal', 'true',
  'Superadmin: personal');
select is(public.resumen_borrado_titular(:'dos', 'b0000000-0000-4000-8000-0000000000ff') ->> 'tieneDatos', 'false',
  'Cadena donde no tiene nada: sin datos');

select throws_ok(format('select public.borrar_datos_titular(%L, %L)', tests.id('entrenador.dos@ejemplo.test'), :norte),
  'P0001', 'ROL_DE_PERSONAL', 'Borrar a alguien con rol de personal: rechazado');
select ok(tests.filas_titular(tests.id('entrenador.dos@ejemplo.test'), :norte) > 0, 'y no se borra nada');

-- -----------------------------------------------------------------------------
-- Borrar (D2, spec "Alcance del borrado")
-- -----------------------------------------------------------------------------
select ok(:filas_centro > 20, 'el socio tiene datos en muchas tablas antes de borrar');

-- La cadena suspendida no impide borrar (el derecho del titular no depende del servicio).
update public.gimnasio set estado = 'suspendido', suspendida_en = now() where id = :norte;
select lives_ok(format('select public.borrar_datos_titular(%L, %L)', :'centro', :norte),
  'Borrado completo, aunque la cadena esté suspendida');
select is(tests.filas_titular(:'centro', :norte), 0::bigint, 'no queda ninguna fila suya en la cadena');
select ok(exists (select 1 from public.perfil where id = :'centro'),
  'el perfil queda: lo borra Auth solo si no le quedan cadenas (D3)');
select is((select count(*) from public.entrenamiento where usuario_id <> :'centro' and usuario_id <> :'dos'),
  :ajenos_antes::bigint, 'los entrenamientos de los demás no cambian');
select lives_ok(format('select public.borrar_datos_titular(%L, %L)', :'centro', :norte),
  'repetirlo no rompe nada');

update public.gimnasio set estado = 'activo', suspendida_en = null where id = :norte;

select lives_ok(format('select public.borrar_datos_titular(%L, %L)', :'dos', :norte), 'Socia de dos cadenas: borra Norte');
select is(tests.filas_titular(:'dos', :norte), 0::bigint, 'no queda nada suyo en Norte');
select ok(tests.filas_titular(:'dos', :sur) >= 5, 'y en Sur sigue todo');

-- -----------------------------------------------------------------------------
-- Cobertura: ninguna tabla con datos de una persona queda afuera (D1)
-- -----------------------------------------------------------------------------
select is(
  array(select distinct c.table_name::text from information_schema.columns c
          join information_schema.tables t using (table_schema, table_name)
         where c.table_schema = 'public' and t.table_type = 'BASE TABLE'
           and c.column_name in ('usuario_id', 'socio_id', 'autor_id') order by 1),
  -- Si falla: sumá la tabla nueva a exportar_datos_titular y a borrar_datos_titular, o a la
  -- lista de excluidas con el motivo (intento_canje y consulta_codigo_barras no son de una cadena y no
  -- guardan nada del socio salvo cuándo consultó; las limpia un job diario y las borra Auth).
  array['acceso_profesional', 'alimento', 'analisis_ia', 'asignacion_rutina', 'autorizacion_tutor', 'carpeta_rutina', 'comentario', 'comida_guardada', 'consentimiento', 'consulta_codigo_barras', 'dieta', 'dispositivo_push',
        'ejercicio', 'enlace_compartido', 'entrenamiento', 'favorito_nutricion', 'foto_comida', 'foto_progreso', 'intento_canje', 'invitacion_profesional', 'logro_usuario', 'medida_corporal', 'membresia', 'meta_nutricional', 'notificacion', 'participacion_desafio', 'pedido_autorizacion_tutor', 'perfil_cadena', 'perfil_social', 'preferencia_notificacion', 'publicacion_social', 'receta',
        'record_personal', 'registro_agua', 'registro_comida', 'rutina', 'vinculo_nutricionista', 'zona_medida'],
  'Cobertura: todas las tablas con datos de una persona están contempladas');

-- -----------------------------------------------------------------------------
-- Bucket y limpieza programada (D4)
-- -----------------------------------------------------------------------------
select is((select public from storage.buckets where id = 'exportaciones'), false, 'Bucket "exportaciones" privado');
select is((select count(*) from cron.job where jobname = 'limpiar-exportaciones' and schedule = '0 * * * *'), 1::bigint,
  'Limpieza de exportaciones programada cada hora');

-- La clave de la limpieza es el secreto de Vault; sin secreto, ninguna clave vale.
select is(public.clave_limpieza_valida('clave-de-prueba'), false, 'Sin secreto en Vault, la clave no vale');
select vault.create_secret('clave-de-prueba', 'clave_limpieza');
select is(public.clave_limpieza_valida('clave-de-prueba'), true, 'La clave igual al secreto vale');
select is(public.clave_limpieza_valida('otra'), false, 'Otra clave no vale');
select is(public.clave_limpieza_valida(''), false, 'La clave vacía no vale');
select ok(not has_function_privilege('authenticated', 'public.clave_limpieza_valida(text)', 'execute'),
  'Solo el servidor compara la clave de limpieza');

-- Archivos vencidos: solo los de "exportaciones" con más de 24 horas.
insert into storage.objects (bucket_id, name, created_at) values
  ('exportaciones', 'prueba/vieja.json', now() - interval '25 hours'),
  ('exportaciones', 'prueba/nueva.json', now() - interval '23 hours'),
  ('fotos-entreno', 'prueba/vieja.jpg', now() - interval '25 hours');
select results_eq('select * from public.exportaciones_vencidas()', array['prueba/vieja.json'],
  'Vencidas: solo las exportaciones de más de 24 horas');
select ok(not has_function_privilege('authenticated', 'public.exportaciones_vencidas(integer)', 'execute'),
  'Solo el servidor lista las exportaciones vencidas');

select * from finish();
rollback;
