-- C-07: spec canje-de-invitaciones (canje por código y por email, errores, idempotencia,
-- límite de intentos, cadena suspendida) y RLS de intento_canje.
begin;
\ir _helpers.psql

select plan(25);

-- Invitaciones de prueba (Cadena Norte, sede Centro). Códigos con el alfabeto de las invitaciones.
insert into public.invitacion (gimnasio_id, sede_id, codigo, email, rol, usos_max, usos, vence_en, revocada_en)
values
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'VENCDA22', null, 'socio', 10, 0, now() - interval '1 day', null),
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'AGTADA22', null, 'socio', 1, 1, now() + interval '1 day', null),
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'RVCADA22', null, 'socio', 10, 0, now() + interval '1 day', now()),
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'EMALXX22', 'otra.persona@ejemplo.test', 'socio', 1, 0, now() + interval '1 day', null),
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'EMALYY22', 'invitada@ejemplo.test', 'socio', 1, 0, now() + interval '1 day', null),
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'EMALZZ22', 'sin.verificar@ejemplo.test', 'socio', 1, 0, now() + interval '1 day', null);

-- Personas nuevas: una con el email invitado verificado y otra sin verificar.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000000', 'f0000000-0000-4000-8000-000000000201', 'authenticated', 'authenticated',
   'invitada@ejemplo.test', '', now(), '{}'::jsonb, '{"nombre":"Invitada"}'::jsonb, now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'f0000000-0000-4000-8000-000000000202', 'authenticated', 'authenticated',
   'sin.verificar@ejemplo.test', '', null, '{}'::jsonb, '{}'::jsonb, now(), now());

-- Requirement: Códigos rechazados con motivo claro
select tests.como('sin.gimnasio@ejemplo.test');
select is((select resultado from public.canjear_invitacion('SURXA226', 'cadena-norte')), 'INVITACION_INEXISTENTE',
  'Código de otro gimnasio: se informa como inexistente');
select is((select resultado from public.canjear_invitacion('NOEXISTE', 'cadena-norte')), 'INVITACION_INEXISTENTE',
  'Código inexistente');
select is((select resultado from public.canjear_invitacion('VENCDA22', 'cadena-norte')), 'INVITACION_VENCIDA',
  'Código vencido');
select is((select resultado from public.canjear_invitacion('AGTADA22', 'cadena-norte')), 'INVITACION_AGOTADA',
  'Código agotado');
select is((select resultado from public.canjear_invitacion('RVCADA22', 'cadena-norte')), 'INVITACION_INEXISTENTE',
  'Código revocado: se informa como inexistente');
-- Requirement: Invitación atada a un email
select is((select resultado from public.canjear_invitacion('EMALXX22', 'cadena-norte')), 'INVITACION_INEXISTENTE',
  'Otra cuenta usa el código atado a un email: inexistente, sin revelar el email');
select is_empty(
  $$ select 1 from public.membresia where usuario_id = tests.id('sin.gimnasio@ejemplo.test') $$,
  'Ningún rechazo crea membresías'
);

-- Requirement: Canje de un código válido (normaliza minúsculas, espacios y guiones)
select results_eq(
  $$ select resultado, gimnasio_id, rol::text from public.canjear_invitacion(' cntra-226 ', 'cadena-norte') $$,
  $$ values ('OK'::text, 'b0000000-0000-4000-8000-000000000001'::uuid, 'socio') $$,
  'Socio nuevo con código de sede: OK con la cadena y el rol'
);
reset role;
select results_eq(
  $$ select m.estado::text, ms.origen::text, s.nombre
       from public.membresia m
       join public.membresia_sede ms on ms.membresia_id = m.id
       join public.sede s on s.id = ms.sede_id
      where m.usuario_id = tests.id('sin.gimnasio@ejemplo.test') $$,
  $$ values ('activa', 'invitacion', 'Centro'::text) $$,
  'Queda como socia de la sede Centro, con origen invitacion'
);
select is((select usos from public.invitacion where codigo = 'CNTRA226'), 1, 'La invitación descuenta un uso');
select ok(
  exists (select 1 from public.perfil_cadena where usuario_id = tests.id('sin.gimnasio@ejemplo.test')
            and gimnasio_id = 'b0000000-0000-4000-8000-000000000001'),
  'Se crea su perfil en la cadena'
);

-- Requirement: Canje idempotente
select tests.como('sin.gimnasio@ejemplo.test');
select is((select resultado from public.canjear_invitacion('CNTRA226', 'cadena-norte')), 'YA_ERA_MIEMBRO',
  'Mismo usuario dos veces: ya era miembro');
reset role;
select is((select usos from public.invitacion where codigo = 'CNTRA226'), 1, 'El segundo canje no descuenta otro uso');
select is(
  (select count(*)::int from public.membresia where usuario_id = tests.id('sin.gimnasio@ejemplo.test')), 1,
  'Sigue con una sola membresía'
);

select tests.como('socio.baja@ejemplo.test');
select is((select resultado from public.canjear_invitacion('CNTRA226', 'cadena-norte')), 'OK',
  'Socio dado de baja que vuelve: OK');
reset role;
select results_eq(
  $$ select estado::text, baja_en from public.membresia where usuario_id = tests.id('socio.baja@ejemplo.test') $$,
  $$ values ('activa', null::timestamptz) $$,
  'Su membresía vuelve a estar activa'
);

-- Requirement: Canje automático por email
select tests.como('invitada@ejemplo.test');
select is(public.canjear_invitaciones_por_email('cadena-norte'), 1, 'Registro con el email invitado: canjea su invitación');
select is((select count(*)::int from public.membresia where usuario_id = tests.id('invitada@ejemplo.test') and estado = 'activa'), 1,
  'Queda como socia sin escribir el código');
select tests.como('sin.verificar@ejemplo.test');
select is(public.canjear_invitaciones_por_email('cadena-norte'), 0, 'Email sin verificar: no canjea nada');

-- Requirement: Cadena suspendida
reset role;
update public.gimnasio set estado = 'suspendido' where slug = 'cadena-sur';
select tests.como('sin.gimnasio@ejemplo.test');
select is((select resultado from public.canjear_invitacion('SURXA226', 'cadena-sur')), 'CADENA_SUSPENDIDA',
  'Gimnasio suspendido: se rechaza');

-- Requirement: Límite de intentos fallidos (10 en 15 minutos)
select tests.como('socio.sur@ejemplo.test');
select public.canjear_invitacion('NOEXISTE', 'cadena-norte') from generate_series(1, 10);
select throws_ok(
  $$ select * from public.canjear_invitacion('CNTRA226', 'cadena-norte') $$,
  'P0001', 'DEMASIADOS_INTENTOS', 'Probar códigos al azar: el intento 11 se rechaza aunque el código sea válido'
);

-- intento_canje: nadie lo lee ni lo escribe directo
select throws_ok($$ select 1 from public.intento_canje $$, '42501', null, 'intento_canje no se lee directo');

-- Sin sesión no se canjea
select tests.anonimo();
select throws_ok($$ select * from public.canjear_invitacion('CNTRA226', 'cadena-norte') $$, '42501', null,
  'Un pedido sin sesión no puede canjear');

-- C-42: spec socios-del-gimnasio "Fecha de alta al volver".
reset role;
insert into public.invitacion (gimnasio_id, sede_id, codigo, rol, usos_max, vence_en)
values ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'VLVER222', 'socio', 5,
        now() + interval '1 day');
update public.membresia set estado = 'baja', alta_en = now() - interval '2 years', baja_en = now() - interval '1 year'
 where usuario_id = tests.id('socio.baja@ejemplo.test') and gimnasio_id = 'b0000000-0000-4000-8000-000000000001';
update public.membresia set alta_en = now() - interval '2 years'
 where usuario_id = tests.id('socio.centro@ejemplo.test') and rol = 'socio';
select tests.como('socio.baja@ejemplo.test');
select public.canjear_invitacion('VLVER222', 'cadena-norte');
select tests.como('socio.centro@ejemplo.test');
select public.canjear_invitacion('VLVER222', 'cadena-norte');
reset role;
select ok(
  (select alta_en > now() - interval '1 minute' from public.membresia
    where usuario_id = tests.id('socio.baja@ejemplo.test') and gimnasio_id = 'b0000000-0000-4000-8000-000000000001'),
  'Quien vuelve después de una baja renueva su fecha de alta');
select ok(
  (select alta_en < now() - interval '1 year' from public.membresia
    where usuario_id = tests.id('socio.centro@ejemplo.test') and rol = 'socio'),
  'Quien ya era socio conserva su fecha de alta');

select * from finish();
rollback;
