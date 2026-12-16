-- C-29: spec foto-del-plato-en-la-app — confirmar, descartar, fotos por revisar y bandeja.
-- El socio confirma una foto propia ya analizada: los ítems nacen con origen `ia` solo por esta vía,
-- la foto queda vinculada a la comida y descartar no devuelve la cuota.
begin;
\ir _helpers.psql

select plan(31);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set f1 '''c2900000-0000-4000-8000-000000000001'''
\set f2 '''c2900000-0000-4000-8000-000000000002'''
\set f3 '''c2900000-0000-4000-8000-000000000003'''
\set f4 '''c2900000-0000-4000-8000-000000000004'''
\set a1 '''c2900000-0000-4000-8000-000000000101'''
\set a2 '''c2900000-0000-4000-8000-000000000102'''
\set a3 '''c2900000-0000-4000-8000-000000000103'''
\set pan '''c2900000-0000-4000-8000-000000000201'''

select tests.id('socio.centro@ejemplo.test') as centro \gset

update public.gimnasio set ia_habilitada = true where id = :norte;
delete from public.consentimiento where tipo in ('registro_nutricional', 'fotos_ia') and usuario_id = :'centro';
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'centro', :norte, 'registro_nutricional', 'v-test'), (:'centro', :norte, 'fotos_ia', 'v-test');
delete from public.foto_comida where usuario_id = :'centro';
delete from public.registro_comida where usuario_id = :'centro';
insert into public.alimento (id, ambito, nombre, categoria, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente)
select :pan, 'global', 'Pan de prueba C29', a.categoria, 200, 10, 40, 2, 'plataforma' from public.alimento a limit 1;

-- -----------------------------------------------------------------------------
-- Permisos
-- -----------------------------------------------------------------------------
select ok(has_function_privilege('authenticated', 'public.confirmar_comida_ia(uuid, date, public.momento_comida, jsonb)', 'execute')
      and has_function_privilege('authenticated', 'public.descartar_foto_comida(uuid)', 'execute')
      and has_function_privilege('authenticated', 'public.fotos_por_revisar(uuid)', 'execute'),
  'el socio con sesión usa las tres funciones');
select ok(not has_function_privilege('anon', 'public.confirmar_comida_ia(uuid, date, public.momento_comida, jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.descartar_foto_comida(uuid)', 'execute')
      and not has_function_privilege('anon', 'public.fotos_por_revisar(uuid)', 'execute'),
  'sin sesión no');

-- -----------------------------------------------------------------------------
-- La foto guarda a qué día y momento iba
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select lives_ok(format(
  $$ insert into public.foto_comida (id, gimnasio_id, fecha_local, momento)
     values (%L, %L, current_date, 'almuerzo'), (%L, %L, current_date, 'almuerzo'),
            (%L, %L, current_date, 'cena'), (%L, %L, current_date, 'merienda') $$,
  :f1, :norte, :f2, :norte, :f3, :norte, :f4, :norte),
  'el socio registra la foto con día y momento');
reset role;
-- El día de la cuota es el de la cadena, no el de UTC: de 21 a 24 h de Argentina difieren.
insert into public.analisis_ia (id, foto_id, usuario_id, gimnasio_id, estado, respuesta_json, intentos, dia_cadena)
values (:a1, :f1, :'centro', :norte, 'ok', '{"version":1}', 1, privado.dia_cadena(:norte)),
       (:a2, :f2, :'centro', :norte, 'ok', '{"version":1}', 1, privado.dia_cadena(:norte)),
       (:a3, :f3, :'centro', :norte, 'reintentando', null, 1, privado.dia_cadena(:norte));
update public.analisis_ia set proximo_intento_en = now() where id = :a3;

-- -----------------------------------------------------------------------------
-- Fotos por revisar: sin confirmar, de las últimas 24 h, analizando o listas
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select set_eq(format($$ select foto_id, estado from public.fotos_por_revisar(%L) $$, :norte),
  format($$ values (%L::uuid, 'ok'), (%L::uuid, 'ok'), (%L::uuid, 'reintentando') $$, :f1, :f2, :f3),
  'lista las analizadas y las que siguen en la cola; no la que no tiene análisis');
reset role;
update public.foto_comida set creado_en = now() - interval '25 hours' where id = :f2;
select tests.como('socio.centro@ejemplo.test');
select is((select count(*) from public.fotos_por_revisar(:norte) where foto_id = :f2), 0::bigint,
  'una de hace más de 24 h no aparece');
reset role;
update public.foto_comida set creado_en = now() where id = :f2;
select tests.como('socio.norte@ejemplo.test');
select is((select count(*) from public.fotos_por_revisar(:norte)), 0::bigint, 'otro socio no ve ninguna');

-- -----------------------------------------------------------------------------
-- Confirmar: rechazos
-- -----------------------------------------------------------------------------
select throws_ok(format(
  $$ select public.confirmar_comida_ia(%L, current_date, 'almuerzo', '[{"alimentoId":"%s","gramos":60}]') $$,
  :f1, 'c2900000-0000-4000-8000-000000000201'),
  'P0001', 'FOTO_AJENA', 'la foto de otro socio no se puede confirmar');

select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ select public.confirmar_comida_ia(%L, current_date, 'cena', '[{"alimentoId":"%s","gramos":60}]') $$,
  :f3, 'c2900000-0000-4000-8000-000000000201'),
  'P0001', 'ANALISIS_NO_LISTO', 'con el análisis en la cola no se confirma');
select throws_ok(format($$ select public.confirmar_comida_ia(%L, current_date, 'almuerzo', '[]') $$, :f1),
  'P0001', 'DATOS_INVALIDOS', 'sin ítems no se guarda nada');
select throws_ok(format($$ select public.confirmar_comida_ia(%L, current_date, 'almuerzo', '[{"nombre":"Salsa","gramos":30,"kcal":22}]') $$, :f1),
  'P0001', 'DATOS_INVALIDOS', 'un estimado sin confianza se rechaza');
select throws_ok(format(
  $$ select public.confirmar_comida_ia(%L, current_date, 'almuerzo',
       '[{"alimentoId":"%s","gramos":60},{"alimentoId":"00000000-0000-4000-8000-000000000999","gramos":10}]') $$,
  :f1, 'c2900000-0000-4000-8000-000000000201'),
  'P0001', 'ALIMENTO_NO_PERMITIDO', 'un alimento que no puede usar frena todo');
select is((select count(*) from public.registro_comida where usuario_id = :'centro'), 0::bigint, 'nada quedó a medias');

reset role;
delete from public.consentimiento where usuario_id = :'centro' and tipo = 'registro_nutricional';
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ select public.confirmar_comida_ia(%L, current_date, 'almuerzo', '[{"alimentoId":"%s","gramos":60}]') $$,
  :f1, 'c2900000-0000-4000-8000-000000000201'),
  'P0001', 'SIN_ACCESO_NUTRICION', 'sin consentimiento de nutrición no se confirma');
reset role;
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'centro', :norte, 'registro_nutricional', 'v-test');

-- -----------------------------------------------------------------------------
-- Confirmar: feliz
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select public.confirmar_comida_ia(:f1, current_date, 'almuerzo', format(
  '[{"alimentoId":"%s","gramos":60,"confianza":0.9},
    {"nombre":"Salsa de la casa","gramos":30,"kcal":22,"proteinas":0.5,"carbohidratos":2,"grasas":1.4,"confianza":0.55},
    {"alimentoId":"%s","gramos":30}]',
  'c2900000-0000-4000-8000-000000000201', 'c2900000-0000-4000-8000-000000000201')::jsonb) as r1 \gset
select is((:'r1'::jsonb) ->> 'fotoVinculada', 'true', 'vincula la foto');
select results_eq(
  $$ select i.origen::text, i.nombre, i.kcal, i.gramos, i.confianza_ia from public.item_registro_comida i
      join public.registro_comida r on r.id = i.registro_id
     where r.momento = 'almuerzo' and r.usuario_id = tests.id('socio.centro@ejemplo.test')
     order by i.kcal desc $$,
  $$ values ('ia', 'Pan de prueba C29', 120.0, 60.0, 0.90),
            ('manual', 'Pan de prueba C29', 60.0, 30.0, null::numeric),
            ('ia', 'Salsa de la casa', 22.0, 30.0, 0.55) $$,
  'los de la base salen con los valores de la base; los sumados a mano quedan manual');
select is((select registro_id from public.foto_comida where id = :f1), ((:'r1'::jsonb) ->> 'registroId')::uuid,
  'la foto apunta a la comida');
select throws_ok(format($$ select public.confirmar_comida_ia(%L, current_date, 'almuerzo', '[{"alimentoId":"%s","gramos":60}]') $$,
  :f1, 'c2900000-0000-4000-8000-000000000201'),
  'P0001', 'FOTO_NO_DISPONIBLE', 'confirmar dos veces no duplica');

-- El momento ya tiene foto: se suman los ítems y la nueva queda descartada.
select public.confirmar_comida_ia(:f2, current_date, 'almuerzo',
  format('[{"alimentoId":"%s","gramos":10,"confianza":0.7}]', 'c2900000-0000-4000-8000-000000000201')::jsonb) as r2 \gset
select is((:'r2'::jsonb) ->> 'fotoVinculada', 'false', 'no vincula una segunda foto');
select is((:'r2'::jsonb) ->> 'registroId', (:'r1'::jsonb) ->> 'registroId', 'usa la misma comida');
select is((select count(*) from public.item_registro_comida where registro_id = ((:'r1'::jsonb) ->> 'registroId')::uuid),
  4::bigint, 'los ítems se suman');
select ok((select descartada_en is not null and registro_id is null from public.foto_comida where id = :f2),
  'la segunda foto queda descartada');
select is((:'r2'::jsonb) ->> 'archivoABorrar',
  (select storage_path from public.foto_comida where id = :f2), 'devuelve el archivo que la app tiene que borrar');

-- -----------------------------------------------------------------------------
-- Descartar: no borra la fila ni devuelve la cuota
-- -----------------------------------------------------------------------------
select is((select usados from public.mi_cuota_ia(:norte)), 3, 'tres análisis usados hoy');
select is(public.descartar_foto_comida(:f3),
  (select storage_path from public.foto_comida where id = :f3), 'devuelve el archivo a borrar');
select is((select usados from public.mi_cuota_ia(:norte)), 3, 'descartar no devuelve el lugar');
select is((select count(*) from public.fotos_por_revisar(:norte)), 0::bigint, 'la descartada sale de por revisar');
select tests.como('socio.norte@ejemplo.test');
select throws_ok(format($$ select public.descartar_foto_comida(%L) $$, :f4), 'P0001', 'FOTO_AJENA',
  'no se descarta la foto de otro');
select throws_ok(format($$ update public.foto_comida set descartada_en = null where id = %L $$, :f3), '42501', null,
  'el teléfono no puede des-descartar');

-- -----------------------------------------------------------------------------
-- Bandeja: el análisis terminado aparece, con su id y si salió bien
-- -----------------------------------------------------------------------------
reset role;
insert into public.notificacion (usuario_id, gimnasio_id, tipo, analisis_id, push_estado)
values (:'centro', :norte, 'analisis_ia', :a1, 'omitida');
select tests.como('socio.centro@ejemplo.test');
select results_eq(format($$ select analisis_id, analisis_ok from public.mis_notificaciones(%L) where tipo = 'analisis_ia' $$, :norte),
  format($$ values (%L::uuid, true) $$, :a1), 'mis_notificaciones trae el análisis');
select ok(public.notificaciones_sin_leer(:norte) >= 1, 'y lo cuenta como no leído');
select tests.como('socio.norte@ejemplo.test');
select is_empty(format($$ select 1 from public.mis_notificaciones(%L) where analisis_id = %L $$, :norte, :a1),
  'otro socio no lo ve');

select * from finish();
rollback;
