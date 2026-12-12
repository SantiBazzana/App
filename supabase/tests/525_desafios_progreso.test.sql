-- C-41: spec desafios-del-gimnasio — entrenamientos que suman, cálculo del progreso y cierre (design D2, D3).
begin;
\ir _helpers.psql
\ir _desafios.psql

select plan(14);

\set dias     '''d5250000-0000-4000-8000-000000000001'''
\set kilos    '''d5250000-0000-4000-8000-000000000002'''
\set semanas  '''d5250000-0000-4000-8000-000000000003'''
\set cerrando '''d5250000-0000-4000-8000-000000000004'''
\set cerrado  '''d5250000-0000-4000-8000-000000000005'''

create function tests.progreso(p_desafio uuid, p_usuario uuid) returns numeric language sql stable as $$
  select progreso from public.participacion_desafio where desafio_id = p_desafio and usuario_id = p_usuario;
$$;

select tests.desafio(:dias, 'cantidad_entrenamientos', 10, 20, 5);
select tests.desafio(:kilos, 'volumen_ejercicio', 20000, 20, 5);
select tests.anotar(:dias, :'centro', 'Uno');
select tests.anotar(:kilos, :'centro', 'Uno');

select tests.entreno_hace(:'centro', 10) as e10 \gset
select tests.entreno(:'centro', tests.dia(9) + time '08:00');
select tests.entreno(:'centro', tests.dia(9) + time '20:00');
select tests.entreno(:'centro', tests.dia(20) + time '00:10');               -- primer día, de madrugada
select tests.entreno(:'centro', tests.dia(21) + time '23:50');               -- el día anterior: no cuenta
select tests.entreno_hace(:'centro', 8, '{"tipoSerie": "calentamiento"}');   -- solo calentamiento
select tests.entreno_hace(:'centro', 7, '{"completada": false}');            -- sin series completadas
select tests.entreno_hace(:'centro', 6, jsonb_build_object('ejercicio', :sentadilla));
select tests.entreno_hace(:'centro', 5, jsonb_build_object('gimnasio', :sur));

select privado.actualizar_desafios(:'centro', :norte);
select is(tests.progreso(:dias, :'centro'), 4::numeric,
  'Días: uno por día, sin vacíos, calentamientos, fuera de fecha ni otra cadena');
select is(tests.progreso(:kilos, :'centro'), 4000::numeric, 'Kilos: solo el ejercicio del desafío (4 series de 100x10)');

update public.entrenamiento set borrado_en = now() where id = :'e10';
select privado.actualizar_desafios(:'centro', :norte);
select is(tests.progreso(:dias, :'centro'), 3::numeric, 'Borrar un entrenamiento recalcula los días');
select is(tests.progreso(:kilos, :'centro'), 3000::numeric, 'Borrar un entrenamiento recalcula los kilos');

-- Cierre: terminó hace 2 días (todavía suma) y hace 4 (quedó fijo).
select tests.desafio(:cerrando, 'cantidad_entrenamientos', 5, 30, -2);
select tests.desafio(:cerrado, 'cantidad_entrenamientos', 5, 30, -4);
select tests.anotar(:cerrando, :'centro', 'Uno');
select tests.anotar(:cerrado, :'centro', 'Uno', 9);
select privado.actualizar_desafios(:'centro', :norte);
select is(tests.progreso(:cerrando, :'centro'), 4::numeric,
  'Cerrando: llegan entrenamientos de las fechas (21, 20, 9 y 6 días atrás)');
select is(tests.progreso(:cerrado, :'centro'), 9::numeric, 'Cerrado: el resultado no cambia');

-- Semanas seguidas: semanas 1, 2 y 4 del desafío.
select tests.desafio(:semanas, 'racha', 4, 30, 0);
select tests.anotar(:semanas, :'snorte', 'Dos');
select date_trunc('week', tests.dia(24)::timestamp)::date as lunes \gset
select tests.entreno(:'snorte', (:'lunes'::date + 2) + time '12:00');
select tests.entreno(:'snorte', (:'lunes'::date + 9) + time '12:00');
select tests.entreno(:'snorte', (:'lunes'::date + 23) + time '12:00');
select privado.actualizar_desafios(:'snorte', :norte);
select is(tests.progreso(:semanas, :'snorte'), 2::numeric, 'Semanas seguidas con un corte: la más larga');

-- Mejor racha: cruce de año y domingo a la noche en la zona de la cadena.
select is(privado.mejor_racha(:'ssur', :norte, date '2025-01-01', date '2027-01-01'), 0, 'Sin entrenamientos: 0');
select tests.entreno(:'ssur', timestamp '2025-12-24 10:00');
select tests.entreno(:'ssur', timestamp '2025-12-31 10:00');
select tests.entreno(:'ssur', timestamp '2026-01-07 10:00');
select is(privado.mejor_racha(:'ssur', :norte, date '2025-12-01', date '2026-01-31'), 3, 'Cruce de año: 3 seguidas');
select is(privado.mejor_racha(:'ssur', :norte, date '2025-12-29', date '2026-01-31'), 2, 'Solo cuenta dentro de las fechas');
select tests.entreno(:'ssur', timestamp '2026-01-18 23:30');
select is(privado.mejor_racha(:'ssur', :norte, date '2025-12-01', date '2026-01-31'), 4,
  'Domingo a la noche cae en la semana que termina (en UTC ya es lunes)');
select tests.entreno(:'ssur', timestamp '2026-02-02 00:10');
select is(privado.mejor_racha(:'ssur', :norte, date '2025-12-01', date '2026-02-28'), 4,
  'Una semana en blanco corta la racha');

-- Desafío borrado: no se recalcula.
update public.desafio set borrado_en = now() where id = :dias;
select tests.entreno_hace(:'centro', 4);
select privado.actualizar_desafios(:'centro', :norte);
select is(tests.progreso(:dias, :'centro'), 3::numeric, 'Un desafío borrado no se recalcula');
select is(tests.progreso(:kilos, :'centro'), 4000::numeric, 'Los demás sí');

select * from finish();
rollback;
