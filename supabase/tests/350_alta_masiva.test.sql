-- C-08: spec alta-masiva-de-socios (lote, duplicados, envíos, reenvío, avance, RLS)
-- y el requirement "Nombre y estado de envío de una invitación individual" de invitaciones-a-la-cadena.
begin;
\ir _helpers.psql

select plan(30);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set centro '''c0000000-0000-4000-8000-000000000001'''
\set sede_norte '''c0000000-0000-4000-8000-000000000002'''
\set vieja  '''c0000000-0000-4000-8000-000000000004'''
\set unica  '''c0000000-0000-4000-8000-000000000003'''

-- -----------------------------------------------------------------------------
-- Requirement: Validación del listado antes de confirmar (lo que resuelve la base)
-- -----------------------------------------------------------------------------
select tests.como('superadmin@ejemplo.test');
select results_eq(
  format($$ select email, motivo from public.admin_plataforma_revisar_alta_masiva(%L,
    array['socio.centro@ejemplo.test', 'Nueva.Socia@ejemplo.test', 'libre@ejemplo.test']) order by email $$, :norte),
  $$ values ('nueva.socia@ejemplo.test'::text, 'YA_INVITADO'::text), ('socio.centro@ejemplo.test', 'YA_ES_SOCIO') $$,
  'Revisar: marca a quien ya es socio y a quien ya tiene una invitación vigente (sin distinguir mayúsculas)');
select is((select count(*)::int from public.invitacion where lote_id is not null), 0, 'Revisar no crea nada');

-- -----------------------------------------------------------------------------
-- Requirement: Lote de invitaciones individuales
-- -----------------------------------------------------------------------------
select public.admin_plataforma_alta_masiva(:norte, 'socios-norte.csv', jsonb_build_array(
    jsonb_build_object('nombre', 'Ana Ejemplo', 'email', 'Ana.Ejemplo@ejemplo.test', 'sedeId', :centro),
    jsonb_build_object('nombre', 'Marcos Prueba', 'email', 'marcos.prueba@ejemplo.test', 'sedeId', :sede_norte),
    jsonb_build_object('nombre', 'Lucía Demo', 'email', 'lucia.demo@ejemplo.test', 'sedeId', :centro),
    jsonb_build_object('nombre', 'Repetida', 'email', 'lucia.demo@ejemplo.test', 'sedeId', :centro),
    jsonb_build_object('nombre', 'Santiago', 'email', 'socio.centro@ejemplo.test', 'sedeId', :centro),
    jsonb_build_object('nombre', 'Invitada', 'email', 'nueva.socia@ejemplo.test', 'sedeId', :centro),
    jsonb_build_object('nombre', 'Cerrada', 'email', 'cerrada@ejemplo.test', 'sedeId', :vieja),
    jsonb_build_object('nombre', 'Ajena', 'email', 'ajena@ejemplo.test', 'sedeId', :unica),
    jsonb_build_object('nombre', '', 'email', 'sin.nombre@ejemplo.test', 'sedeId', :centro),
    jsonb_build_object('nombre', 'Mal', 'email', 'mal@', 'sedeId', :centro)
  ), 2) as resultado \gset

select is((:'resultado'::jsonb ->> 'invitadas')::int, 3, 'Confirmar el lote: 3 invitaciones');
select results_eq(
  format($$ select s ->> 'email', s ->> 'motivo' from jsonb_array_elements(%L::jsonb -> 'salteadas') s order by 1 $$, :'resultado'),
  $$ values ('ajena@ejemplo.test'::text, 'SEDE_INVALIDA'::text), ('cerrada@ejemplo.test', 'SEDE_INVALIDA'),
            ('lucia.demo@ejemplo.test', 'EMAIL_REPETIDO'), ('mal@', 'EMAIL_INVALIDO'),
            ('nueva.socia@ejemplo.test', 'YA_INVITADO'), ('sin.nombre@ejemplo.test', 'NOMBRE_VACIO'),
            ('socio.centro@ejemplo.test', 'YA_ES_SOCIO') $$,
  'Lo que no se invita vuelve con su motivo (la base no confía en el reporte del navegador)');

select (:'resultado'::jsonb ->> 'loteId') as lote \gset
select results_eq(
  format($$ select email, nombre_invitado, rol::text, usos_max, sede_id, envios, enviada_en is null
              from public.invitacion where lote_id = %L order by email $$, :'lote'),
  format($$ values ('ana.ejemplo@ejemplo.test'::text, 'Ana Ejemplo'::text, 'socio'::text, 1, %L::uuid, 0, true),
                   ('lucia.demo@ejemplo.test', 'Lucía Demo', 'socio', 1, %L::uuid, 0, true),
                   ('marcos.prueba@ejemplo.test', 'Marcos Prueba', 'socio', 1, %L::uuid, 0, true) $$,
    :centro, :centro, :sede_norte),
  'Una invitación de socio de un uso por email, con su nombre y su sede, sin enviar');
select ok(
  (select bool_and(vence_en between now() + interval '29 days 23 hours' and now() + interval '30 days 1 hour')
     from public.invitacion where lote_id = :'lote'),
  'Vencen a los 30 días');
select is((select count(distinct codigo)::int from public.invitacion where lote_id = :'lote'), 3, 'Cada una con su código');
select results_eq(
  format($$ select nombre_archivo, invitadas, salteadas, filas_con_error from public.lote_alta where id = %L $$, :'lote'),
  $$ values ('socios-norte.csv'::text, 3, 7, 2) $$,
  'El lote guarda el archivo y las cantidades');

select throws_ok(
  format($$ select public.admin_plataforma_alta_masiva(%L, 'x.csv',
    (select jsonb_agg(jsonb_build_object('nombre', 'P' || g, 'email', 'p' || g || '@ejemplo.test', 'sedeId', %L))
       from generate_series(1, 5001) g), 0) $$, :norte, :centro),
  'P0001', 'DEMASIADAS_FILAS', 'Más de 5000 filas: se rechaza entero');

reset role;
update public.gimnasio set estado = 'suspendido' where id = :sur;
select tests.como('superadmin@ejemplo.test');
select throws_ok(
  format($$ select public.admin_plataforma_alta_masiva(%L, 'x.csv', '[]'::jsonb, 0) $$, :sur),
  'P0001', 'CADENA_SUSPENDIDA', 'No se invita en bloque a una cadena suspendida');

-- Registro sin datos personales
select is(
  (select detalle from public.accion_plataforma where accion = 'alta_masiva'),
  jsonb_build_object('loteId', :'lote', 'invitadas', 3, 'salteadas', 7, 'filasConError', 2),
  'Registro sin datos personales: el lote y las cantidades');

-- -----------------------------------------------------------------------------
-- Requirement: Mail de invitación a cada persona (estado de envío)
-- -----------------------------------------------------------------------------
select id as ana from public.invitacion where lote_id = :'lote' and email = 'ana.ejemplo@ejemplo.test' \gset
select id as marcos from public.invitacion where lote_id = :'lote' and email = 'marcos.prueba@ejemplo.test' \gset
select id as lucia from public.invitacion where lote_id = :'lote' and email = 'lucia.demo@ejemplo.test' \gset

select public.admin_plataforma_registrar_envios(array[:'ana', :'marcos']::uuid[], null);
select public.admin_plataforma_registrar_envios(array[:'lucia']::uuid[], 'Buzón inexistente');
select results_eq(
  format($$ select email, envios, enviada_en is not null, error_envio from public.invitacion where lote_id = %L order by email $$, :'lote'),
  $$ values ('ana.ejemplo@ejemplo.test'::text, 1, true, null::text), ('lucia.demo@ejemplo.test', 0, false, 'Buzón inexistente'),
            ('marcos.prueba@ejemplo.test', 1, true, null) $$,
  'Mails enviados y falla de envío quedan registrados por invitación');

-- -----------------------------------------------------------------------------
-- Requirement: Avance del lote
-- -----------------------------------------------------------------------------
-- Ana se registra con su email verificado en la app de la cadena.
reset role;
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
values ('f0000000-0000-4000-8000-000000000081', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'ana.ejemplo@ejemplo.test', '', now(), '{"nombre":"Ana"}'::jsonb, now(), now());
select tests.como('ana.ejemplo@ejemplo.test');
select is(public.canjear_invitaciones_por_email('cadena-norte'), 1,
  'Canje de una invitación del lote: entra sin escribir el código');
select is(
  (select ms.sede_id from public.membresia m join public.membresia_sede ms on ms.membresia_id = m.id
    where m.usuario_id = tests.id('ana.ejemplo@ejemplo.test') and m.gimnasio_id = :norte),
  :centro::uuid, 'Queda como socia de la sede de su fila');

select tests.como('superadmin@ejemplo.test');
-- Una cuarta persona vencida y sin enviar, para ver todos los estados.
reset role;
insert into public.invitacion (gimnasio_id, sede_id, codigo, email, rol, usos_max, vence_en, lote_id, nombre_invitado)
values (:norte, :centro, 'VNCLTE26', 'valeria@ejemplo.test', 'socio', 1, now() - interval '1 day', :'lote', 'Valeria'),
       (:norte, :centro, 'SNVLTE26', 'tomas@ejemplo.test', 'socio', 1, now() + interval '30 days', :'lote', 'Tomás');
select tests.como('superadmin@ejemplo.test');
select results_eq(
  format($$ select email, estado from public.admin_plataforma_invitaciones_lote(%L) order by email $$, :'lote'),
  $$ values ('ana.ejemplo@ejemplo.test'::text, 'sumada'::text), ('lucia.demo@ejemplo.test', 'error_envio'),
            ('marcos.prueba@ejemplo.test', 'pendiente'), ('tomas@ejemplo.test', 'sin_enviar'),
            ('valeria@ejemplo.test', 'vencida') $$,
  'Ver el avance: cada persona con su estado');
select results_eq(
  format($$ select id, nombre_archivo, invitadas, sumadas, creado_por from public.admin_plataforma_lotes(%L) $$, :norte),
  format($$ values (%L::uuid, 'socios-norte.csv'::text, 3, 1, 'superadmin@ejemplo.test'::text) $$, :'lote'),
  'Lotes de la cadena: con quién lo creó y cuántas personas se sumaron');

-- -----------------------------------------------------------------------------
-- Requirement: Reenvío de invitaciones
-- -----------------------------------------------------------------------------
select id as valeria from public.invitacion where codigo = 'VNCLTE26' \gset
select id as tomas from public.invitacion where codigo = 'SNVLTE26' \gset
select results_eq(
  format($$ select id from public.admin_plataforma_preparar_reenvio(array[%L, %L, %L, %L, %L]::uuid[]) order by id $$,
    :'ana', :'marcos', :'lucia', :'valeria', :'tomas'),
  format($$ select unnest(array[%L, %L, %L]::uuid[]) order by 1 $$, :'lucia', :'valeria', :'tomas'),
  'Reenviar a pendientes: no a la ya sumada ni a quien recibió un mail hace menos de 10 minutos');
select ok(
  (select vence_en > now() + interval '29 days' from public.invitacion where id = :'valeria'),
  'Reenviar una vencida: su vencimiento pasa a 30 días desde ahora');
select is((select codigo from public.invitacion where id = :'valeria'), 'VNCLTE26', 'Se reenvía el mismo código');

reset role;
update public.invitacion set enviada_en = now() - interval '11 minutes' where id = :'marcos';
select tests.como('superadmin@ejemplo.test');
select results_eq(
  format($$ select id from public.admin_plataforma_preparar_reenvio(array[%L]::uuid[]) $$, :'marcos'),
  format($$ values (%L::uuid) $$, :'marcos'),
  'Pasados 10 minutos se puede reenviar');
select is(
  (select detalle ->> 'cantidad' from public.accion_plataforma where accion = 'reenviar_invitaciones' order by id limit 1),
  '3', 'El reenvío queda registrado con la cantidad');

select throws_ok(
  format($$ select public.admin_plataforma_registrar_envios(array[%L]::uuid[], null) $$, :'ana'),
  'P0001', 'INVITACION_NO_ENVIABLE', 'Solo se registran envíos de invitaciones individuales sin canjear');

-- -----------------------------------------------------------------------------
-- Requirement: Datos del listado solo para invitar (RLS)
-- -----------------------------------------------------------------------------
select tests.como('jefe.sur@ejemplo.test');
select is_empty(format($$ select 1 from public.invitacion where lote_id = %L $$, :'lote'),
  'Otra cadena no ve ninguna invitación del lote');
select is_empty($$ select 1 from public.lote_alta $$, 'Otra cadena no ve los lotes');
select tests.como('jefe.norte@ejemplo.test');
select isnt_empty($$ select 1 from public.lote_alta $$, 'El Jefe de la cadena ve los lotes de su cadena (C-36)');
select tests.como('socio.norte@ejemplo.test');
select is_empty(format($$ select nombre_invitado from public.invitacion where lote_id = %L $$, :'lote'),
  'Socio de la cadena: ningún nombre de invitado');
select throws_ok(
  $$ insert into public.lote_alta (gimnasio_id, nombre_archivo) values ('b0000000-0000-4000-8000-000000000001', 'x.csv') $$,
  '42501', null, 'Nadie crea lotes directo');
select tests.como('superadmin@ejemplo.test');
select throws_ok(
  format($$ update public.invitacion set nombre_invitado = 'Otro' where id = %L $$, :'marcos'),
  '42501', null, 'Ni el superadmin edita invitaciones directo');
select tests.anonimo();
select throws_ok($$ select 1 from public.lote_alta $$, '42501', null, 'Sin sesión no se leen lotes');

-- Columnas: un nombre de invitado solo con email.
reset role;
select throws_ok(
  format($$ insert into public.invitacion (gimnasio_id, codigo, rol, usos_max, vence_en, nombre_invitado)
            values (%L, 'NMBRSN26', 'socio', 10, now() + interval '1 day', 'Sin email') $$, :norte),
  '23514', null, 'Nombre de invitado solo en invitaciones individuales');

select * from finish();
rollback;
