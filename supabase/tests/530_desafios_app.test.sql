-- C-41: specs desafios-en-la-app y desafios-del-gimnasio — funciones de la app (design D6, D7).
begin;
\ir _helpers.psql
\ir _desafios.psql

select plan(35);

\set curso '''d5300000-0000-4000-8000-000000000001'''
\set sinr  '''d5300000-0000-4000-8000-000000000002'''
\set cerr  '''d5300000-0000-4000-8000-000000000003'''
\set viejo '''d5300000-0000-4000-8000-000000000004'''
\set prox  '''d5300000-0000-4000-8000-000000000005'''

select tests.desafio(:curso, 'cantidad_entrenamientos', 3, 10, 10);
select tests.desafio(:sinr, 'cantidad_entrenamientos', 5, 10, 11, '{"ranking": false}');
select tests.desafio(:cerr, 'cantidad_entrenamientos', 5, 20, -1);
select tests.desafio(:viejo, 'cantidad_entrenamientos', 5, 40, -10);
select tests.desafio(:prox, 'cantidad_entrenamientos', 5, -10, 30);
select tests.entreno_hace(:'centro', 3);
select tests.entreno_hace(:'centro', 2);

create function tests.fila(p_gimnasio uuid, p_desafio uuid) returns jsonb language sql as $$
  select d from jsonb_array_elements(public.desafios_de_la_app(p_gimnasio) -> 'desafios') d where d ->> 'id' = p_desafio::text;
$$;
grant execute on function tests.fila(uuid, uuid) to authenticated;

select tests.como('socio.centro@ejemplo.test');

-- Lista
select is((select count(*)::integer from jsonb_array_elements(public.desafios_de_la_app(:norte) -> 'desafios')), 3,
  'Sin participar en nada: en curso, sin ranking y próximo; no los terminados');
select is(tests.fila(:norte, :curso) ->> 'estado', 'en_curso', 'Estado en curso');
select is(tests.fila(:norte, :prox) ->> 'estado', 'proximo', 'Estado próximo');
select is((tests.fila(:norte, :curso) ->> 'participa')::boolean, false, 'Todavía no participa');
select is_empty(format($$ select * from public.ranking_desafio(%L) $$, :curso), 'Sin participar no hay ranking');

-- Sumarse
select throws_ok(format($$ select public.participar_en_desafio(%L, null) $$, :curso), 'P0001', 'ALIAS_INVALIDO',
  'Con ranking hace falta alias');
select throws_ok(format($$ select public.participar_en_desafio(%L, 'yo@ejemplo.test') $$, :curso), 'P0001', 'ALIAS_INVALIDO',
  'Un email no es un alias');
select lives_ok(format($$ select public.participar_en_desafio(%L, '  La Topo ') $$, :curso), 'Se suma con alias');
select is(tests.fila(:norte, :curso) ->> 'alias', 'La Topo', 'El alias se guarda sin espacios de más');
select is((tests.fila(:norte, :curso) ->> 'progreso')::numeric, 2::numeric, 'Al sumarse cuenta lo ya entrenado');
select lives_ok(format($$ select public.participar_en_desafio(%L, null) $$, :sinr), 'Sin ranking no pide alias');
select throws_ok(format($$ select public.participar_en_desafio(%L, 'La Topo') $$, :cerr), 'P0001', 'DESAFIO_TERMINADO',
  'No se puede sumar a uno que terminó');
select is(public.desafios_de_la_app(:norte) ->> 'ultimoAlias', 'La Topo', 'Propone el último alias usado');

-- Alias en uso
select tests.como('socio.norte@ejemplo.test');
select throws_ok(format($$ select public.participar_en_desafio(%L, 'la topo') $$, :curso), 'P0001', 'ALIAS_EN_USO',
  'Alias en uso sin distinguir mayúsculas');
select lives_ok(format($$ select public.participar_en_desafio(%L, 'Don Remo') $$, :curso), 'Otro alias sirve');

-- Ranking: orden, fila propia, sin identificadores
select results_eq(
  format($$ select posicion, alias, progreso, es_propia from public.ranking_desafio(%L) $$, :curso),
  $$ values (1::bigint, 'La Topo', 2::numeric, false), (2::bigint, 'Don Remo', 0::numeric, true) $$,
  'Ranking ordenado con la fila propia marcada');
select is(
  (select pg_get_function_result(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'ranking_desafio'),
  'TABLE(posicion bigint, alias text, progreso numeric, es_propia boolean)',
  'El ranking no tiene ninguna columna que identifique a la persona');
select is_empty(format($$ select * from public.ranking_desafio(%L) $$, :sinr), 'Sin ranking no hay filas');

reset role;
update public.participacion_desafio set progreso = 2 where desafio_id = :curso;
insert into public.participacion_desafio (desafio_id, usuario_id, gimnasio_id, alias_publico, progreso)
  select :curso, m.usuario_id, m.gimnasio_id, 'Socio ' || row_number() over (), 1
    from public.membresia m where m.gimnasio_id = :norte and m.rol = 'socio' and m.estado = 'activa'
     and m.usuario_id not in (:'centro', :'snorte');
select tests.como('socio.centro@ejemplo.test');
select results_eq(
  format($$ select posicion from public.ranking_desafio(%L) limit 3 $$, :curso),
  $$ values (1::bigint), (1::bigint), (3::bigint) $$, 'Los empates comparten puesto');

-- Puesto mayor que 50
reset role;
insert into auth.users (id, email)
  select ('d5300000-0000-4000-9000-' || lpad(g::text, 12, '0'))::uuid, 'relleno' || g || '@ejemplo.test' from generate_series(1, 55) g;
insert into public.perfil (id) select u.id from auth.users u where u.email like 'relleno%' on conflict (id) do nothing;
insert into public.membresia (usuario_id, gimnasio_id, rol, estado)
  select u.id, :norte, 'socio', 'activa' from auth.users u where u.email like 'relleno%';
insert into public.participacion_desafio (desafio_id, usuario_id, gimnasio_id, alias_publico, progreso)
  select :curso, u.id, :norte, replace(u.email, '@ejemplo.test', ''), 3 from auth.users u where u.email like 'relleno%';
select tests.como('socio.centro@ejemplo.test');
select is((select count(*)::integer from public.ranking_desafio(:curso)), 51, '50 primeros más la fila propia');
select is((select posicion from public.ranking_desafio(:curso) where es_propia), 56::bigint, 'La fila propia con su puesto');

-- Socio de baja: no figura
reset role;
update public.membresia set estado = 'baja', baja_en = now() where usuario_id = :'snorte' and gimnasio_id = :norte;
select tests.como('socio.centro@ejemplo.test');
select is_empty(format($$ select 1 from public.ranking_desafio(%L) where alias = 'Don Remo' $$, :curso),
  'Un socio dado de baja no figura');
reset role;
update public.membresia set estado = 'activa', baja_en = null where usuario_id = :'snorte' and gimnasio_id = :norte;

-- Alias oculto
update public.participacion_desafio set alias_oculto = true where desafio_id = :curso and usuario_id = :'centro';
select tests.como('socio.centro@ejemplo.test');
select is((select alias from public.ranking_desafio(:curso) where es_propia), null, 'El alias oculto no se muestra');
select is((tests.fila(:norte, :curso) ->> 'aliasOculto')::boolean, true, 'La persona se entera de que se lo ocultaron');
select throws_ok(format($$ select public.participar_en_desafio(%L, 'la TOPO') $$, :curso), 'P0001', 'ALIAS_INVALIDO',
  'No se puede volver a poner el mismo alias oculto');
select public.participar_en_desafio(:curso, 'Mate Amargo');
select is((tests.fila(:norte, :curso) ->> 'aliasOculto')::boolean, false, 'Con un alias nuevo vuelve a verse');

-- Salir
select lives_ok(format($$ select public.dejar_desafio(%L) $$, :curso), 'Sale del desafío');
select is((tests.fila(:norte, :curso) ->> 'participa')::boolean, false, 'Ya no participa');
reset role;
select tests.anotar(:cerr, :'centro', 'La Topo', 4);
select tests.anotar(:viejo, :'centro', 'La Topo', 2);
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ select public.dejar_desafio(%L) $$, :cerr), 'P0001', 'DESAFIO_TERMINADO',
  'No se puede salir de uno terminado');
select throws_ok(format($$ select public.participar_en_desafio(%L, 'Otro') $$, :viejo), 'P0001', 'DESAFIO_TERMINADO',
  'Cerrado: no se cambia el alias');
select is(tests.fila(:norte, :viejo) ->> 'estado', 'terminado', 'Los terminados en los que participó sí aparecen');

-- Otra cadena
select tests.como('socio.sur@ejemplo.test');
select throws_ok(format($$ select public.participar_en_desafio(%L, 'Intruso') $$, :curso), 'P0001', 'DESAFIO_INEXISTENTE',
  'Otra cadena no puede sumarse ni se entera de que existe');
select throws_ok(format($$ select public.desafios_de_la_app(%L) $$, :norte), 'P0001', 'SIN_PERMISO',
  'Ni listar los desafíos');
select is_empty(format($$ select * from public.ranking_desafio(%L) $$, :curso), 'Ni ver el ranking');

-- Cadena suspendida
reset role;
update public.gimnasio set estado = 'suspendido' where id = :norte;
select tests.como('socio.norte@ejemplo.test');
select throws_ok(format($$ select public.participar_en_desafio(%L, 'Nuevo') $$, :prox), 'P0001', 'CADENA_SUSPENDIDA',
  'Cadena suspendida: no se puede sumar');

select * from finish();
rollback;
