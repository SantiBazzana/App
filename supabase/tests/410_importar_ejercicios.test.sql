-- C-10: spec importacion-de-ejercicios — design D3.
-- La biblioteca global y las plantillas generales las carga solo la service role, de forma idempotente
-- por clave: no revive lo que dio de baja el superadmin, no toca la foto ni cambia el tipo de un ejercicio
-- existente, y las copias de los socios no cambian.
begin;
\ir _helpers.psql

select plan(38);

create function tests.como_servicio() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  perform set_config('role', 'service_role', true);
end;
$$;
grant usage on schema tests to service_role;
grant execute on all functions in schema tests to anon, authenticated, service_role;

-- Un ejercicio a importar.
create function tests.ej(p_clave text, p_nombre text, p_tipo text default 'peso_reps',
                         p_instrucciones text default 'Hacelo con control.') returns jsonb
language sql as $$
  select jsonb_build_object(
    'clave', p_clave, 'nombre', p_nombre, 'equipamiento', 'mancuerna', 'musculoPrimario', 'hombros',
    'musculosSecundarios', jsonb_build_array('triceps'), 'tipo', p_tipo,
    'instrucciones', p_instrucciones, 'erroresComunes', 'Arquear la espalda.');
$$;

create function tests.press_de_banca() returns jsonb language sql as $$
  select jsonb_build_object(
    'clave', 'press-de-banca', 'nombre', 'Press de banca', 'equipamiento', 'barra', 'musculoPrimario', 'pecho',
    'musculosSecundarios', jsonb_build_array('triceps', 'hombros'), 'tipo', 'peso_reps',
    'instrucciones', 'Acostate en el banco, bajá la barra hasta el pecho y empujá hasta estirar los brazos.',
    'erroresComunes', 'Rebotar la barra en el pecho.');
$$;

create function tests.global(p_clave text) returns public.ejercicio language sql security definer as $$
  select * from public.ejercicio where clave = p_clave;
$$;
grant execute on function tests.global(text) to service_role;

\set lote '''[{"clave":"x"}]'''

-- -----------------------------------------------------------------------------
-- Solo la service role carga
-- -----------------------------------------------------------------------------
select has_function('public', 'importar_ejercicios', array['jsonb'], 'existe importar_ejercicios(jsonb)');
select has_function('public', 'importar_plantillas', array['jsonb'], 'existe importar_plantillas(jsonb)');
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format('select public.importar_ejercicios(%L::jsonb)', :lote), '42501', null, 'un socio no puede cargar ejercicios');
select tests.como('superadmin@ejemplo.test');
select throws_ok(format('select public.importar_ejercicios(%L::jsonb)', :lote), '42501', null, 'el superadmin tampoco');
select throws_ok(format('select public.importar_plantillas(%L::jsonb)', :lote), '42501', null, 'ni carga plantillas');
select tests.anonimo();
select throws_ok(format('select public.importar_plantillas(%L::jsonb)', :lote), '42501', null, 'un anónimo tampoco');

-- -----------------------------------------------------------------------------
-- Ejercicios
-- -----------------------------------------------------------------------------
select tests.como_servicio();
select throws_ok($$ select public.importar_ejercicios('{}') $$, 'P0001', 'LOTE_INVALIDO', 'el lote tiene que ser un arreglo');
select throws_ok(
  $$ select public.importar_ejercicios(jsonb_build_array(tests.ej('vuelos-a', 'Vuelos A'), tests.ej('vuelos-a', 'Vuelos B'))) $$,
  'P0001', 'CLAVE_REPETIDA', 'una clave repetida en el lote es un error');

select is(
  public.importar_ejercicios(jsonb_build_array(
    tests.ej('vuelos-laterales-prueba', 'Vuelos laterales de prueba'),
    tests.ej('press-militar-prueba', 'Press militar de prueba'),
    tests.press_de_banca())),
  '{"insertados": 2, "actualizados": 1, "sinCambios": 0, "omitidos": [], "tipoDistinto": []}'::jsonb,
  'primera carga: dos nuevos y el press de banca del seed actualizado');
select is((tests.global('vuelos-laterales-prueba')).ambito, 'global'::public.ambito_ejercicio, 'el nuevo es global');
select is((tests.global('vuelos-laterales-prueba')).musculos_secundarios, '{triceps}'::public.musculo[], 'con sus secundarios');
select is((tests.global('press-de-banca')).id, 'f1000000-0000-4000-8000-000000000001'::uuid,
  'el press de banca del seed es el mismo ejercicio');
select is((tests.global('press-de-banca')).errores_comunes, 'Rebotar la barra en el pecho.', 'y quedó con sus errores comunes');

select is(
  public.importar_ejercicios(jsonb_build_array(
    tests.ej('vuelos-laterales-prueba', 'Vuelos laterales de prueba'),
    tests.ej('press-militar-prueba', 'Press militar de prueba'),
    tests.press_de_banca())),
  '{"insertados": 0, "actualizados": 0, "sinCambios": 3, "omitidos": [], "tipoDistinto": []}'::jsonb,
  'la segunda carga no cambia nada');
select is((select count(*) from public.ejercicio where clave in ('vuelos-laterales-prueba', 'press-militar-prueba', 'press-de-banca')),
  3::bigint, 'y no duplica ejercicios');

-- La foto la pone otra herramienta: la carga no la toca.
reset role;
update public.ejercicio set media_path = 'global/vuelos.jpg' where clave = 'vuelos-laterales-prueba';
select tests.como_servicio();
select is(
  public.importar_ejercicios(jsonb_build_array(
    tests.ej('vuelos-laterales-prueba', 'Vuelos laterales con mancuernas', 'peso_reps', 'Pará derecho y subí los brazos.'))),
  '{"insertados": 0, "actualizados": 1, "sinCambios": 0, "omitidos": [], "tipoDistinto": []}'::jsonb,
  'un cambio de nombre e instrucciones actualiza');
select is((tests.global('vuelos-laterales-prueba')).nombre, 'Vuelos laterales con mancuernas', 'con el nombre nuevo');
select is((tests.global('vuelos-laterales-prueba')).media_path, 'global/vuelos.jpg', 'sin tocar la foto');

-- Tipo distinto: se informa y no se cambia.
select is(
  public.importar_ejercicios(jsonb_build_array(
    tests.ej('vuelos-laterales-prueba', 'Vuelos laterales con mancuernas', 'duracion', 'Mantené los brazos arriba.'))),
  '{"insertados": 0, "actualizados": 1, "sinCambios": 0, "omitidos": [], "tipoDistinto": ["vuelos-laterales-prueba"]}'::jsonb,
  'un tipo distinto se informa');
select is((tests.global('vuelos-laterales-prueba')).tipo, 'peso_reps'::public.tipo_ejercicio, 'y el tipo queda como estaba');
select is((tests.global('vuelos-laterales-prueba')).instrucciones, 'Mantené los brazos arriba.', 'pero el resto se actualiza');

-- Dado de baja por el superadmin: queda omitido.
reset role;
update public.ejercicio set borrado_en = now() where clave = 'press-militar-prueba';
select tests.como_servicio();
select is(
  public.importar_ejercicios(jsonb_build_array(tests.ej('press-militar-prueba', 'Press militar renombrado'))),
  '{"insertados": 0, "actualizados": 0, "sinCambios": 0, "omitidos": ["press-militar-prueba"], "tipoDistinto": []}'::jsonb,
  'un ejercicio dado de baja queda omitido');
select isnt((tests.global('press-militar-prueba')).borrado_en, null, 'sigue dado de baja');
select is((tests.global('press-militar-prueba')).nombre, 'Press militar de prueba', 'y no se actualiza');

select throws_ok(
  $$ select public.importar_ejercicios(jsonb_build_array(tests.ej('otro-press-de-banca', 'Press de banca'))) $$,
  '23505', null, 'un nombre que ya usa otro ejercicio global se rechaza');

-- -----------------------------------------------------------------------------
-- Plantillas
-- -----------------------------------------------------------------------------
\set plantilla '''[{"clave":"plantilla-de-prueba","nombre":"Plantilla de prueba","notas":"Para el test.","orden":9,"ejercicios":[{"clave":"vuelos-laterales-prueba","orden":1,"seriesObjetivo":3,"repsMin":10,"repsMax":15,"descansoS":60},{"clave":"plancha","orden":2,"seriesObjetivo":3,"duracionObjetivoS":45,"descansoS":60}]}]'''

select is(public.importar_plantillas(:plantilla::jsonb),
  '{"insertadas": 1, "actualizadas": 0, "sinCambios": 0, "omitidas": []}'::jsonb, 'una plantilla nueva se inserta');
select results_eq(
  $$ select r.propietario::text, r.es_plantilla, r.nombre, r.orden from public.rutina r where r.clave = 'plantilla-de-prueba' $$,
  $$ values ('plataforma', true, 'Plantilla de prueba', 9) $$,
  'como plantilla de la plataforma');
select results_eq(
  $$ select e.clave, d.orden, d.reps_min, d.reps_max, d.duracion_objetivo_s
       from public.ejercicio_de_rutina d join public.rutina r on r.id = d.rutina_id join public.ejercicio e on e.id = d.ejercicio_id
      where r.clave = 'plantilla-de-prueba' order by d.orden $$,
  $$ values ('vuelos-laterales-prueba', 1, 10::smallint, 15::smallint, null::integer), ('plancha', 2, null, null, 45) $$,
  'con sus ejercicios y objetivos en orden');
select is(public.importar_plantillas(:plantilla::jsonb),
  '{"insertadas": 0, "actualizadas": 0, "sinCambios": 1, "omitidas": []}'::jsonb, 'la segunda carga no cambia nada');
select is((select count(*) from public.ejercicio_de_rutina d join public.rutina r on r.id = d.rutina_id
            where r.clave = 'plantilla-de-prueba'), 2::bigint, 'y no duplica ejercicios');

-- Una copia de un socio de la plantilla del seed (C-12: rutina aparte que apunta al origen).
reset role;
insert into public.rutina (id, propietario, gimnasio_id, usuario_id, nombre, es_plantilla, origen_rutina_id)
values ('f3000000-0000-4000-8000-000000000999', 'socio', 'b0000000-0000-4000-8000-000000000001',
        'a0000000-0000-4000-8000-000000000009', 'Mi copia de Torso', false, 'f3000000-0000-4000-8000-000000000001');
insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, orden, series_objetivo, reps_min, reps_max)
values ('f3000000-0000-4000-8000-000000000999', 'f1000000-0000-4000-8000-000000000001', 1, 4, 6, 10),
       ('f3000000-0000-4000-8000-000000000999', 'f1000000-0000-4000-8000-000000000010', 2, 4, 8, 12);
select tests.como_servicio();

select is(public.importar_plantillas(
  '[{"clave":"torso-pierna-torso","nombre":"Torso/Pierna · Torso","notas":"Día de torso.","orden":1,"ejercicios":[{"clave":"press-de-banca","orden":1,"seriesObjetivo":4,"repsMin":6,"repsMax":10,"descansoS":120},{"clave":"vuelos-laterales-prueba","orden":2,"seriesObjetivo":3,"repsObjetivo":12,"descansoS":60}]}]'),
  '{"insertadas": 0, "actualizadas": 1, "sinCambios": 0, "omitidas": []}'::jsonb, 'la plantilla del seed se actualiza');
select is((select count(*) from public.rutina where clave = 'torso-pierna-torso'), 1::bigint, 'sin duplicarse');
select is((select id from public.rutina where clave = 'torso-pierna-torso'), 'f3000000-0000-4000-8000-000000000001'::uuid,
  'es la misma rutina del seed');
select results_eq(
  $$ select e.clave from public.ejercicio_de_rutina d join public.ejercicio e on e.id = d.ejercicio_id
      where d.rutina_id = 'f3000000-0000-4000-8000-000000000001' order by d.orden $$,
  $$ values ('press-de-banca'), ('vuelos-laterales-prueba') $$,
  'y sus ejercicios son exactamente los de la biblioteca');
select results_eq(
  $$ select e.clave from public.ejercicio_de_rutina d join public.ejercicio e on e.id = d.ejercicio_id
      where d.rutina_id = 'f3000000-0000-4000-8000-000000000999' order by d.orden $$,
  $$ values ('press-de-banca'), ('jalon-al-pecho-en-polea') $$,
  'la copia del socio no cambia');

select throws_ok(
  $$ select public.importar_plantillas('[{"clave":"mala","nombre":"Mala","orden":1,"ejercicios":[{"clave":"no-existe","orden":1,"repsObjetivo":5}]}]') $$,
  'P0001', 'EJERCICIO_INEXISTENTE: no-existe', 'un ejercicio que no está en la biblioteca es un error');
select throws_ok(
  $$ select public.importar_plantillas('[{"clave":"mala","nombre":"Mala","orden":1,"ejercicios":[{"clave":"press-militar-prueba","orden":1,"repsObjetivo":5}]}]') $$,
  'P0001', 'EJERCICIO_INEXISTENTE: press-militar-prueba', 'un ejercicio dado de baja tampoco se puede usar');

-- Plantilla dada de baja por el superadmin: queda omitida.
reset role;
update public.rutina set borrado_en = now() where clave = 'plantilla-de-prueba';
select tests.como_servicio();
select is(public.importar_plantillas(:plantilla::jsonb),
  '{"insertadas": 0, "actualizadas": 0, "sinCambios": 0, "omitidas": ["plantilla-de-prueba"]}'::jsonb,
  'una plantilla dada de baja queda omitida');

select * from finish();
rollback;
