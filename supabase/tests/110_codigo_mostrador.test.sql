-- C-07 D9: código de mostrador temporal (spec invitaciones-a-la-cadena).
begin;
\ir _helpers.psql

select plan(14);

-- Requirement: Código de mostrador temporal — permisos
select tests.como('admin.centro1@ejemplo.test');
create temporary table abierto on commit drop as
  select * from public.abrir_codigo_mostrador('c0000000-0000-4000-8000-000000000001');
grant select on abierto to authenticated;
reset role;
select results_eq(
  $$ select i.rol::text, i.usos_max, s.nombre, i.vence_en between now() + interval '14 minutes' and now() + interval '16 minutes'
       from abierto a join public.invitacion i on i.id = a.id join public.sede s on s.id = i.sede_id $$,
  $$ values ('socio', null::integer, 'Centro'::text, true) $$,
  'Generar el código: socio, sede Centro, usos ilimitados y 15 minutos de vigencia'
);

select tests.como('admin.centro1@ejemplo.test');
select throws_ok($$ select * from public.abrir_codigo_mostrador('c0000000-0000-4000-8000-000000000002') $$,
  'P0001', 'SIN_PERMISO', 'Admin de sede: no puede abrir un código de otra sede');
select tests.como('entrenador.centro@ejemplo.test');
select throws_ok($$ select * from public.abrir_codigo_mostrador('c0000000-0000-4000-8000-000000000001') $$,
  'P0001', 'SIN_PERMISO', 'Entrenador: no puede generar códigos');
select tests.como('socio.centro@ejemplo.test');
select throws_ok($$ select * from public.abrir_codigo_mostrador('c0000000-0000-4000-8000-000000000001') $$,
  'P0001', 'SIN_PERMISO', 'Socio: no puede generar códigos');
select tests.como('jefe.norte@ejemplo.test');
select is((select count(*)::int from public.abrir_codigo_mostrador('c0000000-0000-4000-8000-000000000002')), 1,
  'Jefe de Administradores: abre un código para cualquier sede de su cadena');

-- Varias personas a la vez
select tests.como('sin.gimnasio@ejemplo.test');
select is((select resultado from public.canjear_invitacion((select codigo from abierto), 'cadena-norte')), 'OK', 'Primera persona');
select tests.como('socio.sur@ejemplo.test');
select is((select resultado from public.canjear_invitacion((select codigo from abierto), 'cadena-norte')), 'OK', 'Segunda persona');
select tests.como('socio.dos.cadenas@ejemplo.test');
select is((select resultado from public.canjear_invitacion((select codigo from abierto), 'cadena-norte')), 'YA_ERA_MIEMBRO',
  'Tercera persona que ya era socia: no cambia nada');

-- Renovar: solo quien lo abrió
select tests.como('admin.centro2@ejemplo.test');
select throws_ok($$ select public.renovar_codigo_mostrador((select id from abierto)) $$,
  'P0001', 'CODIGO_NO_ENCONTRADO', 'Otro admin no puede renovar el código');
select tests.como('admin.centro1@ejemplo.test');
select ok(public.renovar_codigo_mostrador((select id from abierto)) > now() + interval '14 minutes',
  'Quien lo abrió lo renueva por 15 minutos más');

-- App cerrada de golpe: vence solo
reset role;
update public.invitacion set vence_en = now() - interval '1 minute' where id = (select id from abierto);
-- La profesional es de la cadena pero no socia: el código le aplicaría si no estuviera vencido.
select tests.como('profesional@ejemplo.test');
select is((select resultado from public.canjear_invitacion((select codigo from abierto), 'cadena-norte')), 'INVITACION_VENCIDA',
  'App cerrada de golpe: a los 15 minutos sin renovarse vence');
reset role;
update public.invitacion set vence_en = now() + interval '15 minutes' where id = (select id from abierto);

-- Cerrar la ventana
select tests.como('admin.centro1@ejemplo.test');
select lives_ok($$ select public.cerrar_codigo_mostrador((select id from abierto)) $$, 'Quien lo abrió lo cierra');
select tests.como('profesional@ejemplo.test');
select is((select resultado from public.canjear_invitacion((select codigo from abierto), 'cadena-norte')), 'INVITACION_INEXISTENTE',
  'Cerrar la ventana: el código deja de funcionar');
select tests.como('admin.centro1@ejemplo.test');
select throws_ok($$ select public.renovar_codigo_mostrador((select id from abierto)) $$,
  'P0001', 'CODIGO_NO_ENCONTRADO', 'Un código cerrado no se puede renovar');

select * from finish();
rollback;
