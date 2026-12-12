-- C-42: specs socios-en-riesgo — quién está en riesgo, la lista y el umbral (design D2, D4, D6).
begin;
\ir _helpers.psql
\ir _metricas.psql

select plan(31);

select tests.persona('m.jefe', :cadena, 'jefe_admin', 400);
select tests.persona('m.admin.a', :cadena, 'admin_sede', 400, array[:sede_a]::uuid[]);
select tests.persona('m.admin.ab', :cadena, 'admin_sede', 400, array[:sede_a, :sede_b]::uuid[]);
select tests.persona('m.entrenador', :cadena, 'entrenador', 400, array[:sede_a]::uuid[]);

select tests.persona('r10', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.entreno('r10', :cadena, tests.dia(10) + time '23:30');
select tests.persona('r9', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.entreno('r9', :cadena, tests.dia(9) + time '00:15');
select tests.persona('nuevo', :cadena, 'socio', 4, array[:sede_a]::uuid[]);
select tests.persona('nunca', :cadena, 'socio', 20, array[:sede_b]::uuid[]);
select tests.persona('r45', :cadena, 'socio', 100, array[:sede_b]::uuid[]);
select tests.entreno('r45', :cadena, tests.dia(45) + time '12:00');
select tests.persona('r90', :cadena, 'socio', 200, array[:sede_a, :sede_b]::uuid[]);
select tests.entreno('r90', :cadena, tests.dia(90) + time '12:00');
select tests.persona('debaja', :cadena, 'socio', 200, array[:sede_a]::uuid[]);
select tests.entreno('debaja', :cadena, tests.dia(60) + time '12:00');
select tests.baja('debaja', 30);
-- Ayer abrió un entrenamiento sin series: no cuenta.
select tests.persona('vacio', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.entreno('vacio', :cadena, tests.dia(15) + time '12:00');
select tests.entreno('vacio', :cadena, tests.dia(1) + time '12:00', 0);
-- El de ayer está borrado: no cuenta.
select tests.persona('borrado', :cadena, 'socio', 100, array[:sede_a]::uuid[]);
select tests.entreno('borrado', :cadena, tests.dia(12) + time '12:00');
select tests.entreno('borrado', :cadena, tests.dia(1) + time '12:00') as borrado_id \gset
update public.entrenamiento set borrado_en = now() where id = :'borrado_id';
-- Volvió hace 3 días: su último entrenamiento es anterior al alta.
select tests.persona('volvio', :cadena, 'socio', 3, array[:sede_a]::uuid[]);
select tests.entreno('volvio', :cadena, tests.dia(200) + time '12:00');

-- La lista como la ve el que llama, en orden.
create function tests.lista(p_sede uuid default null, p_tramo text default null)
returns table (socio text, dias integer) language sql as $$
  select tests.corto(x.email), x.dias_sin_entrenar
    from public.socios_en_riesgo_panel('e4200000-0000-4000-8000-000000000001', p_sede, p_tramo, 50, 0) x;
$$;
grant execute on function tests.lista(uuid, text) to anon, authenticated;

select tests.como('m.jefe@ejemplo.test');
select results_eq($$ select * from tests.lista() $$,
  $$ values ('r10', 10), ('borrado', 12), ('vacio', 15), ('r45', 45), ('r90', 90), ('nunca', 20) $$,
  'En riesgo desde N días, los más recientes primero y los que nunca entrenaron al final');
select results_eq(
  format($$ select tests.corto(email), alta, ultimo_entrenamiento, total from public.socios_en_riesgo_panel(%L) limit 1 $$, :cadena),
  format($$ values ('r10', %L::date, %L::date, 6::bigint) $$, tests.dia(100), tests.dia(10)),
  'Trae el alta, la fecha local del último entrenamiento y el total');
select is((select ultimo_entrenamiento from public.socios_en_riesgo_panel(:cadena) where tests.corto(email) = 'nunca'),
  null, 'Quien nunca entrenó no tiene fecha');
select is((select jsonb_array_length(sedes) from public.socios_en_riesgo_panel(:cadena) where tests.corto(email) = 'r90'),
  2, 'Trae las sedes del socio');

-- Filtros y paginación
select results_eq($$ select socio from tests.lista(p_tramo => 'hasta_30') $$,
  $$ values ('r10'), ('borrado'), ('vacio') $$, 'Hasta 30 días');
select results_eq($$ select socio from tests.lista(p_tramo => 'de_31_a_60') $$, $$ values ('r45') $$, 'De 31 a 60 días');
select results_eq($$ select socio from tests.lista(p_tramo => 'mas_de_60') $$, $$ values ('r90') $$, 'Más de 60 días');
select results_eq($$ select socio from tests.lista(p_tramo => 'sin_entrenamientos') $$, $$ values ('nunca') $$,
  'Sin entrenamientos');
select throws_ok($$ select * from tests.lista(p_tramo => 'cualquiera') $$, 'P0001', 'DATOS_INVALIDOS', 'Tramo desconocido');
select results_eq(format($$ select socio from tests.lista(%L) $$, :sede_b),
  $$ values ('r45'), ('r90'), ('nunca') $$, 'Filtro por sede');
select results_eq(
  format($$ select tests.corto(email), total from public.socios_en_riesgo_panel(%L, null, null, 2, 2) $$, :cadena),
  $$ values ('vacio', 6::bigint), ('r45', 6::bigint) $$, 'Paginación con el total');

-- Alcance por rol
select tests.como('m.admin.a@ejemplo.test');
select results_eq($$ select socio from tests.lista() $$,
  $$ values ('r10'), ('borrado'), ('vacio'), ('r90') $$, 'Admin de la sede A: solo su sede');
select throws_ok(format($$ select * from tests.lista(%L) $$, :sede_b), 'P0001', 'SIN_PERMISO', 'Admin: sede ajena');
select tests.como('m.admin.ab@ejemplo.test');
select is((select count(*) from tests.lista()), 6::bigint, 'Admin de dos sedes: las dos, sin repetir');

select tests.como('m.entrenador@ejemplo.test');
select throws_ok($$ select * from tests.lista() $$, 'P0001', 'SIN_PERMISO', 'Entrenador');
select tests.como('r10@ejemplo.test');
select throws_ok($$ select * from tests.lista() $$, 'P0001', 'SIN_PERMISO', 'Socio');
select tests.como('superadmin@ejemplo.test');
select throws_ok($$ select * from tests.lista() $$, 'P0001', 'SIN_PERMISO', 'Superadmin');
select tests.como('jefe.sur@ejemplo.test');
select throws_ok($$ select * from tests.lista() $$, 'P0001', 'SIN_PERMISO', 'Jefa de otra cadena');
select throws_ok(format($$ select * from public.socios_en_riesgo_panel(%L, %L) $$, :sur, :sede_a),
  'P0001', 'SIN_PERMISO', 'Jefa de Sur no usa una sede de otra cadena');
select tests.anonimo();
select throws_ok($$ select * from tests.lista() $$, '42501', null, 'Sin sesión no se ejecuta');

reset role;
select is(
  pg_get_function_result('public.socios_en_riesgo_panel(uuid,uuid,text,integer,integer)'::regprocedure),
  'TABLE(membresia_id uuid, nombre text, apellido text, email text, sedes jsonb, alta date, ultimo_entrenamiento date, dias_sin_entrenar integer, total bigint)',
  'La respuesta no tiene hora, contenido del entrenamiento ni alimentación');

-- Vuelve a entrenar
select tests.entreno('r45', :cadena, tests.dia(0) + time '00:00');
select tests.como('m.jefe@ejemplo.test');
select is_empty($$ select 1 from tests.lista() where socio = 'r45' $$, 'Quien vuelve a entrenar sale de la lista');

-- Umbral
select lives_ok(format($$ select public.panel_guardar_umbral_riesgo(%L, 15) $$, :cadena), 'El Jefe cambia el umbral');
select results_eq($$ select socio from tests.lista() $$, $$ values ('vacio'), ('r90'), ('nunca') $$,
  'La lista usa el umbral nuevo');
select throws_ok(format($$ select public.panel_guardar_umbral_riesgo(%L, 4) $$, :cadena), 'P0001', 'DATOS_INVALIDOS', 'Menos de 5');
select throws_ok(format($$ select public.panel_guardar_umbral_riesgo(%L, 61) $$, :cadena), 'P0001', 'DATOS_INVALIDOS', 'Más de 60');
select throws_ok(format($$ update public.gimnasio set dias_riesgo = 20 where id = %L $$, :cadena), '42501', null,
  'El umbral no se escribe directo en la tabla');
select tests.como('m.admin.a@ejemplo.test');
select throws_ok(format($$ select public.panel_guardar_umbral_riesgo(%L, 20) $$, :cadena), 'P0001', 'SIN_PERMISO',
  'La admin de sede no cambia el umbral');
select tests.como('jefe.sur@ejemplo.test');
select throws_ok(format($$ select public.panel_guardar_umbral_riesgo(%L, 20) $$, :cadena), 'P0001', 'SIN_PERMISO',
  'El Jefe de otra cadena no cambia el umbral');
reset role;
select results_eq(
  format($$ select dias_riesgo::integer from public.gimnasio where id in (%L, %L) order by dias_riesgo $$, :cadena, :norte),
  $$ values (10), (15) $$, 'El umbral cambia solo en su cadena');

update public.gimnasio set estado = 'suspendido' where id = :cadena;
select tests.como('m.jefe@ejemplo.test');
select throws_ok($$ select * from tests.lista() $$, 'P0001', 'CADENA_SUSPENDIDA', 'Cadena suspendida: sin lista');

select * from finish();
rollback;
