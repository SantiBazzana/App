-- C-55b: specs dieta-al-diario.
begin;
\ir _helpers.psql
\ir _nutri.psql
select no_plan();

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.menor@ejemplo.test') as menor \gset
select tests.sumar_nutri('nutri.centro@ejemplo.test', :norte, :centro_sede);
select extract(isodow from privado.dia_cadena(:norte))::int as hoy_dia \gset
select privado.dia_cadena(:norte) as hoy \gset
select (:hoy_dia % 7) + 1 as otro_dia \gset

insert into public.alimento (id, ambito, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente)
values ('f7200000-0000-4000-8000-000000000001', 'global', 'Pollo de prueba', 165, 31, 0, 3.6, 'plataforma'),
       ('f7200000-0000-4000-8000-000000000002', 'global', 'Arroz de prueba', 123, 2.7, 25, 1, 'plataforma');
insert into public.porcion_alimento (id, alimento_id, nombre, gramos)
values ('f7200000-0000-4000-8000-000000000003', 'f7200000-0000-4000-8000-000000000001', 'filete', 90);

create function tests.dieta_del_dia(p_dia int, p_otro int) returns jsonb language sql as $$
  select jsonb_build_object('nombre', 'Plan de prueba', 'items', jsonb_build_array(
    jsonb_build_object('dia', p_dia, 'momento', 'almuerzo', 'alimentoId', 'f7200000-0000-4000-8000-000000000001',
                       'porcionId', 'f7200000-0000-4000-8000-000000000003', 'cantidadPorciones', 2),
    jsonb_build_object('dia', p_dia, 'momento', 'almuerzo', 'alimentoId', 'f7200000-0000-4000-8000-000000000002', 'gramos', 200),
    jsonb_build_object('dia', p_dia, 'momento', 'almuerzo', 'nombre', 'Ensalada', 'cantidadTexto', 'a gusto'),
    jsonb_build_object('dia', p_dia, 'momento', 'merienda', 'nombre', 'Fruta a elección'),
    jsonb_build_object('dia', p_otro, 'momento', 'cena', 'alimentoId', 'f7200000-0000-4000-8000-000000000002', 'gramos', 100))) $$;
grant execute on function tests.dieta_del_dia(int, int) to authenticated;

select tests.como('socio.centro@ejemplo.test');
select tests.elegir('nutri.centro@ejemplo.test');
select tests.como('nutri.centro@ejemplo.test');
select public.guardar_dieta(:norte, :'centro', tests.dieta_del_dia(:hoy_dia, :otro_dia), 0);
select public.publicar_dieta(:norte, :'centro', 1);

-- Se corrige el catálogo después de publicar: la carga usa los valores de la dieta.
reset role;
update public.alimento set kcal_100g = 900 where id = 'f7200000-0000-4000-8000-000000000001';

select tests.como('socio.centro@ejemplo.test');
select public.cargar_comida_de_dieta(:norte, :hoy_dia, 'almuerzo') as r \gset
select is(:'r'::jsonb ->> 'resultado', 'OK', 'Carga el almuerzo');
select is((:'r'::jsonb ->> 'cargados')::int, 2, 'los dos del catálogo');
select is(:'r'::jsonb -> 'salteados', '["Ensalada"]'::jsonb, 'y avisa lo que no se carga');
reset role;
select results_eq(format($$
  select i.nombre, i.gramos, i.kcal, i.origen::text, i.gramos_dieta, i.dieta_dia::int, r.fecha_local, r.momento::text
    from public.item_registro_comida i join public.registro_comida r on r.id = i.registro_id
   where r.usuario_id = %L order by i.nombre $$, :'centro'),
  format($$ values ('Arroz de prueba', 200.0::numeric(7,1), 246.0::numeric(7,1), 'dieta', 200.0::numeric(7,1), %s, %L::date, 'almuerzo'),
                  ('Pollo de prueba', 180.0::numeric(7,1), 297.0::numeric(7,1), 'dieta', 180.0::numeric(7,1), %s, %L::date, 'almuerzo') $$,
         :hoy_dia, :'hoy', :hoy_dia, :'hoy'),
  'Con los valores congelados de la dieta, en hoy y con origen dieta');

-- Carga repetida ------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select public.cargar_comida_de_dieta(:norte, :hoy_dia, 'almuerzo') as r2 \gset
select is(:'r2'::jsonb ->> 'resultado', 'YA_CARGADA', 'No la carga dos veces sin confirmar');
select is((select count(*) from public.item_registro_comida), 2::bigint, 'ni suma nada');
select public.cargar_comida_de_dieta(:norte, :hoy_dia, 'almuerzo', true) as r3 \gset
select is(:'r3'::jsonb ->> 'resultado', 'OK', 'Con confirmación sí');
select is((select count(*) from public.item_registro_comida), 4::bigint, 'y se suma');

-- Deshacer -------------------------------------------------------------------------
select throws_ok(format($$ select public.deshacer_carga_de_dieta(%L) $$, gen_random_uuid()), 'P0001', 'CARGA_NO_DISPONIBLE', 'Una carga que no existe');
select lives_ok(format($$ select public.deshacer_carga_de_dieta(%L) $$, :'r3'::jsonb ->> 'cargaId'), 'Deshace la segunda');
select is((select count(*) from public.item_registro_comida), 2::bigint, 'y queda la primera');
select tests.como('socio.norte@ejemplo.test');
select throws_ok(format($$ select public.deshacer_carga_de_dieta(%L) $$, :'r'::jsonb ->> 'cargaId'), 'P0001', 'CARGA_NO_DISPONIBLE', 'Otra socia no');

-- Otro día de la semana va a hoy ----------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select is(public.cargar_comida_de_dieta(:norte, :otro_dia, 'cena') ->> 'resultado', 'OK', 'Cena de otro día');
select is((select r.fecha_local from public.registro_comida r where r.momento = 'cena'), :'hoy'::date, 'queda en hoy');
select throws_ok(format($$ select public.cargar_comida_de_dieta('b0000000-0000-4000-8000-000000000001', %s, 'merienda') $$, :hoy_dia),
  'P0001', 'SIN_ITEMS', 'Una comida solo con ítems libres no carga nada');
select throws_ok($$ select public.cargar_comida_de_dieta('b0000000-0000-4000-8000-000000000001', 9, 'cena') $$, 'P0001', 'DATOS_INVALIDOS', 'Día inválido');

-- Editar: el origen se mantiene, los gramos cambian ----------------------------------
update public.item_registro_comida set gramos = 150 where nombre = 'Arroz de prueba' and dieta_dia = :hoy_dia;
select results_eq($$ select origen::text, gramos, gramos_dieta from public.item_registro_comida where nombre = 'Arroz de prueba' and dieta_dia is not null and gramos = 150 $$,
  $$ values ('dieta', 150.0::numeric(7,1), 200.0::numeric(7,1)) $$, 'Editado: se sabe que cambió');

-- La nutricionista ve la marca ------------------------------------------------------
select tests.como('nutri.centro@ejemplo.test');
select public.ficha_socio_nutricion(:norte, :'centro', 7) as f \gset
select is((select count(*) from jsonb_path_query(:'f'::jsonb, '$.comidas[*].items[*] ? (@.origen == "dieta" && @.conCambios == true)')), 1::bigint, 'Uno con cambios');
select ok((select count(*) from jsonb_path_query(:'f'::jsonb, '$.comidas[*].items[*] ? (@.origen == "dieta" && @.conCambios == false)')) > 0, 'y el resto tal cual');
select tests.como('socio.centro@ejemplo.test');

-- No se puede fabricar el origen dieta desde el teléfono -----------------------------
select (select id from public.registro_comida where momento = 'cena') as reg \gset
select throws_ok(format($$ insert into public.item_registro_comida (registro_id, origen, nombre, kcal) values (%L, 'dieta', 'Trucho', 1) $$, :'reg'),
  'P0001', 'DATOS_INVALIDOS', 'Insert directo con origen dieta no');
select throws_ok(format($$ insert into public.item_registro_comida (registro_id, origen, nombre, kcal, carga_id) values (%L, 'dieta', 'Trucho', 1, %L) $$, :'reg', gen_random_uuid()),
  '42501', null, 'ni con las columnas de carga');
insert into public.item_registro_comida (id, registro_id, origen, nombre, kcal) values ('f7200000-0000-4000-8000-000000000009', :'reg', 'rapida', 'Algo', 10);
select throws_ok($$ update public.item_registro_comida set origen = 'dieta' where id = 'f7200000-0000-4000-8000-000000000009' $$,
  'P0001', 'DATOS_INVALIDOS', 'ni cambiando el origen');

-- Quién puede ------------------------------------------------------------------------
select tests.como('socio.norte@ejemplo.test');
select public.otorgar_consentimiento(:norte, 'registro_nutricional', 'v1');
select throws_ok(format($$ select public.cargar_comida_de_dieta('b0000000-0000-4000-8000-000000000001', %s, 'almuerzo') $$, :hoy_dia),
  'P0001', 'SIN_DIETA', 'Sin dieta publicada propia');
select tests.como('nutri.centro@ejemplo.test');
select throws_ok(format($$ select public.cargar_comida_de_dieta('b0000000-0000-4000-8000-000000000001', %s, 'almuerzo') $$, :hoy_dia),
  'P0001', 'NO_ES_MIEMBRO', 'La nutricionista no carga por el socio');
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ select public.cargar_comida_de_dieta('b0000000-0000-4000-8000-000000000002', %s, 'almuerzo') $$, :hoy_dia),
  'P0001', 'NO_ES_MIEMBRO', 'En otra cadena no');

-- Sin seguimiento se puede; sin consentimiento de nutrición no ------------------------
select public.retirar_consentimiento(:norte, 'compartir_nutricionista');
select is(public.cargar_comida_de_dieta(:norte, :hoy_dia, 'almuerzo', true) ->> 'resultado', 'OK', 'La dieta sin seguimiento se carga');
select public.retirar_consentimiento(:norte, 'registro_nutricional');
select throws_ok(format($$ select public.cargar_comida_de_dieta('b0000000-0000-4000-8000-000000000001', %s, 'almuerzo', true) $$, :hoy_dia),
  'P0001', 'SIN_CONSENTIMIENTO', 'Sin registro nutricional no');

select * from finish();
rollback;
