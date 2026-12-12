-- C-42: specs metricas-del-gimnasio — agregados, alcance y privacidad (design D1, D3 a D6).
begin;
\ir _helpers.psql
\ir _metricas.psql

select plan(28);

select tests.persona('m.jefe', :cadena, 'jefe_admin', 400);
select tests.persona('m.admin.a', :cadena, 'admin_sede', 400, array[:sede_a]::uuid[]);
select tests.persona('m.admin.b', :cadena, 'admin_sede', 400, array[:sede_b]::uuid[]);
select tests.persona('m.entrenador', :cadena, 'entrenador', 400, array[:sede_a]::uuid[]);
select tests.persona('n.jefe', :nueva, 'jefe_admin', 30);

-- Seis socios: s1 y s2 en A, s3 en B, s4 a s6 en las dos.
select tests.persona('s1', :cadena, 'socio', 200, array[:sede_a]::uuid[]);
select tests.persona('s2', :cadena, 'socio', 200, array[:sede_a]::uuid[]);
select tests.persona('s3', :cadena, 'socio', 200, array[:sede_b]::uuid[]);
select tests.persona(s, :cadena, 'socio', 200, array[:sede_a, :sede_b]::uuid[]) from unnest(array['s4', 's5', 's6']) s;

select tests.entreno('s1', :cadena, tests.lunes(1) + time '18:30');
select tests.entreno('s1', :cadena, tests.lunes(1) + 3 + time '19:00');
select tests.entreno('s2', :cadena, tests.lunes(1) + time '18:00');
-- Domingo 22:30 local: ya es lunes en UTC.
select tests.entreno('s3', :cadena, tests.lunes(1) + 6 + time '22:30');
select tests.entreno('s1', :cadena, tests.lunes(2) + time '18:00');
select tests.entreno('s4', :cadena, tests.lunes(0) + time '00:00');
-- No cuentan: sin series, y el de quien solo es del equipo.
select tests.entreno('s5', :cadena, tests.lunes(1) + time '10:00', 0);
select tests.entreno('m.entrenador', :cadena, tests.lunes(1) + time '10:00');

create function tests.m(p_sede uuid default null) returns jsonb language sql as $$
  select public.metricas_del_gimnasio('e4200000-0000-4000-8000-000000000001', p_sede);
$$;
create function tests.semanas(p jsonb) returns table (lunes date, socios integer, activos integer, entrenamientos integer)
language sql as $$
  select (s ->> 'lunes')::date, (s ->> 'socios')::integer, (s ->> 'activos')::integer, (s ->> 'entrenamientos')::integer
    from jsonb_array_elements(p -> 'semanas') s;
$$;
create function tests.horarios(p jsonb) returns table (dia integer, franja integer, entrenamientos integer)
language sql as $$
  select (h ->> 'dia')::integer, (h ->> 'franja')::integer, (h ->> 'entrenamientos')::integer
    from jsonb_array_elements(p -> 'horarios') h order by 1, 2;
$$;
grant execute on function tests.m(uuid), tests.semanas(jsonb), tests.horarios(jsonb) to anon, authenticated;

select tests.como('m.jefe@ejemplo.test');
select tests.m() as jefe \gset
select is((:'jefe'::jsonb ->> 'socios')::integer, 6, 'Cuenta los socios activos, no el equipo');
select is((:'jefe'::jsonb ->> 'suficientes')::boolean, true, 'Con 5 o más hay métricas');
select results_eq(
  format($$ select * from tests.semanas(%L::jsonb) $$, :'jefe'),
  $$ values (tests.lunes(2), 6, 1, 1), (tests.lunes(1), 6, 3, 4), (tests.lunes(0), 6, 1, 1) $$,
  'Semanas desde el primer entrenamiento, con la actual; el domingo a la noche queda en su semana');
select results_eq(
  format($$ select * from tests.horarios(%L::jsonb) $$, :'jefe'),
  $$ values (1, 18, 3), (4, 18, 1), (7, 22, 1) $$,
  'Horarios pico de las semanas completas, en la zona de la cadena');
select is((:'jefe'::jsonb ->> 'semanasDeHorarios')::integer, 2, 'Promedio sobre las semanas completas transcurridas');
select is((:'jefe'::jsonb ->> 'enRiesgo')::bigint,
  (select total from public.socios_en_riesgo_panel(:cadena, null, null, 1, 0)),
  'El número de socios en riesgo coincide con la lista');
select is((:'jefe'::jsonb ->> 'umbral')::integer, 10, 'Trae el umbral');

-- Alcance por sede
select is((tests.m(:sede_a) ->> 'socios')::integer, 5, 'El Jefe filtra por sede; quien tiene dos sedes está en las dos');
select tests.como('m.admin.a@ejemplo.test');
select is(tests.m() -> 'semanas', tests.m(:sede_a) -> 'semanas', 'Sin elegir sede, la admin ve solo la suya');
select results_eq(
  $$ select * from tests.semanas(tests.m()) $$,
  $$ values (tests.lunes(2), 5, 1, 1), (tests.lunes(1), 5, 2, 3), (tests.lunes(0), 5, 1, 1) $$,
  'Sede A: sin el socio que solo va a B');
select throws_ok(format($$ select tests.m(%L) $$, :sede_b), 'P0001', 'SIN_PERMISO', 'Admin: sede ajena');

-- Pocos socios
select tests.como('m.admin.b@ejemplo.test');
select is(tests.m() - 'hoy' - 'enRiesgo',
  '{"socios": 4, "suficientes": false, "umbral": 10, "semanas": [], "horarios": [], "semanasDeHorarios": 0, "retencion": []}'::jsonb,
  'Con menos de 5 socios no hay uso, horarios ni retención');

-- Permisos
select tests.como('m.entrenador@ejemplo.test');
select throws_ok($$ select tests.m() $$, 'P0001', 'SIN_PERMISO', 'Entrenador');
select tests.como('s1@ejemplo.test');
select throws_ok($$ select tests.m() $$, 'P0001', 'SIN_PERMISO', 'Socio');
select tests.como('superadmin@ejemplo.test');
select throws_ok($$ select tests.m() $$, 'P0001', 'SIN_PERMISO', 'Superadmin');
select tests.como('jefe.sur@ejemplo.test');
select throws_ok($$ select tests.m() $$, 'P0001', 'SIN_PERMISO', 'Jefa de otra cadena');
select throws_ok(format($$ select public.metricas_del_gimnasio(%L, %L) $$, :sur, :sede_a), 'P0001', 'SIN_PERMISO',
  'Sede de otra cadena');
select tests.anonimo();
select throws_ok($$ select tests.m() $$, '42501', null, 'Sin sesión no se ejecuta');

-- Privacidad de la respuesta
select tests.como('m.jefe@ejemplo.test');
select set_eq(
  format($$ select jsonb_object_keys(%L::jsonb) $$, :'jefe'),
  array['hoy', 'socios', 'suficientes', 'enRiesgo', 'umbral', 'semanas', 'horarios', 'semanasDeHorarios', 'retencion'],
  'La respuesta trae solo esas claves');
select unalike(:'jefe'::text, '%ejemplo.test%'::text, 'Sin emails');
select unalike(:'jefe'::text, '%' || tests.id('s1@ejemplo.test')::text || '%', 'Sin identificadores de socios');
reset role;
insert into public.registro_comida (usuario_id, gimnasio_id, fecha_local, momento)
values (tests.id('s5@ejemplo.test'), :cadena, current_date, 'cena');
select tests.como('m.jefe@ejemplo.test');
select is(tests.m(), :'jefe'::jsonb, 'Registrar comidas no cambia ningún número');
reset role;
select is_empty(
  $$ select p.proname::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'privado')
        and p.proname in ('metricas_del_gimnasio', 'socios_en_riesgo_panel', 'socios_en_riesgo', 'socios_del_alcance')
        and p.prosrc ~* '(comida|alimento|receta|medida|nutricion|agua|foto)' $$,
  'Las funciones no nombran tablas de alimentación, medidas ni fotos');

-- Cadena sin entrenamientos
select tests.como('n.jefe@ejemplo.test');
select is((public.metricas_del_gimnasio(:nueva) ->> 'socios')::integer, 0, 'Cadena nueva sin socios');
reset role;
select tests.persona(s, :nueva, 'socio', 3, array[:sede_n]::uuid[]) from unnest(array['n1', 'n2', 'n3', 'n4', 'n5']) s;
select tests.como('n.jefe@ejemplo.test');
select results_eq(
  format($$ select * from tests.semanas(public.metricas_del_gimnasio(%L)) $$, :nueva),
  $$ values (tests.lunes(0), 5, 0, 0) $$, 'Sin entrenamientos: solo la semana en curso');

-- Retención (en la cadena nueva, que no tiene otros entrenamientos)
reset role;
select tests.persona(x.email, :nueva, 'socio', x.alta, array[:sede_n]::uuid[])
  from (values ('r1', 40), ('r2', 70), ('r3', 40), ('r4', 100), ('r5', 100), ('r6', 20), ('r7', 400),
               ('r8', 100), ('r9', 100), ('r10', 100)) x(email, alta);
select tests.entreno(x.email, :nueva, tests.dia(x.hace) + time '12:00')
  from (values ('r1', 18), ('r2', 60), ('r3', 15), ('r4', 84), ('r4', 42), ('r4', 12), ('r5', 85), ('r6', 1), ('r7', 1),
               ('r8', 50), ('r9', 50), ('r10', 50)) x(email, hace);
select tests.baja('r3', 12);
select tests.como('n.jefe@ejemplo.test');
select results_eq(
  format($$ select (r ->> 'dias')::integer, (r ->> 'grupo')::integer, (r ->> 'retenidos')::integer
             from jsonb_array_elements(public.metricas_del_gimnasio(%L) -> 'retencion') r $$, :nueva),
  $$ values (30, 8, 2), (60, 6, 4), (90, 5, 1) $$,
  'Retención: activo al día N y con un entrenamiento en los 14 días anteriores');
reset role;
delete from public.entrenamiento where usuario_id = tests.id('r10@ejemplo.test');
delete from public.membresia_sede where membresia_id in
  (select id from public.membresia where usuario_id = tests.id('r10@ejemplo.test'));
delete from public.membresia where usuario_id = tests.id('r10@ejemplo.test');
select tests.como('n.jefe@ejemplo.test');
select is(
  (select r -> 'retenidos' from jsonb_array_elements(public.metricas_del_gimnasio(:nueva) -> 'retencion') r
    where r ->> 'dias' = '90'),
  'null'::jsonb, 'Con menos de 5 en el grupo no se informa cuántos quedaron');

-- Con historia más vieja que la ventana, se muestran las 12 semanas completas y la actual.
reset role;
select tests.entreno('s1', :cadena, tests.dia(200) + time '12:00');
select tests.como('m.jefe@ejemplo.test');
select results_eq(
  $$ select jsonb_array_length(tests.m() -> 'semanas'), (tests.m() ->> 'semanasDeHorarios')::integer $$,
  $$ values (13, 12) $$, 'Doce semanas completas y la actual');

select * from finish();
rollback;
