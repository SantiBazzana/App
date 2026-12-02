-- GENERADO desde packages/shared/src/entrenamiento/casos-paridad.json. No editar a mano:
-- regenerar con `pnpm --filter @app/shared paridad:generar` (C-14, D6).
-- Prueba que la copia en SQL de los cálculos da lo mismo que packages/shared.
begin;
\ir _helpers.psql

select plan(48);

select is(privado.kilos_efectivos('peso_reps'::public.tipo_ejercicio, 60::numeric, null::numeric), 60::numeric, 'kilos efectivos 1: peso_reps');
select is(privado.kilos_efectivos('peso_reps'::public.tipo_ejercicio, 62.5::numeric, 80::numeric), 62.5::numeric, 'kilos efectivos 2: peso_reps');
select is(privado.kilos_efectivos('duracion_peso'::public.tipo_ejercicio, 20::numeric, null::numeric), 20::numeric, 'kilos efectivos 3: duracion_peso');
select is(privado.kilos_efectivos('peso_distancia'::public.tipo_ejercicio, 32::numeric, null::numeric), 32::numeric, 'kilos efectivos 4: peso_distancia');
select is(privado.kilos_efectivos('reps_peso_corporal'::public.tipo_ejercicio, null::numeric, 78.5::numeric), 78.5::numeric, 'kilos efectivos 5: reps_peso_corporal');
select is(privado.kilos_efectivos('reps_peso_corporal'::public.tipo_ejercicio, null::numeric, null::numeric), null::numeric, 'kilos efectivos 6: reps_peso_corporal');
select is(privado.kilos_efectivos('peso_corporal_lastre'::public.tipo_ejercicio, 10::numeric, 78::numeric), 88::numeric, 'kilos efectivos 7: peso_corporal_lastre');
select is(privado.kilos_efectivos('peso_corporal_lastre'::public.tipo_ejercicio, null::numeric, 78::numeric), 78::numeric, 'kilos efectivos 8: peso_corporal_lastre');
select is(privado.kilos_efectivos('peso_corporal_lastre'::public.tipo_ejercicio, 10::numeric, null::numeric), null::numeric, 'kilos efectivos 9: peso_corporal_lastre');
select is(privado.kilos_efectivos('peso_corporal_asistido'::public.tipo_ejercicio, 25::numeric, 80::numeric), 55::numeric, 'kilos efectivos 10: peso_corporal_asistido');
select is(privado.kilos_efectivos('peso_corporal_asistido'::public.tipo_ejercicio, 90::numeric, 80::numeric), 0::numeric, 'kilos efectivos 11: peso_corporal_asistido');
select is(privado.kilos_efectivos('duracion'::public.tipo_ejercicio, null::numeric, 80::numeric), null::numeric, 'kilos efectivos 12: duracion');
select is(privado.kilos_efectivos('distancia_duracion'::public.tipo_ejercicio, null::numeric, 80::numeric), null::numeric, 'kilos efectivos 13: distancia_duracion');
select is(privado.volumen_serie('peso_reps'::public.tipo_ejercicio, 'normal'::public.tipo_serie, true, 60::numeric, 8::integer, null::numeric), 480::numeric, 'volumen de serie 1: peso_reps');
select is(privado.volumen_serie('peso_reps'::public.tipo_ejercicio, 'calentamiento'::public.tipo_serie, true, 40::numeric, 10::integer, null::numeric), null::numeric, 'volumen de serie 2: peso_reps');
select is(privado.volumen_serie('peso_reps'::public.tipo_ejercicio, 'normal'::public.tipo_serie, false, 60::numeric, 8::integer, null::numeric), null::numeric, 'volumen de serie 3: peso_reps');
select is(privado.volumen_serie('peso_reps'::public.tipo_ejercicio, 'drop'::public.tipo_serie, true, 42.5::numeric, 6::integer, null::numeric), 255::numeric, 'volumen de serie 4: peso_reps');
select is(privado.volumen_serie('peso_reps'::public.tipo_ejercicio, 'fallo'::public.tipo_serie, true, 60::numeric, 0::integer, null::numeric), null::numeric, 'volumen de serie 5: peso_reps');
select is(privado.volumen_serie('peso_corporal_lastre'::public.tipo_ejercicio, 'normal'::public.tipo_serie, true, 10::numeric, 10::integer, 78::numeric), 880::numeric, 'volumen de serie 6: peso_corporal_lastre');
select is(privado.volumen_serie('peso_corporal_lastre'::public.tipo_ejercicio, 'normal'::public.tipo_serie, true, 10::numeric, 10::integer, null::numeric), null::numeric, 'volumen de serie 7: peso_corporal_lastre');
select is(privado.volumen_serie('peso_corporal_asistido'::public.tipo_ejercicio, 'normal'::public.tipo_serie, true, 25::numeric, 8::integer, 80::numeric), 440::numeric, 'volumen de serie 8: peso_corporal_asistido');
select is(privado.volumen_serie('reps_peso_corporal'::public.tipo_ejercicio, 'normal'::public.tipo_serie, true, null::numeric, 12::integer, 70::numeric), 840::numeric, 'volumen de serie 9: reps_peso_corporal');
select is(privado.volumen_serie('duracion'::public.tipo_ejercicio, 'normal'::public.tipo_serie, true, null::numeric, null::integer, 70::numeric), null::numeric, 'volumen de serie 10: duracion');
select is(privado.volumen_serie('duracion_peso'::public.tipo_ejercicio, 'normal'::public.tipo_serie, true, 20::numeric, null::integer, null::numeric), null::numeric, 'volumen de serie 11: duracion_peso');
select is(privado.volumen_serie('peso_distancia'::public.tipo_ejercicio, 'normal'::public.tipo_serie, true, 32::numeric, null::integer, null::numeric), null::numeric, 'volumen de serie 12: peso_distancia');
select is(privado.estimar_1rm(100::numeric, 1::integer), 100::numeric, 'Epley 1: 100 kg x 1');
select is(privado.estimar_1rm(100::numeric, 5::integer), 116.7::numeric, 'Epley 2: 100 kg x 5');
select is(privado.estimar_1rm(80::numeric, 5::integer), 93.3::numeric, 'Epley 3: 80 kg x 5');
select is(privado.estimar_1rm(62.5::numeric, 10::integer), 83.3::numeric, 'Epley 4: 62.5 kg x 10');
select is(privado.estimar_1rm(88::numeric, 10::integer), 117.3::numeric, 'Epley 5: 88 kg x 10');
select is(privado.estimar_1rm(60::numeric, 12::integer), 84::numeric, 'Epley 6: 60 kg x 12');
select is(privado.estimar_1rm(50::numeric, 13::integer), null::numeric, 'Epley 7: 50 kg x 13');
select is(privado.estimar_1rm(0::numeric, 5::integer), null::numeric, 'Epley 8: 0 kg x 5');
select is(privado.estimar_1rm(100::numeric, 0::integer), null::numeric, 'Epley 9: 100 kg x 0');
select is(privado.records_de_serie('peso_reps'::public.tipo_ejercicio, 'normal'::public.tipo_serie, true, 80::numeric, 5::integer, null::integer, null::numeric, null::numeric), '{"mayor_peso":80,"mejor_1rm":93.3,"mayor_volumen_serie":400,"mas_reps":5}'::jsonb, 'récords de serie 1: peso_reps');
select is(privado.records_de_serie('peso_reps'::public.tipo_ejercicio, 'normal'::public.tipo_serie, true, 50::numeric, 15::integer, null::integer, null::numeric, null::numeric), '{"mayor_peso":50,"mayor_volumen_serie":750,"mas_reps":15}'::jsonb, 'récords de serie 2: peso_reps');
select is(privado.records_de_serie('peso_reps'::public.tipo_ejercicio, 'calentamiento'::public.tipo_serie, true, 100::numeric, 5::integer, null::integer, null::numeric, null::numeric), '{}'::jsonb, 'récords de serie 3: peso_reps');
select is(privado.records_de_serie('peso_reps'::public.tipo_ejercicio, 'normal'::public.tipo_serie, true, 0::numeric, 10::integer, null::integer, null::numeric, null::numeric), '{"mas_reps":10}'::jsonb, 'récords de serie 4: peso_reps');
select is(privado.records_de_serie('peso_corporal_lastre'::public.tipo_ejercicio, 'normal'::public.tipo_serie, true, 10::numeric, 10::integer, null::integer, null::numeric, 78::numeric), '{"mayor_peso":88,"mejor_1rm":117.3,"mayor_volumen_serie":880,"mas_reps":10}'::jsonb, 'récords de serie 5: peso_corporal_lastre');
select is(privado.records_de_serie('peso_corporal_lastre'::public.tipo_ejercicio, 'normal'::public.tipo_serie, true, 10::numeric, 10::integer, null::integer, null::numeric, null::numeric), '{"mas_reps":10}'::jsonb, 'récords de serie 6: peso_corporal_lastre');
select is(privado.records_de_serie('peso_corporal_asistido'::public.tipo_ejercicio, 'normal'::public.tipo_serie, true, 90::numeric, 6::integer, null::integer, null::numeric, 80::numeric), '{"mas_reps":6}'::jsonb, 'récords de serie 7: peso_corporal_asistido');
select is(privado.records_de_serie('reps_peso_corporal'::public.tipo_ejercicio, 'normal'::public.tipo_serie, true, null::numeric, 12::integer, null::integer, null::numeric, 70::numeric), '{"mayor_volumen_serie":840,"mas_reps":12}'::jsonb, 'récords de serie 8: reps_peso_corporal');
select is(privado.records_de_serie('reps_peso_corporal'::public.tipo_ejercicio, 'normal'::public.tipo_serie, true, null::numeric, 12::integer, null::integer, null::numeric, null::numeric), '{"mas_reps":12}'::jsonb, 'récords de serie 9: reps_peso_corporal');
select is(privado.records_de_serie('duracion'::public.tipo_ejercicio, 'normal'::public.tipo_serie, true, null::numeric, null::integer, 75::integer, null::numeric, null::numeric), '{"mayor_duracion":75}'::jsonb, 'récords de serie 10: duracion');
select is(privado.records_de_serie('duracion'::public.tipo_ejercicio, 'normal'::public.tipo_serie, false, null::numeric, null::integer, 90::integer, null::numeric, null::numeric), '{}'::jsonb, 'récords de serie 11: duracion');
select is(privado.records_de_serie('duracion_peso'::public.tipo_ejercicio, 'normal'::public.tipo_serie, true, 20::numeric, null::integer, 60::integer, null::numeric, null::numeric), '{"mayor_peso":20,"mayor_duracion":60}'::jsonb, 'récords de serie 12: duracion_peso');
select is(privado.records_de_serie('distancia_duracion'::public.tipo_ejercicio, 'normal'::public.tipo_serie, true, null::numeric, null::integer, 1500::integer, 5000::numeric, null::numeric), '{"mayor_distancia":5000}'::jsonb, 'récords de serie 13: distancia_duracion');
select is(privado.records_de_serie('peso_distancia'::public.tipo_ejercicio, 'fallo'::public.tipo_serie, true, 32::numeric, null::integer, null::integer, 40::numeric, null::numeric), '{"mayor_peso":32,"mayor_distancia":40}'::jsonb, 'récords de serie 14: peso_distancia');

select * from finish();
rollback;
