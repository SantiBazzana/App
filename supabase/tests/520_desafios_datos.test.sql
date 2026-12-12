-- C-41: specs desafios-del-gimnasio y logros — forma de las tablas, catálogo y RLS (design D1, D6).
begin;
\ir _helpers.psql

select plan(21);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set banca   '''f1000000-0000-4000-8000-000000000001'''
\set plancha '''f1000000-0000-4000-8000-000000000007'''
\set d1 '''d5200000-0000-4000-8000-000000000001'''
\set d2 '''d5200000-0000-4000-8000-000000000002'''

select tests.id('socio.centro@ejemplo.test') as centro \gset

create function tests.desafio(p_extra jsonb default '{}') returns void language sql as $$
  insert into public.desafio (id, gimnasio_id, titulo, tipo, ejercicio_id, objetivo, inicio, fin)
  select coalesce((p_extra ->> 'id')::uuid, gen_random_uuid()),
         coalesce((p_extra ->> 'gimnasio')::uuid, 'b0000000-0000-4000-8000-000000000001'),
         coalesce(p_extra ->> 'titulo', 'Desafío de prueba'),
         coalesce(p_extra ->> 'tipo', 'cantidad_entrenamientos')::public.tipo_desafio,
         (p_extra ->> 'ejercicio')::uuid,
         coalesce((p_extra ->> 'objetivo')::numeric, 10),
         coalesce((p_extra ->> 'inicio')::date, date '2027-01-01'),
         coalesce((p_extra ->> 'fin')::date, date '2027-01-31');
$$;

-- Catálogo
select results_eq(
  'select clave from public.logro order by orden',
  array['primer_entrenamiento', 'sesiones_10', 'sesiones_50', 'sesiones_100', 'sesiones_250',
        'nuevo_record', 'racha_4', 'racha_12', 'racha_26', 'desafio_cumplido'],
  'Catálogo: los 10 logros, en orden');

-- Checks
select lives_ok($$ select tests.desafio('{"id": "d5200000-0000-4000-8000-000000000001"}') $$, 'Un desafío de enero es válido');
select throws_ok($$ select tests.desafio('{"fin": "2027-01-06"}') $$, '23514', null, 'Menos de 7 días se rechaza');
select throws_ok($$ select tests.desafio('{"fin": "2027-02-14"}') $$, '23514', null, 'Más de 31 días se rechaza');
select throws_ok($$ select tests.desafio('{"objetivo": 35}') $$, '23514', null, 'Más días que los que dura se rechaza');
select throws_ok($$ select tests.desafio('{"tipo": "racha", "objetivo": 6}') $$, '23514', null,
  'Enero de 2027 toca 5 semanas: 6 seguidas no se puede');
select lives_ok($$ select tests.desafio('{"tipo": "racha", "objetivo": 5}') $$, 'Racha de 5 semanas en enero de 2027 es válida');
select throws_ok($$ select tests.desafio('{"objetivo": 2.5}') $$, '23514', null, 'Días con decimales se rechaza');
select throws_ok($$ select tests.desafio('{"titulo": "ab"}') $$, '23514', null, 'Título de menos de 3 caracteres se rechaza');
select throws_ok($$ select tests.desafio('{"tipo": "volumen_ejercicio", "objetivo": 20000}') $$, '23514', null,
  'Kilos sin ejercicio se rechaza');
select throws_ok($$ select tests.desafio('{"ejercicio": "f1000000-0000-4000-8000-000000000001"}') $$, '23514', null,
  'Un desafío de días no lleva ejercicio');
select throws_ok(
  $$ select tests.desafio('{"tipo": "volumen_ejercicio", "objetivo": 100, "ejercicio": "f1000000-0000-4000-8000-000000000007"}') $$,
  'P0001', 'DATOS_INVALIDOS', 'Kilos solo en ejercicios de peso y repeticiones');
select lives_ok(
  $$ select tests.desafio('{"tipo": "volumen_ejercicio", "objetivo": 20000, "ejercicio": "f1000000-0000-4000-8000-000000000001"}') $$,
  'Kilos en press de banca es válido');

-- Alias
insert into public.participacion_desafio (desafio_id, usuario_id, gimnasio_id, alias_publico) values (:d1, :'centro', :norte, 'La Topo');
select throws_ok(
  format($$ insert into public.participacion_desafio (desafio_id, usuario_id, gimnasio_id, alias_publico)
            values (%L, tests.id('socio.norte@ejemplo.test'), %L, 'la  topó') $$, :d1, :norte),
  '23505', null, 'El alias es único sin distinguir mayúsculas, acentos ni espacios repetidos');
select throws_ok(
  format($$ update public.participacion_desafio set alias_publico = 'yo@ejemplo.test' where desafio_id = %L $$, :d1),
  '23514', null, 'Un email no es un alias válido');
select lives_ok(
  format($$ update public.participacion_desafio set alias_publico = 'Ñandú 77_x.-' where desafio_id = %L $$, :d1),
  'Se admiten letras con acento, números, espacio, punto y guiones');

-- RLS y permisos
select tests.como('socio.centro@ejemplo.test');
select is((select count(*)::integer from public.desafio where id = :d1), 1, 'El socio ve los desafíos de su cadena');
select throws_ok(
  format($$ update public.participacion_desafio set progreso = 99 where desafio_id = %L $$, :d1),
  '42501', null, 'Nadie escribe el progreso directo');
select tests.como('entrenador.centro@ejemplo.test');
select is((select count(*)::integer from public.participacion_desafio), 0, 'El staff no lee participaciones ajenas');
select tests.como('socio.sur@ejemplo.test');
select is((select count(*)::integer from public.desafio), 0, 'Otra cadena no ve los desafíos');
select throws_ok('select count(*) from public.logro_usuario where usuario_id <> auth.uid() and false; insert into public.logro_usuario (usuario_id, gimnasio_id, logro) values (auth.uid(), ''b0000000-0000-4000-8000-000000000002'', ''sesiones_250'')',
  '42501', null, 'Nadie se otorga un logro');

select * from finish();
rollback;
