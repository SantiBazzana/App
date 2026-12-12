-- C-41: spec desafios-del-gimnasio — gestión desde el panel (design D6, D7).
begin;
\ir _helpers.psql
\ir _desafios.psql

select plan(27);

\set curso '''d5350000-0000-4000-8000-000000000001'''

create function tests.pedido_desafio(p_extra jsonb default '{}') returns jsonb language sql stable as $$
  select jsonb_build_object('titulo', 'Enero en movimiento', 'tipo', 'cantidad_entrenamientos', 'objetivo', 5,
    'inicio', tests.dia(-1), 'fin', tests.dia(-20), 'rankingVisible', true) || p_extra;
$$;
create function tests.del_panel(p_desafio uuid) returns jsonb language sql as $$
  select d from jsonb_array_elements(public.desafios_del_panel('b0000000-0000-4000-8000-000000000001') -> 'desafios') d
   where d ->> 'id' = p_desafio::text;
$$;
grant execute on function tests.pedido_desafio(jsonb), tests.del_panel(uuid) to authenticated;

select tests.como('admin.centro1@ejemplo.test');
select public.guardar_desafio(:norte, tests.pedido_desafio()) as nuevo \gset
select is(tests.del_panel(:'nuevo') ->> 'estado', 'proximo', 'La admin de sede crea un desafío próximo');
select is((tests.del_panel(:'nuevo') ->> 'bloqueado')::boolean, false, 'Sin empezar ni participantes: editable');
select lives_ok(format($$ select public.guardar_desafio(%L, tests.pedido_desafio('{"id": "%s", "objetivo": 7}')) $$, :norte, :'nuevo'),
  'Puede cambiar el objetivo antes de que empiece');
select is((tests.del_panel(:'nuevo') ->> 'objetivo')::numeric, 7::numeric, 'Objetivo actualizado');
select throws_ok(format($$ select public.guardar_desafio(%L, tests.pedido_desafio(jsonb_build_object('inicio', tests.dia(1)))) $$, :norte),
  'P0001', 'DATOS_INVALIDOS', 'No se crea con fecha pasada');
select throws_ok(format($$ select public.guardar_desafio(%L, tests.pedido_desafio('{"objetivo": 40}')) $$, :norte),
  'P0001', 'DATOS_INVALIDOS', 'Objetivo imposible');
select throws_ok(format($$ select public.guardar_desafio(%L, tests.pedido_desafio(jsonb_build_object('fin', tests.dia(-60)))) $$, :norte),
  'P0001', 'DATOS_INVALIDOS', 'Más de un mes');
select throws_ok(format($$ select public.guardar_desafio(%L, tests.pedido_desafio('{"titulo": ""}')) $$, :norte),
  'P0001', 'DATOS_INVALIDOS', 'Sin título');

select tests.como('jefe.norte@ejemplo.test');
select lives_ok(format($$ select public.guardar_desafio(%L, tests.pedido_desafio('{"tipo": "volumen_ejercicio", "objetivo": 20000, "ejercicioId": "f1000000-0000-4000-8000-000000000001"}')) $$, :norte),
  'El Jefe crea un desafío de kilos');

-- Bloqueo de campos
reset role;
select tests.desafio(:curso, 'cantidad_entrenamientos', 3, 5, 10);
select tests.anotar(:curso, :'centro', 'La Topo', 3);
select tests.anotar(:curso, :'snorte', 'Don Remo', 1);
select jsonb_build_object('id', id, 'titulo', 'Título corregido', 'objetivo', 3, 'inicio', inicio, 'fin', fin) as igual
  from public.desafio where id = :curso \gset
select tests.como('jefe.norte@ejemplo.test');
select lives_ok(format($$ select public.guardar_desafio(%L, tests.pedido_desafio(%L::jsonb)) $$, :norte, :'igual'),
  'Empezado: se puede corregir el título');
select throws_ok(format($$ select public.guardar_desafio(%L, tests.pedido_desafio(%L::jsonb || '{"objetivo": 2}')) $$, :norte, :'igual'),
  'P0001', 'DESAFIO_BLOQUEADO', 'Empezado: no se baja el objetivo');
select throws_ok(format($$ select public.guardar_desafio(%L, tests.pedido_desafio(%L::jsonb || '{"rankingVisible": false}')) $$, :norte, :'igual'),
  'P0001', 'DESAFIO_BLOQUEADO', 'Empezado: no se apaga el ranking');

-- Números y ranking
select is((tests.del_panel(:curso) ->> 'participantes')::integer, 2, 'Cuenta participantes');
select is((tests.del_panel(:curso) ->> 'cumplieron')::integer, 1, 'Cuenta los que llegaron');
select results_eq(
  format($$ select posicion, alias, progreso, total from public.ranking_desafio_panel(%L, 0, 1) $$, :curso),
  $$ values (1::bigint, 'La Topo', 3::numeric, 2::bigint) $$, 'Ranking paginado con el total');
select is(
  (select pg_get_function_result(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'ranking_desafio_panel'),
  'TABLE(participacion uuid, posicion bigint, alias text, progreso numeric, total bigint)',
  'El ranking del panel no identifica a la persona');

-- Ocultar un alias
select participacion as part from public.ranking_desafio_panel(:curso, 0, 1) \gset
select lives_ok(format($$ select public.ocultar_alias(%L) $$, :'part'), 'El Jefe oculta un alias');
select results_eq(
  format($$ select alias, progreso from public.ranking_desafio_panel(%L, 0, 1) $$, :curso),
  $$ values (null::text, 3::numeric) $$, 'Queda oculto con el mismo progreso');

-- Permisos
select tests.como('entrenador.centro@ejemplo.test');
select throws_ok(format($$ select public.guardar_desafio(%L, tests.pedido_desafio()) $$, :norte), 'P0001', 'SIN_PERMISO',
  'La entrenadora no crea');
select throws_ok(format($$ select public.desafios_del_panel(%L) $$, :norte), 'P0001', 'SIN_PERMISO', 'Ni lista');
select throws_ok(format($$ select public.ocultar_alias(%L) $$, :'part'), 'P0001', 'SIN_PERMISO', 'Ni oculta alias');
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ select * from public.ranking_desafio_panel(%L, 0, 10) $$, :curso), 'P0001', 'SIN_PERMISO',
  'Un socio no usa el ranking del panel');
select tests.como('jefe.sur@ejemplo.test');
select throws_ok(format($$ select public.borrar_desafio(%L) $$, :curso), 'P0001', 'DESAFIO_INEXISTENTE',
  'El Jefe de otra cadena no lo borra');
select throws_ok(format($$ select public.guardar_desafio(%L, tests.pedido_desafio(%L::jsonb)) $$, :sur, :'igual'),
  'P0001', 'DESAFIO_INEXISTENTE', 'Ni lo edita desde la suya');

-- Borrar
select tests.como('admin.centro2@ejemplo.test');
select lives_ok(format($$ select public.borrar_desafio(%L) $$, :curso), 'Otra admin de sede lo borra');
select is(tests.del_panel(:curso), null, 'Deja de verse');

-- Cadena suspendida
reset role;
update public.gimnasio set estado = 'suspendido' where id = :norte;
select tests.como('jefe.norte@ejemplo.test');
select throws_ok(format($$ select public.guardar_desafio(%L, tests.pedido_desafio()) $$, :norte), 'P0001', 'CADENA_SUSPENDIDA',
  'Cadena suspendida: no se cambia nada');

select * from finish();
rollback;
