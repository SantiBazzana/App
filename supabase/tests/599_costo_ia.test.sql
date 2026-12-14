-- fix-costo-ia-borrado-foto: el gasto de IA de la plataforma no baja cuando se borra una foto.
-- spec fotos-de-comida-con-ia, «El gasto de IA no depende de las fotos» (design D1 a D5).
begin;
\ir _helpers.psql

select plan(19);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set f1 '''c2700000-0000-4000-8000-000000000901'''
\set f2 '''c2700000-0000-4000-8000-000000000902'''
\set f3 '''c2700000-0000-4000-8000-000000000903'''

select tests.id('socio.centro@ejemplo.test') as centro \gset

update public.gimnasio set ia_habilitada = true where id = :norte;
delete from public.consentimiento where tipo in ('registro_nutricional', 'fotos_ia');
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
select :'centro', :norte, t, 'v-test'
  from (values ('registro_nutricional'::public.tipo_consentimiento), ('fotos_ia'::public.tipo_consentimiento)) c(t);
insert into public.foto_comida (id, usuario_id, gimnasio_id)
values (:f1, :'centro', :norte), (:f2, :'centro', :norte), (:f3, :'centro', :norte);

-- La base local es compartida: se parte de un registro vacío (la transacción se descarta).
delete from privado.gasto_ia;
select privado.dia_cadena(:norte) as hoy \gset

set local role service_role;
select (public.reservar_analisis_ia(:'centro', :f1)).id as a1 \gset
select (public.reservar_analisis_ia(:'centro', :f2)).id as a2 \gset
select (public.reservar_analisis_ia(:'centro', :f3)).id as a3 \gset
-- a1 con dos intentos (el primero falla), a2 y a3 con uno.
select public.registrar_resultado_analisis_ia(:'a1', 'reintentando', 'modelo-de-prueba', null, 1000, 0, 0.0004, 'TIMEOUT', now());
select public.registrar_resultado_analisis_ia(:'a1', 'ok', 'modelo-de-prueba', '{"items": []}', 1000, 100, 0.001, null, null);
select public.registrar_resultado_analisis_ia(:'a2', 'ok', 'modelo-de-prueba', '{"items": []}', 1000, 100, 0.001, null, null);
select public.registrar_resultado_analisis_ia(:'a3', 'error', 'otro-modelo', null, 500, 0, 0.0002, 'JSON_INVALIDO', null);
-- Tocar el análisis sin gastar no vuelve a sumar.
update public.analisis_ia set reclamado_en = now() where id = :'a2';
reset role;

-- Gasto de la cadena: tokens de entrada, de salida y costo.
prepare gasto as
  select sum(tokens_entrada)::integer, sum(tokens_salida)::integer, sum(costo_usd)::numeric(10, 6)
    from privado.gasto_ia where gimnasio_id = 'b0000000-0000-4000-8000-000000000001';
prepare total as values (3500, 200, 0.002600::numeric(10, 6));

select results_eq('gasto', 'total', 'suma todos los intentos una sola vez');
select results_eq(
  $$ select modelo, costo_usd::numeric(10, 6) from privado.gasto_ia order by modelo $$,
  $$ values ('modelo-de-prueba', 0.002400::numeric(10, 6)), ('otro-modelo', 0.000200::numeric(10, 6)) $$,
  'separa por modelo');
select is((select count(*)::integer from privado.gasto_ia where dia = :'hoy'), 2, 'en el día de la cadena');
select columns_are('privado', 'gasto_ia',
  array['gimnasio_id', 'dia', 'modelo', 'tokens_entrada', 'tokens_salida', 'costo_usd'],
  'no guarda persona, foto, análisis ni datos de la comida');

-- El titular borra una foto.
select tests.como('socio.centro@ejemplo.test');
delete from public.foto_comida where id = :f1;
reset role;
select is((select count(*)::integer from public.analisis_ia where id = :'a1'), 0, 'el análisis y su respuesta se borran');
select results_eq('gasto', 'total', 'borrar la foto (titular) no baja el gasto');

-- La limpieza diaria (service_role).
set local role service_role;
delete from public.foto_comida where id = :f2;
reset role;
select results_eq('gasto', 'total', 'la limpieza de fotos sin confirmar no baja el gasto');

-- Borrar los datos de la cadena.
set local role service_role;
select public.borrar_datos_titular(:'centro', :norte);
reset role;
select results_eq('gasto', 'total', 'borrar la cuenta no baja el gasto');

-- Gasto de un intento cuyo análisis ya no existe.
set local role service_role;
select lives_ok(format($$ select public.anotar_gasto_ia(%L, %L, 'modelo-de-prueba', 100, 10, 0.0001) $$, :norte, :'hoy'),
  'el servidor anota el gasto sin análisis');
select lives_ok(format($$ select public.anotar_gasto_ia(%L, %L, 'sin-gasto', 0, 0, 0) $$, :norte, :'hoy'),
  'sin gasto no falla');
reset role;
select results_eq('gasto', $$ values (3600, 210, 0.002700::numeric(10, 6)) $$, 'se suma al acumulado');
select is((select count(*)::integer from privado.gasto_ia where modelo = 'sin-gasto'), 0, 'sin gasto no crea fila');

-- Solo el servidor.
select ok(has_function_privilege('service_role', 'public.anotar_gasto_ia(uuid, date, text, integer, integer, numeric)', 'execute'),
  'el servidor puede anotar');
select ok(not has_function_privilege('authenticated', 'public.anotar_gasto_ia(uuid, date, text, integer, integer, numeric)', 'execute')
      and not has_function_privilege('anon', 'public.anotar_gasto_ia(uuid, date, text, integer, integer, numeric)', 'execute'),
  'el teléfono no puede anotar');
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid = 'privado.gasto_ia'::regclass),
  'la tabla tiene RLS activada y forzada');
select is((select count(*)::integer from pg_policies where schemaname = 'privado' and tablename = 'gasto_ia'), 0,
  'y ninguna política');
select tests.como('socio.centro@ejemplo.test');
select throws_ok($$ select * from privado.gasto_ia $$, '42501', null, 'el usuario autenticado no lee el gasto');
select throws_ok($$ delete from privado.gasto_ia $$, '42501', null, 'ni lo borra');
select tests.anonimo();
select throws_ok($$ select * from privado.gasto_ia $$, '42501', null, 'el anónimo tampoco');

select * from finish();
rollback;
