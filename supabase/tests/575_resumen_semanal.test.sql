-- C-43: resumen semanal — aviso de los lunes, números solo del propio socio (design D6; spec resumen-semanal).
begin;
\ir _helpers.psql
\ir _metricas.psql
\ir _notif.psql

select plan(18);

update public.gimnasio set zona_horaria = 'America/Mexico_City' where id = :nueva;
select tests.persona('jefe', :cadena, 'jefe_admin', 400);
select tests.persona('ana', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.persona('carlos', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.persona('dora', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.persona('apagado', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.persona('baja', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.persona('mex', :nueva, 'socio', 100, array[:sede_n]::uuid[]);
select tests.baja('baja', 1);
select tests.dispositivo('ana', :cadena);
insert into public.preferencia_notificacion (usuario_id, gimnasio_id, resumen) values (tests.uid('apagado'), :cadena, false);

-- Semana anterior (lunes a domingo): ana entrena 2 veces, carlos solo registra comidas, dora no hace nada.
select tests.entreno('ana', :cadena, tests.lunes(1) + 1 + time '10:00') as e1 \gset
select tests.entreno('ana', :cadena, tests.lunes(1) + 5 + time '18:00') as e2 \gset
select tests.entreno('ana', :cadena, tests.lunes(2) + 2 + time '18:00') as e0 \gset
select tests.entreno('apagado', :cadena, tests.lunes(1) + 2 + time '10:00');
select tests.entreno('baja', :cadena, tests.lunes(1) + 2 + time '10:00');
select tests.entreno('mex', :nueva, tests.lunes(1) + 2 + time '10:00');
update public.entrenamiento set volumen_kg = 3000 where id = :'e1';
update public.entrenamiento set volumen_kg = 2000 where id = :'e2';
update public.entrenamiento set volumen_kg = 1000 where id = :'e0';

insert into public.registro_comida (id, usuario_id, gimnasio_id, fecha_local, momento) values
  ('e4300000-0000-4000-8000-0000000000c1', tests.uid('carlos'), :cadena, tests.lunes(1) + 1, 'almuerzo'),
  ('e4300000-0000-4000-8000-0000000000a1', tests.uid('ana'), :cadena, tests.lunes(1) + 1, 'almuerzo'),
  ('e4300000-0000-4000-8000-0000000000a2', tests.uid('ana'), :cadena, tests.lunes(1) + 2, 'cena'),
  ('e4300000-0000-4000-8000-0000000000a3', tests.uid('ana'), :cadena, tests.lunes(1) + 2, 'desayuno');
insert into public.item_registro_comida (registro_id, nombre, kcal, proteinas_g) values
  ('e4300000-0000-4000-8000-0000000000c1', 'Comida de Carlos', 500, 30),
  ('e4300000-0000-4000-8000-0000000000a1', 'Almuerzo', 2000, 100),
  ('e4300000-0000-4000-8000-0000000000a2', 'Cena', 1500, 80),
  ('e4300000-0000-4000-8000-0000000000a3', 'Desayuno', 500, 20);
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto) values
  (tests.uid('ana'), :cadena, 'registro_nutricional', 'v1');
insert into public.meta_nutricional (usuario_id, gimnasio_id, vigente_desde, kcal, proteinas_g, carbohidratos_g, grasas_g, objetivo)
values (tests.uid('ana'), :cadena, tests.lunes(5), 2200, 110, 250, 70, 'mantener');

-- Lunes a las 9:00 de Buenos Aires.
create function tests.lunes9() returns timestamptz language sql stable as $$
  select (tests.lunes(0)::timestamp + time '09:00') at time zone 'America/Argentina/Buenos_Aires';
$$;
grant execute on function tests.lunes9() to anon, authenticated;

-- El seed trae entrenamientos y comidas con fechas relativas a hoy: según el día de la semana caen o no en
-- la semana anterior y suman resúmenes de las cadenas del seed. Se las deja afuera para contar solo lo del test.
update public.entrenamiento set borrado_en = now() where gimnasio_id not in (:cadena, :nueva);
update public.registro_comida set borrado_en = now() where gimnasio_id not in (:cadena, :nueva);

select is(privado.crear_resumenes(tests.lunes9() - interval '1 hour') , 0, 'A las 8:00 no crea ninguno');
select is(privado.crear_resumenes(tests.lunes9() + interval '1 hour'), 0, 'A las 10:00 tampoco');
select is(privado.crear_resumenes(tests.lunes9() + interval '1 day'), 0, 'El martes a las 9:00 tampoco');
select is(privado.crear_resumenes(tests.lunes9()), 3, 'El lunes a las 9:00 de la cadena crea los resúmenes');
select is(tests.notifs('ana', 'resumen'), 1::bigint, 'Ana, que entrenó, recibe el resumen');
select is(tests.notifs('carlos', 'resumen'), 1::bigint, 'Carlos, que solo registró comidas, también');
select is(tests.notifs('dora', 'resumen'), 0::bigint, 'Dora, sin actividad, no');
select is(tests.notifs('baja', 'resumen'), 0::bigint, 'Quien está de baja no');
select is(tests.notifs('mex', 'resumen'), 0::bigint, 'En otra zona horaria todavía son las 6:00: no');
select is(tests.notifs('apagado', 'resumen', 'omitida'), 1::bigint, 'Con el resumen apagado se crea pero la push se omite');
select is(tests.notifs('ana', 'resumen', 'pendiente'), 1::bigint, 'Ana tiene dispositivo y el resumen encendido: pendiente');
select is((select semana from tests.notif_de('ana') where tipo = 'resumen'), tests.lunes(1), 'La notificación guarda solo la semana');
select is(privado.crear_resumenes(tests.lunes9()), 0, 'Repetir la tarea no duplica');
select is(tests.notifs('ana', 'resumen'), 1::bigint, 'Sigue habiendo uno por semana');

-- Números solo del propio socio.
select tests.como('ana@ejemplo.test');
select results_eq(format($$ select (r ->> 'entrenamientos')::int, (r ->> 'volumenKg')::numeric, (r -> 'anterior' ->> 'entrenamientos')::int,
    (r -> 'nutricion' ->> 'diasRegistrados')::int, (r -> 'nutricion' ->> 'kcalPromedio')::numeric,
    (r -> 'nutricion' ->> 'proteinasPromedio')::numeric, (r -> 'nutricion' ->> 'metaKcal')::numeric
  from public.mi_resumen_semanal(%L, %L) r $$, :cadena, tests.lunes(1)),
  $$ values (2, 5000::numeric, 1, 2, 2000::numeric, 100::numeric, 2200::numeric) $$,
  'Entrenamientos, volumen, semana anterior y promedio sobre los días registrados (4.000 kcal en 2 días)');
select tests.como('carlos@ejemplo.test');
select is((public.mi_resumen_semanal(:cadena, tests.lunes(1)) -> 'nutricion') = 'null'::jsonb
  or (public.mi_resumen_semanal(:cadena, tests.lunes(1)) -> 'nutricion') is null, true, 'Sin consentimiento de nutrición no hay alimentación');
select tests.como('jefe@ejemplo.test');
select is((public.mi_resumen_semanal(:cadena, tests.lunes(1)) ->> 'entrenamientos')::int, 0,
  'El Jefe obtiene solo el suyo, nunca el de un socio');
select throws_ok(format($$ select public.mi_resumen_semanal(%L, %L) $$, :cadena, tests.lunes(1) + 2), 'P0001', 'DATOS_INVALIDOS',
  'La semana tiene que empezar un lunes');

select * from finish();
rollback;
