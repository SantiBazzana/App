-- C-06: spec consentimientos y roles-y-alcance-por-sede (socios visibles para un entrenador).
begin;
\ir _helpers.psql

select plan(24);

-- Requirement: Términos y privacidad / otorgar
select tests.como('socio.centro@ejemplo.test');
select is_empty($$ select 1 from public.consentimiento $$, 'Un socio nuevo no tiene consentimientos');
select lives_ok($$ select public.otorgar_consentimiento('b0000000-0000-4000-8000-000000000001', 'terminos', 'v1') $$,
  'Acepta los términos v1');
select lives_ok($$ select public.otorgar_consentimiento('b0000000-0000-4000-8000-000000000001', 'terminos', 'v1') $$,
  'Aceptar de nuevo la misma versión no falla');
select is((select count(*)::int from public.consentimiento where tipo = 'terminos'), 1,
  'Aceptar dos veces la misma versión no duplica');

-- Versión nueva: la anterior queda retirada y la nueva vigente
select public.otorgar_consentimiento('b0000000-0000-4000-8000-000000000001', 'terminos', 'v2');
select results_eq(
  $$ select version_texto, retirado_en is null from public.consentimiento where tipo = 'terminos' order by otorgado_en, version_texto $$,
  $$ values ('v1'::text, false), ('v2'::text, true) $$,
  'Versión nueva: la v1 queda retirada y la v2 vigente'
);
select throws_ok($$ select public.retirar_consentimiento('b0000000-0000-4000-8000-000000000001', 'terminos') $$,
  'P0001', 'NO_SE_PUEDE_RETIRAR', 'Términos y privacidad no se retiran desde la app');
select throws_ok($$ select public.otorgar_consentimiento('b0000000-0000-4000-8000-000000000001', 'autorizacion_tutor', 'v1') $$,
  'P0001', 'TIPO_NO_PERMITIDO', 'La autorización del tutor no se otorga por esta vía (C-52)');

-- Requirement: Historial inmutable
select throws_ok($$ insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
                    values (tests.id('socio.centro@ejemplo.test'), 'b0000000-0000-4000-8000-000000000001', 'fotos_ia', 'v1') $$,
  '42501', null, 'No se insertan consentimientos directo');
select throws_ok($$ update public.consentimiento set version_texto = 'trucha' $$, '42501', null, 'No se editan');
select throws_ok($$ delete from public.consentimiento $$, '42501', null, 'No se borran');

-- Requirement: Consentimientos ajenos
select tests.como('socio.norte@ejemplo.test');
select is_empty($$ select 1 from public.consentimiento where usuario_id = tests.id('socio.centro@ejemplo.test') $$,
  'Socio consulta otro socio: no obtiene filas');
select tests.como('admin.centro1@ejemplo.test');
select is_empty($$ select 1 from public.consentimiento $$, 'El staff no lee consentimientos');
select tests.como('superadmin@ejemplo.test');
select ok((select count(*) from public.consentimiento where usuario_id = tests.id('socio.centro@ejemplo.test')) = 2,
  'Auditoría: el superadmin lee el historial completo');

-- Requirement: Socios visibles para un entrenador / Retiro en cualquier momento
select tests.como('entrenador.centro@ejemplo.test');
select is_empty($$ select 1 from public.socios_visibles_entrenador('b0000000-0000-4000-8000-000000000001')
                   where usuario_id = tests.id('socio.centro@ejemplo.test') $$, 'Sin consentimiento: el entrenador no lo ve');
select tests.como('socio.centro@ejemplo.test');
select public.otorgar_consentimiento('b0000000-0000-4000-8000-000000000001', 'compartir_entrenador', 'v1');
select tests.como('entrenador.centro@ejemplo.test');
select results_eq(
  $$ select nombre, apellido from public.socios_visibles_entrenador('b0000000-0000-4000-8000-000000000001')
      where usuario_id = tests.id('socio.centro@ejemplo.test') $$,
  $$ values ('Santiago'::text, 'Socio Centro'::text) $$,
  'Con consentimiento: el entrenador de su sede lo ve'
);
select tests.como('socio.centro@ejemplo.test');
select public.retirar_consentimiento('b0000000-0000-4000-8000-000000000001', 'compartir_entrenador');
select tests.como('entrenador.centro@ejemplo.test');
select is_empty($$ select 1 from public.socios_visibles_entrenador('b0000000-0000-4000-8000-000000000001')
                   where usuario_id = tests.id('socio.centro@ejemplo.test') $$, 'Retirar: deja de verlo en la consulta siguiente');

-- Volver a otorgar: registro nuevo, el anterior sigue retirado
select tests.como('socio.centro@ejemplo.test');
select public.otorgar_consentimiento('b0000000-0000-4000-8000-000000000001', 'compartir_entrenador', 'v1');
select results_eq(
  $$ select count(*)::int, count(*) filter (where retirado_en is null)::int from public.consentimiento where tipo = 'compartir_entrenador' $$,
  $$ values (2, 1) $$,
  'Volver a otorgar: dos registros, uno retirado y uno vigente'
);

-- Requirement: Consentimientos por gimnasio
select tests.como('socio.dos.cadenas@ejemplo.test');
select public.otorgar_consentimiento('b0000000-0000-4000-8000-000000000002', 'compartir_entrenador', 'v1');
select tests.como('entrenador.centro@ejemplo.test');
select is_empty($$ select 1 from public.socios_visibles_entrenador('b0000000-0000-4000-8000-000000000001')
                   where usuario_id = tests.id('socio.dos.cadenas@ejemplo.test') $$,
  'El consentimiento dado en Cadena Sur no vale en Cadena Norte');

-- Requirement: Nutrición bloqueada para menores sin autorización
select tests.como('socio.menor@ejemplo.test');
select throws_ok($$ select public.otorgar_consentimiento('b0000000-0000-4000-8000-000000000001', 'registro_nutricional', 'v1') $$,
  'P0001', 'REQUIERE_AUTORIZACION_TUTOR', 'Socio menor sin autorización: no activa el registro nutricional');
reset role;
update public.perfil_cadena set tutor_autorizado_en = now()
 where usuario_id = tests.id('socio.menor@ejemplo.test') and gimnasio_id = 'b0000000-0000-4000-8000-000000000001';
select tests.como('socio.menor@ejemplo.test');
select lives_ok($$ select public.otorgar_consentimiento('b0000000-0000-4000-8000-000000000001', 'registro_nutricional', 'v1') $$,
  'Con la autorización del tutor sí puede');

-- Solo miembros de la cadena
select tests.como('sin.gimnasio@ejemplo.test');
select throws_ok($$ select public.otorgar_consentimiento('b0000000-0000-4000-8000-000000000001', 'fotos_ia', 'v1') $$,
  'P0001', 'NO_ES_MIEMBRO', 'Alguien que no es de la cadena no otorga consentimientos en ella');

-- Cadena suspendida: no se otorga, pero retirar siempre se puede
reset role;
update public.gimnasio set estado = 'suspendido' where id = 'b0000000-0000-4000-8000-000000000001';
select tests.como('socio.centro@ejemplo.test');
select throws_ok($$ select public.otorgar_consentimiento('b0000000-0000-4000-8000-000000000001', 'fotos_ia', 'v1') $$,
  'P0001', 'CADENA_SUSPENDIDA', 'Cadena suspendida: no se otorgan consentimientos nuevos');
select lives_ok($$ select public.retirar_consentimiento('b0000000-0000-4000-8000-000000000001', 'compartir_entrenador') $$,
  'Cadena suspendida: retirar un consentimiento siempre se puede');

-- Sin sesión
select tests.anonimo();
select throws_ok($$ select 1 from public.consentimiento $$, '42501', null, 'Un pedido sin sesión no lee consentimientos');

select * from finish();
rollback;
