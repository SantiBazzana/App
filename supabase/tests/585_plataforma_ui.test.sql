-- C-44: specs plataforma-superadmin (IA, baja, estados, registro), catalogo-global y
-- auditoria-de-consentimientos.
begin;
\ir _helpers.psql

select plan(76);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set centro '''c0000000-0000-4000-8000-000000000001'''

-- -----------------------------------------------------------------------------
-- Acceso exclusivo del superadministrador: cada RPC nueva rechaza al resto
-- -----------------------------------------------------------------------------
create temporary table llamadas (descripcion text, sql text) on commit drop;
insert into llamadas values
  ('cambiar ia',          format($$ select public.admin_plataforma_cambiar_ia(%L, true) $$, :norte)),
  ('dar de baja',         format($$ select public.admin_plataforma_dar_de_baja_cadena(%L, 'cadena-norte') $$, :norte)),
  ('reactivar',           format($$ select public.admin_plataforma_reactivar_cadena(%L) $$, :norte)),
  ('guardar ejercicio',   $$ select public.admin_plataforma_guardar_ejercicio(null, '{"nombre":"X"}'::jsonb) $$),
  ('borrar ejercicio',    $$ select public.admin_plataforma_borrar_ejercicio(gen_random_uuid()) $$),
  ('guardar alimento',    $$ select public.admin_plataforma_guardar_alimento(null, '{"nombre":"X"}'::jsonb) $$),
  ('verificar alimento',  $$ select public.admin_plataforma_verificar_alimento(gen_random_uuid(), true) $$),
  ('borrar alimento',     $$ select public.admin_plataforma_borrar_alimento(gen_random_uuid()) $$),
  ('totales de consentimientos', $$ select * from public.admin_plataforma_consentimientos_resumen(null) $$),
  ('consentimientos de una persona', $$ select * from public.admin_plataforma_consentimientos_de('socio.centro@ejemplo.test') $$);
grant select on llamadas to authenticated, anon;

create or replace function pg_temp.rechazos(p_email text) returns setof text language plpgsql as $$
declare
  v record;
begin
  for v in select * from llamadas loop
    begin
      perform tests.como(p_email);
      execute v.sql;
      return next v.descripcion || ': sin error';
    exception when others then
      if sqlerrm <> 'SIN_PERMISO' then
        return next v.descripcion || ': ' || sqlerrm;
      end if;
    end;
  end loop;
  reset role;
end;
$$;

select is_empty($$ select * from pg_temp.rechazos('jefe.norte@ejemplo.test') $$, 'Jefe: SIN_PERMISO en cada RPC nueva');
select is_empty($$ select * from pg_temp.rechazos('admin.centro1@ejemplo.test') $$, 'Admin de sede: SIN_PERMISO en cada RPC nueva');
select is_empty($$ select * from pg_temp.rechazos('entrenador.centro@ejemplo.test') $$, 'Entrenador: SIN_PERMISO en cada RPC nueva');
select is_empty($$ select * from pg_temp.rechazos('socio.centro@ejemplo.test') $$, 'Socio: SIN_PERMISO en cada RPC nueva');
select tests.anonimo();
select throws_ok($$ select public.admin_plataforma_cambiar_ia('b0000000-0000-4000-8000-000000000001', true) $$,
  '42501', null, 'Sin sesión: no puede ejecutar la RPC');
reset role;

-- -----------------------------------------------------------------------------
-- Análisis con IA por cadena
-- -----------------------------------------------------------------------------
select tests.como('superadmin@ejemplo.test');
select public.admin_plataforma_crear_cadena('Cadena Con IA', 'cadena-con-ia', true) as con_ia \gset
select public.admin_plataforma_crear_cadena('Cadena Sin IA', 'cadena-sin-ia') as sin_ia \gset
select results_eq(
  format($$ select slug, ia_habilitada, estado::text from public.gimnasio where id in (%L, %L) order by slug $$, :'con_ia', :'sin_ia'),
  $$ values ('cadena-con-ia'::text, true, 'activo'::text), ('cadena-sin-ia', false, 'activo') $$,
  'Crear una cadena con y sin IA (sin IA por defecto)');
select lives_ok(format($$ select public.admin_plataforma_cambiar_ia(%L, true) $$, :'sin_ia'), 'Encender la IA');
select is((select ia_habilitada from public.gimnasio where id = :'sin_ia'), true, 'La cadena queda con IA');
select results_eq(
  format($$ select accion, detalle from public.accion_plataforma where gimnasio_id = %L order by id desc limit 1 $$, :'sin_ia'),
  $$ values ('cambiar_ia'::text, '{"de": false, "a": true}'::jsonb) $$,
  'El registro guarda el valor anterior y el nuevo');
select throws_ok(format($$ select public.admin_plataforma_cambiar_ia(%L, null) $$, :'sin_ia'),
  'P0001', 'DATOS_INVALIDOS', 'Valor vacío rechazado');
select throws_ok($$ select public.admin_plataforma_cambiar_ia(gen_random_uuid(), true) $$,
  'P0001', 'CADENA_INEXISTENTE', 'Cadena inexistente');
select hasnt_column('public', 'gimnasio', 'limite_ia_diario', 'La excepción por cadena ya no existe');
select results_eq(
  $$ select ia_habilitada from public.admin_plataforma_cadenas() where slug = 'cadena-con-ia' $$,
  $$ values (true) $$, 'La lista de cadenas informa la IA');

-- -----------------------------------------------------------------------------
-- Estados: suspender y reactivar solo entre activa y suspendida
-- -----------------------------------------------------------------------------
select lives_ok(format($$ select public.admin_plataforma_cambiar_estado_cadena(%L, 'suspendido') $$, :'sin_ia'), 'Suspender');
select lives_ok(format($$ select public.admin_plataforma_cambiar_estado_cadena(%L, 'activo') $$, :'sin_ia'), 'Reactivar una suspendida');
select throws_ok(format($$ select public.admin_plataforma_cambiar_estado_cadena(%L, 'baja') $$, :'sin_ia'),
  'P0001', 'ESTADO_INVALIDO', 'La baja no se hace con el cambio de estado común');

-- -----------------------------------------------------------------------------
-- Baja de una cadena
-- -----------------------------------------------------------------------------
reset role;
select count(*) as miembros_antes from public.membresia where gimnasio_id = :norte \gset
select count(*) as sedes_antes from public.sede where gimnasio_id = :norte \gset
select tests.como('superadmin@ejemplo.test');
select throws_ok(format($$ select public.admin_plataforma_dar_de_baja_cadena(%L, 'norte') $$, :norte),
  'P0001', 'CONFIRMACION_INVALIDA', 'Identificador distinto: rechazada');
select is((select estado::text from public.gimnasio where id = :norte), 'activo', 'La cadena no cambió');
select lives_ok(format($$ select public.admin_plataforma_dar_de_baja_cadena(%L, 'cadena-norte') $$, :norte), 'Dar de baja');
select is((select estado::text from public.gimnasio where id = :norte), 'baja', 'La cadena queda en baja');
select results_eq(
  format($$ select accion, detalle - 'avisos' from public.accion_plataforma where gimnasio_id = %L order by id desc limit 1 $$, :norte),
  $$ values ('dar_de_baja_cadena'::text, '{"de": "activo", "a": "baja"}'::jsonb) $$, 'La baja queda registrada');
select throws_ok(format($$ select public.admin_plataforma_dar_de_baja_cadena(%L, 'cadena-norte') $$, :norte),
  'P0001', 'ESTADO_INVALIDO', 'No se da de baja dos veces');
select throws_ok(format($$ select public.admin_plataforma_cambiar_estado_cadena(%L, 'activo') $$, :norte),
  'P0001', 'ESTADO_INVALIDO', 'Una cadena en baja no se reactiva con el cambio de estado común');

select tests.como('jefe.norte@ejemplo.test');
select throws_ok(format($$ select public.crear_sede(%L, 'Nueva', null, null) $$, :norte),
  'P0001', 'CADENA_SUSPENDIDA', 'Cadena en baja: el Jefe no escribe');
select tests.como('socio.centro@ejemplo.test');
select isnt_empty(format($$ select 1 from public.sede where gimnasio_id = %L $$, :norte), 'Cadena en baja: sus socios siguen leyendo');
reset role;
select is((select count(*) from public.membresia where gimnasio_id = :norte), :miembros_antes::bigint, 'No se borró ninguna membresía');
select is((select count(*) from public.sede where gimnasio_id = :norte), :sedes_antes::bigint, 'No se borró ninguna sede');

select tests.como('superadmin@ejemplo.test');
select throws_ok(format($$ select public.admin_plataforma_reactivar_cadena(%L) $$, :sur),
  'P0001', 'ESTADO_INVALIDO', 'Reactivar una cadena activa: rechazado');
select lives_ok(format($$ select public.admin_plataforma_reactivar_cadena(%L) $$, :norte), 'Reactivar una cadena en baja');
select is((select estado::text from public.gimnasio where id = :norte), 'activo', 'Vuelve a estar activa');
select results_eq(
  format($$ select accion from public.accion_plataforma where gimnasio_id = %L order by id desc limit 1 $$, :norte),
  $$ values ('reactivar_cadena'::text) $$, 'La reactivación queda registrada');
select tests.como('jefe.norte@ejemplo.test');
select lives_ok(format($$ select public.crear_sede(%L, 'Sede tras la baja', null, null) $$, :norte),
  'Reactivada: el Jefe vuelve a escribir');

-- -----------------------------------------------------------------------------
-- Ejercicios globales
-- -----------------------------------------------------------------------------
select tests.como('superadmin@ejemplo.test');
select public.admin_plataforma_guardar_ejercicio(null, jsonb_build_object(
  'nombre', 'Remo con barra T', 'equipamiento', 'barra', 'musculoPrimario', 'dorsales',
  'musculosSecundarios', jsonb_build_array('biceps'), 'tipo', 'peso_reps',
  'instrucciones', 'Torso inclinado.', 'erroresComunes', null)) as ej \gset
select results_eq(
  format($$ select ambito::text, gimnasio_id is null, usuario_id is null, clave is not null, editado_en_plataforma,
                   nombre, musculo_primario::text from public.ejercicio where id = %L $$, :'ej'),
  $$ values ('global'::text, true, true, true, true, 'Remo con barra T'::text, 'dorsales'::text) $$,
  'Crear un ejercicio global');
select throws_ok(
  $$ select public.admin_plataforma_guardar_ejercicio(null, '{"nombre":"remo con BARRA t","equipamiento":"barra","musculoPrimario":"dorsales","tipo":"peso_reps"}'::jsonb) $$,
  'P0001', 'NOMBRE_EN_USO', 'Nombre repetido sin distinguir acentos ni mayúsculas');
select throws_ok(
  $$ select public.admin_plataforma_guardar_ejercicio(null, '{"nombre":"","equipamiento":"barra","musculoPrimario":"dorsales","tipo":"peso_reps"}'::jsonb) $$,
  'P0001', 'DATOS_INVALIDOS', 'Nombre vacío');
select throws_ok(
  $$ select public.admin_plataforma_guardar_ejercicio(null, '{"nombre":"Raro","equipamiento":"barra","musculoPrimario":"dorsales","musculosSecundarios":["dorsales"],"tipo":"peso_reps"}'::jsonb) $$,
  'P0001', 'DATOS_INVALIDOS', 'El músculo primario no puede ser también secundario');
select throws_ok(
  $$ select public.admin_plataforma_guardar_ejercicio(null, '{"nombre":"Raro","equipamiento":"nave","musculoPrimario":"dorsales","tipo":"peso_reps"}'::jsonb) $$,
  'P0001', 'DATOS_INVALIDOS', 'Equipamiento inexistente');
select lives_ok(
  format($$ select public.admin_plataforma_guardar_ejercicio(%L, '{"nombre":"Remo en T","equipamiento":"barra","musculoPrimario":"dorsales","tipo":"peso_reps"}'::jsonb) $$, :'ej'),
  'Editar el ejercicio');
select is((select nombre from public.ejercicio where id = :'ej'), 'Remo en T', 'El cambio se guardó');
select is((select clave from public.ejercicio where id = :'ej'), 'remo-con-barra-t', 'La clave no cambia al editar el nombre');
select results_eq(
  format($$ select accion, detalle ? 'ejercicioId', detalle ? 'nombre' from public.accion_plataforma where accion = 'editar_ejercicio_global' order by id desc limit 1 $$),
  $$ values ('editar_ejercicio_global'::text, true, false) $$, 'Queda registrado con el identificador, sin el nombre');

-- Uno que viene de la biblioteca base y está en uso por una plantilla.
reset role;
insert into public.ejercicio (id, ambito, clave, nombre, equipamiento, musculo_primario, tipo)
values ('f0000000-0000-4000-8000-000000000001', 'global', 'press-prueba', 'Press de prueba', 'barra', 'pecho', 'peso_reps');
insert into public.rutina (id, propietario, nombre, es_plantilla, clave)
values ('f1000000-0000-4000-8000-000000000001', 'plataforma', 'Plantilla de prueba', true, 'plantilla-prueba');
insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, orden)
values ('f1000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 0);
select tests.como('superadmin@ejemplo.test');
select throws_ok(
  $$ select public.admin_plataforma_guardar_ejercicio('f0000000-0000-4000-8000-000000000001', '{"nombre":"Press de prueba","equipamiento":"barra","musculoPrimario":"pecho","tipo":"duracion"}'::jsonb) $$,
  'P0001', 'TIPO_EN_USO', 'No se cambia el tipo de un ejercicio que ya se usa');
select lives_ok(
  $$ select public.admin_plataforma_guardar_ejercicio('f0000000-0000-4000-8000-000000000001', '{"nombre":"Press de prueba 2","equipamiento":"barra","musculoPrimario":"pecho","tipo":"peso_reps"}'::jsonb) $$,
  'Editar lo que se puede de uno en uso');
select is((select editado_en_plataforma from public.ejercicio where id = 'f0000000-0000-4000-8000-000000000001'), true,
  'Editar uno de la biblioteca base lo marca');

-- El importador respeta lo editado
reset role;
select is(
  (public.importar_ejercicios('[{"clave":"press-prueba","nombre":"Press importado","equipamiento":"barra","musculoPrimario":"pecho","musculosSecundarios":[],"tipo":"peso_reps"}]'::jsonb)) -> 'omitidos',
  '["press-prueba"]'::jsonb, 'El importador omite lo editado en la plataforma');
select is((select nombre from public.ejercicio where id = 'f0000000-0000-4000-8000-000000000001'), 'Press de prueba 2',
  'Y no lo pisa');
insert into public.ejercicio (id, ambito, clave, nombre, equipamiento, musculo_primario, tipo)
values ('f0000000-0000-4000-8000-000000000002', 'global', 'sentadilla-prueba', 'Sentadilla de prueba', 'barra', 'cuadriceps', 'peso_reps');
select is(
  (public.importar_ejercicios('[{"clave":"sentadilla-prueba","nombre":"Sentadilla importada","equipamiento":"barra","musculoPrimario":"cuadriceps","musculosSecundarios":[],"tipo":"peso_reps"}]'::jsonb)) -> 'actualizados',
  '1'::jsonb, 'Lo que nadie editó se sigue actualizando');

-- Borrado lógico
select tests.como('superadmin@ejemplo.test');
select lives_ok(format($$ select public.admin_plataforma_borrar_ejercicio(%L) $$, 'f0000000-0000-4000-8000-000000000001'), 'Borrar un ejercicio en uso');
select isnt((select borrado_en from public.ejercicio where id = 'f0000000-0000-4000-8000-000000000001'), null, 'Borrado lógico');
select isnt_empty($$ select 1 from public.ejercicio_de_rutina where ejercicio_id = 'f0000000-0000-4000-8000-000000000001' $$,
  'La plantilla que lo usa lo conserva');
select throws_ok($$ select public.admin_plataforma_borrar_ejercicio('f0000000-0000-4000-8000-000000000001') $$,
  'P0001', 'EJERCICIO_INEXISTENTE', 'Borrar dos veces');
select tests.como('socio.centro@ejemplo.test');
select is_empty($$ select 1 from public.buscar_ejercicios('b0000000-0000-4000-8000-000000000001', 'press de prueba') $$,
  'Ya no se ofrece en la búsqueda');

-- -----------------------------------------------------------------------------
-- Alimentos globales
-- -----------------------------------------------------------------------------
select tests.como('superadmin@ejemplo.test');
select public.admin_plataforma_guardar_alimento(null, jsonb_build_object(
  'nombre', 'Milanesa de pollo, frita', 'categoria', 'carnes', 'kcal', 262, 'proteinas', 19,
  'carbohidratos', 14, 'grasas', 15, 'sinonimos', jsonb_build_array('milanesa'),
  'porciones', jsonb_build_array(jsonb_build_object('nombre', '1 milanesa mediana', 'gramos', 120)))) as al \gset
select results_eq(
  format($$ select ambito::text, fuente::text, verificado, editado_en_plataforma, usuario_id is null, gimnasio_id is null
              from public.alimento where id = %L $$, :'al'),
  $$ values ('global'::text, 'plataforma'::text, false, true, true, true) $$, 'Crear un alimento global');
select is((select count(*) from public.porcion_alimento where alimento_id = :'al'), 1::bigint, 'Con su porción');
select throws_ok(
  $$ select public.admin_plataforma_guardar_alimento(null, '{"nombre":"Veneno","categoria":"otros","kcal":1200,"proteinas":1,"carbohidratos":1,"grasas":1}'::jsonb) $$,
  'P0001', 'DATOS_INVALIDOS', '1200 kcal por 100 g: fuera de rango');
select throws_ok(
  $$ select public.admin_plataforma_guardar_alimento(null, '{"nombre":"Raro","categoria":"inexistente","kcal":10,"proteinas":1,"carbohidratos":1,"grasas":1}'::jsonb) $$,
  'P0001', 'DATOS_INVALIDOS', 'Categoría inexistente');
select lives_ok(
  format($$ select public.admin_plataforma_guardar_alimento(%L, jsonb_build_object(
    'nombre', 'Milanesa de pollo, frita', 'categoria', 'carnes', 'kcal', 270, 'proteinas', 22,
    'carbohidratos', 14, 'grasas', 15,
    'porciones', jsonb_build_array(jsonb_build_object('nombre', '1 milanesa mediana', 'gramos', 130),
                                    jsonb_build_object('nombre', '1 milanesa grande', 'gramos', 180)))) $$, :'al'),
  'Editar macros y porciones');
select results_eq(
  format($$ select kcal_100g::int, proteinas_100g::int from public.alimento where id = %L $$, :'al'),
  $$ values (270, 22) $$, 'Macros nuevos');
select is((select count(*) from public.porcion_alimento where alimento_id = :'al'), 2::bigint, 'Porciones sincronizadas');
select lives_ok(format($$ select public.admin_plataforma_verificar_alimento(%L, true) $$, :'al'), 'Verificar');
select is((select verificado from public.alimento where id = :'al'), true, 'Queda verificado');

-- El importador respeta lo editado
reset role;
insert into public.alimento (id, ambito, nombre, categoria, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente, fuente_ref)
values ('f2000000-0000-4000-8000-000000000001', 'global', 'Arroz de prueba', 'cereales_y_derivados', 130, 2.7, 28, 0.3, 'usda', 'prueba-1'),
       ('f2000000-0000-4000-8000-000000000002', 'global', 'Lenteja de prueba', 'legumbres', 116, 9, 20, 0.4, 'usda', 'prueba-2');
select tests.como('superadmin@ejemplo.test');
select public.admin_plataforma_guardar_alimento('f2000000-0000-4000-8000-000000000001', '{"nombre":"Arroz de prueba (corregido)","categoria":"cereales_y_derivados","kcal":131,"proteinas":2.7,"carbohidratos":28,"grasas":0.3}'::jsonb);
reset role;
select results_eq(
  $$ select (r -> 'omitidos'), (r -> 'actualizados') from (select public.importar_alimentos('[
       {"fuente":"usda","fuenteRef":"prueba-1","nombre":"Arroz importado","categoria":"cereales_y_derivados","sinonimos":[],"kcal":130,"proteinas":2.7,"carbohidratos":28,"grasas":0.3},
       {"fuente":"usda","fuenteRef":"prueba-2","nombre":"Lenteja importada","categoria":"legumbres","sinonimos":[],"kcal":116,"proteinas":9,"carbohidratos":20,"grasas":0.4}]'::jsonb) as r) x $$,
  $$ values ('["prueba-1"]'::jsonb, '1'::jsonb) $$, 'El importador omite lo editado y actualiza el resto');
select is((select nombre from public.alimento where id = 'f2000000-0000-4000-8000-000000000001'), 'Arroz de prueba (corregido)',
  'Lo editado conserva el nombre corregido');

-- Borrado lógico
select tests.como('superadmin@ejemplo.test');
select lives_ok(format($$ select public.admin_plataforma_borrar_alimento(%L) $$, :'al'), 'Borrar un alimento');
select isnt((select borrado_en from public.alimento where id = :'al'), null, 'Borrado lógico');
select throws_ok(format($$ select public.admin_plataforma_borrar_alimento(%L) $$, :'al'),
  'P0001', 'ALIMENTO_INEXISTENTE', 'Borrar dos veces');
select tests.como('socio.norte@ejemplo.test');
select is_empty(
  format($$ select 1 from public.buscar_alimentos(%L, 'milanesa de pollo') $$, :norte), 'Ya no se ofrece en la búsqueda');

-- -----------------------------------------------------------------------------
-- Consentimientos
-- -----------------------------------------------------------------------------
reset role;
delete from public.consentimiento;
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto, otorgado_en, retirado_en, ip, user_agent)
values
  (tests.id('socio.centro@ejemplo.test'), :norte, 'terminos', '2', '2026-12-03 10:12+00', null, '192.0.2.14', 'App Android 1.4'),
  (tests.id('socio.centro@ejemplo.test'), :norte, 'fotos_ia', '1', '2026-12-04 18:40+00', '2026-12-09 08:05+00', '192.0.2.14', 'App Android 1.4'),
  (tests.id('socio.norte@ejemplo.test'),  :norte, 'terminos', '2', '2026-12-03 11:00+00', null, '192.0.2.20', 'App iOS 1.4'),
  (tests.id('socio.sur@ejemplo.test'),    :sur,   'terminos', '1', '2026-12-03 12:00+00', null, '192.0.2.30', 'App Android 1.3');
select tests.como('superadmin@ejemplo.test');
select results_eq(
  format($$ select tipo::text, version_texto, vigentes::int, retirados::int
              from public.admin_plataforma_consentimientos_resumen(%L) order by tipo, version_texto $$, :norte),
  $$ values ('fotos_ia'::text, '1'::text, 0, 1), ('terminos', '2', 2, 0) $$,
  'Totales por tipo y versión de una cadena');
select results_eq(
  $$ select count(*)::int, sum(vigentes)::int from public.admin_plataforma_consentimientos_resumen(null) $$,
  $$ values (3, 3) $$, 'Sin cadena: todas, con la cadena en cada fila');
select results_eq(
  $$ select cadena, tipo::text, version_texto, ip, user_agent, retirado_en is not null
       from public.admin_plataforma_consentimientos_de('  SOCIO.Centro@ejemplo.test ') order by tipo $$,
  $$ values ('Cadena Norte'::text, 'fotos_ia'::text, '1'::text, '192.0.2.14'::text, 'App Android 1.4'::text, true),
            ('Cadena Norte', 'terminos', '2', '192.0.2.14', 'App Android 1.4', false) $$,
  'Historial de una persona por email, con IP y navegador');
select results_eq(
  $$ select accion, detalle from public.accion_plataforma where accion = 'consultar_consentimientos' order by id desc limit 1 $$,
  $$ values ('consultar_consentimientos'::text, '{"resultados": 2}'::jsonb) $$,
  'La búsqueda queda registrada con la cantidad de resultados');
select is_empty($$ select * from public.admin_plataforma_consentimientos_de('nadie@ejemplo.test') $$,
  'Email sin cuenta: lista vacía');
select results_eq(
  $$ select detalle from public.accion_plataforma where accion = 'consultar_consentimientos' order by id desc limit 1 $$,
  $$ values ('{"resultados": 0}'::jsonb) $$, 'También se registra');
select is_empty(
  $$ select 1 from public.accion_plataforma where detalle::text ~* '@|ejemplo' $$, 'El registro no guarda emails');
select throws_ok($$ update public.consentimiento set retirado_en = now() $$, '42501', null,
  'Nadie modifica un consentimiento, ni el superadmin');
select throws_ok($$ delete from public.consentimiento $$, '42501', null, 'Ni lo borra');

select * from finish();
rollback;
