-- C-22: spec metas-nutricionales — "Guardado de la configuración completa de un día" (design D4).
-- La función es security invoker: pasa por el RLS de C-20 y C-51 y por el trigger de menores.
begin;
\ir _helpers.psql

select plan(22);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.menor@ejemplo.test') as menor \gset
select tests.id('socio.norte@ejemplo.test') as norte_socia \gset

-- Como postgres: consentimiento de registro nutricional para el adulto y el menor (con tutor);
-- la socia de Norte queda SIN consentimiento.
update public.perfil_cadena set tutor_autorizado_en = now() where usuario_id = :'menor' and gimnasio_id = :norte;
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
select u, :norte, 'registro_nutricional', 'v-test' from unnest(array[:'centro', :'menor']::uuid[]) as u
on conflict do nothing;
update public.perfil_cadena set fecha_nacimiento = '1995-05-10', sexo = 'masculino', altura_cm = 180
 where usuario_id = :'centro' and gimnasio_id = :norte;

-- Una configuración: una meta "todos" o el par entreno/descanso.
create function tests.config(p_objetivo text default 'mantener', p_par boolean default false, p_origen text default 'calculada')
returns jsonb language sql as $$
  select jsonb_build_object(
    'objetivo', p_objetivo,
    'origen', p_origen,
    'parametros', jsonb_build_object('version', 1, 'pesoKg', 80, 'nivelActividad', 'moderado'),
    'metas', case when p_par then jsonb_build_array(
        jsonb_build_object('tipoDia', 'entreno', 'kcal', 2800, 'proteinasG', 144, 'carbohidratosG', 350, 'grasasG', 78, 'aguaMl', 2500),
        jsonb_build_object('tipoDia', 'descanso', 'kcal', 2400, 'proteinasG', 144, 'carbohidratosG', 250, 'grasasG', 78, 'aguaMl', null))
      else jsonb_build_array(
        jsonb_build_object('tipoDia', 'todos', 'kcal', 2759, 'proteinasG', 144, 'carbohidratosG', 345, 'grasasG', 77, 'aguaMl', null))
      end);
$$;
grant execute on function tests.config(text, boolean, text) to authenticated;

select has_function('public', 'guardar_metas_nutricionales', array['uuid', 'date', 'jsonb', 'jsonb'],
  'existe guardar_metas_nutricionales(gimnasio, fecha local, configuración, perfil)');

-- -----------------------------------------------------------------------------
-- Adulto: guardado, reemplazo en el mismo día e historial
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');

select lives_ok(
  format($$ select public.guardar_metas_nutricionales(%L, current_date - 1, tests.config(), '{}') $$, :norte),
  'un adulto guarda una meta para todos los días (ayer)');
select lives_ok(
  format($$ select public.guardar_metas_nutricionales(%L, current_date, tests.config(), '{"alturaCm": 181, "sexo": "masculino"}') $$, :norte),
  'guarda una meta para todos los días hoy y cambia su altura');
select lives_ok(
  format($$ select public.guardar_metas_nutricionales(%L, current_date, tests.config('ganar_musculo', true, 'manual'), '{}') $$, :norte),
  'vuelve a guardar hoy un par entreno/descanso');

select results_eq(
  format($$ select tipo_dia::text, kcal, origen::text from public.meta_nutricional
             where gimnasio_id = %L and vigente_desde = current_date order by tipo_dia::text $$, :norte),
  $$ values ('descanso', 2400, 'manual'), ('entreno', 2800, 'manual') $$,
  'Dos guardados el mismo día: hoy queda solo el par');
select results_eq(
  format($$ select tipo_dia::text, kcal from public.meta_nutricional
             where gimnasio_id = %L and vigente_desde = current_date - 1 $$, :norte),
  $$ values ('todos', 2759) $$,
  'Historial de días anteriores: la meta de ayer sigue igual');
select is(
  (select parametros ->> 'nivelActividad' from public.meta_nutricional
    where gimnasio_id = :norte and vigente_desde = current_date and tipo_dia = 'entreno'),
  'moderado', 'los parámetros del cálculo quedan guardados con la meta');
select is(
  (select agua_ml from public.meta_nutricional
    where gimnasio_id = :norte and vigente_desde = current_date and tipo_dia = 'entreno'),
  2500, 'la meta de agua opcional se guarda');
select is(
  (select altura_cm from public.perfil_cadena where usuario_id = auth.uid() and gimnasio_id = :norte),
  181.0, 'la altura del cuestionario queda en el perfil de la cadena');

select lives_ok(
  format($$ select public.guardar_metas_nutricionales(%L, current_date, tests.config(), '{"fechaNacimiento": "2012-01-01"}') $$, :norte),
  'guarda con otra fecha de nacimiento en el perfil');
select is(
  (select fecha_nacimiento from public.perfil_cadena where usuario_id = auth.uid() and gimnasio_id = :norte),
  '1995-05-10'::date, 'Fecha de nacimiento ya cargada: no cambia');

select throws_ok(
  format($$ select public.guardar_metas_nutricionales(%L, current_date, tests.config('mantener', false, 'profesional'), '{}') $$, :norte),
  'P0001', 'DATOS_INVALIDOS', 'Origen profesional: se rechaza');
select throws_ok(
  format($$ select public.guardar_metas_nutricionales(%L, current_date,
            jsonb_set(tests.config(), '{metas}', '[{"tipoDia": "entreno", "kcal": 2000, "proteinasG": 1, "carbohidratosG": 1, "grasasG": 1}]'), '{}') $$, :norte),
  'P0001', 'DATOS_INVALIDOS', 'una meta de entreno sin la de descanso se rechaza');
select throws_ok(
  format($$ select public.guardar_metas_nutricionales(%L, current_date + 5, tests.config(), '{}') $$, :norte),
  'P0001', 'FECHA_INVALIDA', 'la fecha local no se aleja más de un día de hoy');
select throws_ok(
  format($$ select public.guardar_metas_nutricionales(%L, current_date, tests.config(), '{}') $$, :sur),
  'P0001', 'SIN_ACCESO_NUTRICION', 'Otra cadena: se rechaza');

-- Un valor fuera de rango (check de la tabla) revierte también el cambio del perfil.
select throws_ok(
  format($$ select public.guardar_metas_nutricionales(%L, current_date,
            jsonb_set(tests.config(), '{metas,0,kcal}', '300'), '{"alturaCm": 175}') $$, :norte),
  '23514', null, 'kcal fuera de rango se rechaza');
select is(
  (select altura_cm from public.perfil_cadena where usuario_id = auth.uid() and gimnasio_id = :norte),
  181.0, 'el rechazo no deja el perfil a medias');

-- -----------------------------------------------------------------------------
-- Menor con tutor y consentimiento
-- -----------------------------------------------------------------------------
select tests.como('socio.menor@ejemplo.test');
select throws_ok(
  format($$ select public.guardar_metas_nutricionales(%L, current_date, tests.config('bajar_grasa'), '{"alturaCm": 172}') $$, :norte),
  'P0001', 'OBJETIVO_NO_PERMITIDO_MENOR', 'Menor que intenta bajar grasa: se rechaza');
select is(
  (select count(*)::int from public.meta_nutricional where gimnasio_id = :norte), 0,
  'el menor no tiene metas guardadas');
select is(
  (select altura_cm from public.perfil_cadena where usuario_id = auth.uid() and gimnasio_id = :norte),
  170.0, 'ni la altura cambió (sigue la del seed)');
select lives_ok(
  format($$ select public.guardar_metas_nutricionales(%L, current_date, tests.config('mantener'), '{}') $$, :norte),
  'el menor guarda una meta para mantener');

-- -----------------------------------------------------------------------------
-- Sin consentimiento
-- -----------------------------------------------------------------------------
select tests.como('socio.norte@ejemplo.test');
select throws_ok(
  format($$ select public.guardar_metas_nutricionales(%L, current_date, tests.config(), '{}') $$, :norte),
  'P0001', 'SIN_ACCESO_NUTRICION', 'Sin consentimiento: se rechaza y no se guarda nada');

select * from finish();
rollback;
