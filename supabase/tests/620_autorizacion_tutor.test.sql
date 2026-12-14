-- C-52: spec autorizacion-del-tutor (y deltas de consentimientos, identidad-y-perfil y datos-del-titular).
-- socio.menor es de Cadena Norte, sede Norte (se verifica abajo); los pedidos del servidor corren como postgres.
begin;
\ir _helpers.psql

select no_plan();

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
select tests.id('socio.menor@ejemplo.test') as menor \gset
select tests.id('socio.centro@ejemplo.test') as adulto \gset

-- Un token conocido: la base solo recibe y guarda su SHA-256 en hexadecimal.
create function tests.hash(p text) returns text language sql immutable as $$
  select encode(extensions.digest(p, 'sha256'), 'hex') $$;
grant execute on function tests.hash(text) to anon, authenticated;

-- El pedido lo crea el servidor (él genera el token). Este atajo lo corre como dueño para Mateo.
create function tests.pedir(p_token text, p_email text default 'tutora@ejemplo.test',
                            p_gimnasio uuid default 'b0000000-0000-4000-8000-000000000001', p_usuario text default 'socio.menor@ejemplo.test')
returns void language sql security definer set search_path = '' as $$
  select public.pedir_autorizacion_tutor_email(tests.id(p_usuario), p_gimnasio, p_email, p_token) $$;
grant execute on function tests.pedir(text, text, uuid, text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Fecha de nacimiento fija (D2)
-- -----------------------------------------------------------------------------
select tests.como('socio.menor@ejemplo.test');
select throws_ok($$ update public.perfil_cadena set fecha_nacimiento = '1990-01-01' where usuario_id = auth.uid() $$,
  'P0001', 'FECHA_NACIMIENTO_FIJA', 'Un menor no puede cambiar su fecha para figurar como adulto');
select throws_ok($$ update public.perfil_cadena set fecha_nacimiento = null where usuario_id = auth.uid() $$,
  'P0001', 'FECHA_NACIMIENTO_FIJA', 'Tampoco puede vaciarla');
select lives_ok($$ update public.perfil_cadena set altura_cm = 171, fecha_nacimiento = '2010-05-01' where usuario_id = auth.uid() $$,
  'Editar otros datos con la misma fecha no falla');

reset role;
update public.perfil_cadena set fecha_nacimiento = null where usuario_id = tests.id('socio.norte@ejemplo.test');
select tests.como('socio.norte@ejemplo.test');
select throws_ok($$ select public.otorgar_consentimiento('b0000000-0000-4000-8000-000000000001', 'registro_nutricional', 'v1') $$,
  'P0001', 'FALTA_FECHA_NACIMIENTO', 'Sin fecha de nacimiento no se activa el registro nutricional');
select throws_ok($$ update public.perfil_cadena set fecha_nacimiento = current_date + 1 where usuario_id = auth.uid() $$,
  'P0001', 'FECHA_NACIMIENTO_INVALIDA', 'No se carga una fecha futura');
select lives_ok($$ update public.perfil_cadena set fecha_nacimiento = '1992-03-04' where usuario_id = auth.uid() $$,
  'La fecha vacía se puede cargar una vez');
select lives_ok($$ select public.otorgar_consentimiento('b0000000-0000-4000-8000-000000000001', 'registro_nutricional', 'v1') $$,
  'Con fecha de adulto, sí se activa');

-- -----------------------------------------------------------------------------
-- Pedido por email
-- -----------------------------------------------------------------------------
select tests.como('socio.menor@ejemplo.test');
select throws_ok($$ select public.pedir_autorizacion_tutor_email(auth.uid(), 'b0000000-0000-4000-8000-000000000001', 'tutora@ejemplo.test', tests.hash('mio')) $$,
  '42501', null, 'El menor no crea un pedido con un token que él conozca: solo el servidor');
select throws_ok($$ select tests.pedir(tests.hash('x'), p_usuario => 'socio.centro@ejemplo.test') $$, 'P0001', 'NO_ES_MENOR', 'Un adulto no pide autorización');
select throws_ok(format($$ select tests.pedir(tests.hash('x'), p_gimnasio => %L) $$, :sur), 'P0001', 'NO_ES_MIEMBRO', 'No se pide en una cadena ajena');
select throws_ok($$ select tests.pedir(tests.hash('x'), ' Socio.Menor@ejemplo.test ') $$, 'P0001', 'EMAIL_PROPIO', 'No vale su propio email');
select throws_ok($$ select tests.pedir(tests.hash('x'), 'socio.menor+mama@ejemplo.test') $$, 'P0001', 'EMAIL_PROPIO', 'Ni su email con +etiqueta');
select throws_ok($$ select tests.pedir(tests.hash('x'), 'no-es-un-email') $$, 'P0001', 'EMAIL_INVALIDO', 'El email tiene que ser válido');
select throws_ok($$ select tests.pedir('token-en-claro') $$, 'P0001', 'TOKEN_INVALIDO', 'La base no acepta un token que no sea un hash');
select lives_ok($$ select tests.pedir(tests.hash('uno'), 'Tutora@ejemplo.test') $$, 'Pedido enviado');
select results_eq(format($$ select estado, email_enmascarado, envios_restantes from public.mi_autorizacion_tutor(%L) $$, :norte),
  $$ values ('pendiente'::text, 'tu•••@ejemplo.test'::text, 2) $$, 'El menor ve el estado y el email enmascarado');
select throws_ok($$ select 1 from public.pedido_autorizacion_tutor $$, '42501', null, 'No lee la tabla de pedidos');
select throws_ok($$ select 1 from public.autorizacion_tutor $$, '42501', null, 'Ni la de autorizaciones');

-- Reenvío: anula el enlace anterior
select tests.pedir(tests.hash('dos'));
reset role;
select is((select count(*)::int from public.ver_pedido_tutor(tests.hash('uno'))), 0, 'El primer enlace ya no sirve');
select results_eq($$ select nombre, inicial_apellido, gimnasio_id from public.ver_pedido_tutor(tests.hash('dos')) $$,
  $$ values ('Mateo'::text, 'S'::text, 'b0000000-0000-4000-8000-000000000001'::uuid) $$,
  'El tutor ve el nombre, la inicial y la cadena');
select is((select count(*)::int from public.ver_pedido_tutor(tests.hash('dos'))), 1, 'Abrir el enlace no lo gasta');

-- Un envío que falló no cuenta para el límite ni deja un pedido vivo
select tests.como('socio.menor@ejemplo.test');
select tests.pedir(tests.hash('fallido'));
reset role;
select public.anular_pedido_tutor(tests.hash('fallido'));
select tests.como('socio.menor@ejemplo.test');
select results_eq(format($$ select estado, envios_restantes from public.mi_autorizacion_tutor(%L) $$, :norte),
  $$ values ('sin_pedido'::text, 1) $$, 'Envío fallido: no queda pendiente ni gasta un envío');
select tests.pedir(tests.hash('tres'));
select throws_ok($$ select tests.pedir(tests.hash('cuatro')) $$,
  'P0001', 'DEMASIADOS_ENVIOS', 'El cuarto envío del día se rechaza');

-- -----------------------------------------------------------------------------
-- Respuesta del tutor
-- -----------------------------------------------------------------------------
select throws_ok(format($$ select public.responder_pedido_tutor(%L, true, 'Yo Mismo', 'madre', true, 'v1', %L, null, null) $$, tests.hash('tres'), tests.hash('r')),
  '42501', null, 'El menor no puede responder su pedido');
reset role;
select is(public.responder_pedido_tutor(tests.hash('tres'), true, 'Laura García', 'madre', false, 'v1', tests.hash('r'), null, null) ->> 'resultado',
  'FALTA_DECLARACION', 'Sin la declaración no se autoriza');
select is(public.responder_pedido_tutor(tests.hash('tres'), true, ' ', 'madre', true, 'v1', tests.hash('r'), null, null) ->> 'resultado',
  'DATOS_INVALIDOS', 'Sin nombre no se autoriza');
select is(public.responder_pedido_tutor(tests.hash('tres'), true, 'Laura García', 'amiga', true, 'v1', tests.hash('r'), null, null) ->> 'resultado',
  'DATOS_INVALIDOS', 'Con otro vínculo tampoco');
select is(public.responder_pedido_tutor(tests.hash('inventado'), true, 'Laura García', 'madre', true, 'v1', tests.hash('r'), null, null) ->> 'resultado',
  'ENLACE_INVALIDO', 'Un token inventado no sirve');
select is(public.responder_pedido_tutor(tests.hash('tres'), true, 'Laura García', 'madre', true, 'v1', tests.hash('r'), '10.0.0.1', 'Navegador') - 'email',
  '{"resultado":"AUTORIZADO","nombre":"Mateo","gimnasioId":"b0000000-0000-4000-8000-000000000001"}'::jsonb, 'El tutor autoriza');
select is(public.responder_pedido_tutor(tests.hash('tres'), true, 'Laura García', 'madre', true, 'v1', tests.hash('r2'), null, null) ->> 'resultado',
  'ENLACE_INVALIDO', 'Una segunda respuesta no sirve');
select isnt((select tutor_autorizado_en from public.perfil_cadena where usuario_id = :'menor' and gimnasio_id = :norte), null,
  'Queda la fecha de autorización');
select results_eq(format($$ select version_texto, ip, user_agent from public.consentimiento where usuario_id = %L and tipo = 'autorizacion_tutor' and retirado_en is null $$, :'menor'),
  $$ values ('v1'::text, '10.0.0.1'::text, 'Navegador'::text) $$, 'Y el consentimiento, con la IP y el dispositivo del tutor');
select is((select count(*)::int from public.consentimiento where usuario_id = :'menor' and tipo = 'registro_nutricional'), 0,
  'Autorizar no activa el registro por él (D8)');
select ok(not exists (select 1 from public.pedido_autorizacion_tutor where token_hash in ('tres', 'uno')), 'No se guarda ningún token en claro');

select tests.como('socio.menor@ejemplo.test');
select is((select estado from public.mi_autorizacion_tutor(:norte)), 'autorizada'::text, 'El menor ve que está autorizado');
select throws_ok($$ select tests.pedir(tests.hash('y')) $$,
  'P0001', 'YA_AUTORIZADO', 'Ya autorizado: no pide otra vez');
select public.otorgar_consentimiento(:norte, 'registro_nutricional', 'v1');
select public.otorgar_consentimiento(:norte, 'fotos_ia', 'v1');
select throws_ok(format($$ insert into public.meta_nutricional (usuario_id, gimnasio_id, objetivo) values (%L, %L, 'bajar_grasa') $$, :'menor', :norte),
  null, null, 'La autorización no habilita bajar grasa');

-- -----------------------------------------------------------------------------
-- Revocación
-- -----------------------------------------------------------------------------
select throws_ok($$ select public.revocar_por_tutor('x') $$, '42501', null, 'El menor no revoca con la función del tutor');
reset role;
select is((select count(*)::int from public.ver_autorizacion_tutor(tests.hash('r'))), 1, 'El enlace de revocar muestra la autorización');
select is(public.revocar_por_tutor(tests.hash('otro')), false, 'Un enlace de revocar inventado no hace nada');
select is(public.revocar_por_tutor(tests.hash('r')), true, 'El tutor revoca');
select is(public.revocar_por_tutor(tests.hash('r')), false, 'Solo una vez');
select is_empty(format($$ select tipo from public.consentimiento where usuario_id = %L and retirado_en is null
  and tipo in ('autorizacion_tutor', 'registro_nutricional', 'fotos_ia') $$, :'menor'), 'Revocar corta los tres consentimientos');
select is((select tutor_autorizado_en from public.perfil_cadena where usuario_id = :'menor' and gimnasio_id = :norte), null, 'Y la marca del perfil');
select tests.como('socio.menor@ejemplo.test');
select throws_ok(format($$ select public.otorgar_consentimiento(%L, 'registro_nutricional', 'v1') $$, :norte),
  'P0001', 'REQUIERE_AUTORIZACION_TUTOR', 'El menor no la restaura');

-- "No autorizo" y vencimiento
reset role;
update public.pedido_autorizacion_tutor set creado_en = creado_en - interval '2 days', vence_en = vence_en - interval '2 days';
select tests.como('socio.menor@ejemplo.test');
select tests.pedir(tests.hash('rechazo'));
reset role;
select is(public.responder_pedido_tutor(tests.hash('rechazo'), false, null, null, false, 'v1', null, null, null) ->> 'resultado', 'RECHAZADO', 'El tutor no autoriza');
select is((select count(*)::int from public.ver_pedido_tutor(tests.hash('rechazo'))), 0, 'Y el enlace deja de servir');
select is((select tutor_autorizado_en from public.perfil_cadena where usuario_id = :'menor' and gimnasio_id = :norte), null, 'No quedó autorizado');
select tests.como('socio.menor@ejemplo.test');
select is((select estado from public.mi_autorizacion_tutor(:norte)), 'rechazada'::text, 'El menor ve que no se autorizó');
select tests.pedir(tests.hash('vence'));
reset role;
select ok((select vence_en between now() + interval '71 hours' and now() + interval '73 hours' from public.pedido_autorizacion_tutor where token_hash = tests.hash('vence')), 'Vence a las 72 horas');
update public.pedido_autorizacion_tutor set vence_en = now() - interval '1 minute' where token_hash = tests.hash('vence');
select is(public.responder_pedido_tutor(tests.hash('vence'), true, 'Laura García', 'madre', true, 'v1', tests.hash('z'), null, null) ->> 'resultado',
  'ENLACE_INVALIDO', 'Un enlace vencido no sirve');

-- -----------------------------------------------------------------------------
-- Recepción. La sede del menor: un admin de esa sede y uno de otra.
-- -----------------------------------------------------------------------------
select s.id as sede_menor from public.membresia m join public.membresia_sede ms on ms.membresia_id = m.id and ms.baja_en is null
  join public.sede s on s.id = ms.sede_id where m.usuario_id = :'menor' and m.gimnasio_id = :norte limit 1 \gset
select u.email as admin_suyo from public.membresia m join public.membresia_sede ms on ms.membresia_id = m.id and ms.baja_en is null
  join auth.users u on u.id = m.usuario_id where m.rol = 'admin_sede' and ms.sede_id = :'sede_menor' order by u.email limit 1 \gset
select u.email as admin_otro from public.membresia m join auth.users u on u.id = m.usuario_id
 where m.rol = 'admin_sede' and m.gimnasio_id = :norte and not exists (
   select 1 from public.membresia_sede ms where ms.membresia_id = m.id and ms.sede_id = :'sede_menor') order by u.email limit 1 \gset

select tests.como('socio.menor@ejemplo.test');
select codigo as codigo, vence_en as vence from public.pedir_codigo_tutor(:norte) \gset
select matches(:'codigo'::text, '^[A-HJ-NP-Z2-9]{8}$', 'El código tiene 8 caracteres sin letras confusas');
select ok(:'vence'::timestamptz between now() + interval '29 minutes' and now() + interval '31 minutes', 'Vence a los 30 minutos');
select is(public.ver_codigo_tutor(:norte, :'codigo') ->> 'resultado', 'SIN_PERMISO', 'El propio menor no lo valida');
select tests.como('entrenador.centro@ejemplo.test');
select is(public.ver_codigo_tutor(:norte, :'codigo') ->> 'resultado', 'SIN_PERMISO', 'Un entrenador tampoco');
select tests.como('superadmin@ejemplo.test');
select is(public.ver_codigo_tutor(:norte, :'codigo') ->> 'resultado', 'SIN_PERMISO', 'Ni el superadmin');
select tests.como(:'admin_otro');
select is(public.ver_codigo_tutor(:norte, :'codigo'), '{"resultado":"CODIGO_INVALIDO"}'::jsonb, 'Un admin de otra sede no ve ningún dato');
select is(public.confirmar_codigo_tutor(:norte, :'codigo', 'Laura García', 'madre', true, 'v1') ->> 'resultado', 'CODIGO_INVALIDO', 'Ni autoriza');
select tests.como(:'admin_suyo');
select is(public.ver_codigo_tutor(:norte, lower(:'codigo')) - 'sedes' - 'apellido',
  '{"resultado":"OK","nombre":"Mateo","fechaNacimiento":"2010-05-01"}'::jsonb, 'El admin de su sede ve a quién autoriza');
select is(public.confirmar_codigo_tutor(:norte, :'codigo', 'Laura García', 'madre', false, 'v1') ->> 'resultado', 'FALTA_DECLARACION', 'Sin confirmar la firma no se registra');
select is(public.confirmar_codigo_tutor(:norte, :'codigo', 'Laura García', 'madre', true, 'v1') ->> 'resultado', 'OK', 'Registra la firma');
select is(public.confirmar_codigo_tutor(:norte, :'codigo', 'Laura García', 'madre', true, 'v1') ->> 'resultado', 'CODIGO_INVALIDO', 'El código sirve una sola vez');
select results_eq(format($$ select tutor_nombre, vinculo::text, via::text, sede is not null, vigente from public.autorizacion_tutor_de_socio(%L, %L) $$, :norte, :'menor'),
  $$ values ('Laura García'::text, 'madre'::text, 'recepcion'::text, true, true) $$, 'La ficha muestra la autorización');
select results_eq(format($$ select public.socios_autorizados_por_tutor(%L) $$, :norte), format($$ values (%L::uuid) $$, :'menor'),
  'La lista de Socios sabe quién tiene autorización del tutor');
select tests.como(:'admin_otro');
select is_empty(format($$ select public.socios_autorizados_por_tutor(%L) $$, :norte), 'Un admin de otra sede no lo sabe');
select tests.como('socio.menor@ejemplo.test');
select is_empty(format($$ select public.socios_autorizados_por_tutor(%L) $$, :norte), 'Un socio tampoco');
select tests.como(:'admin_suyo');
reset role;
select results_eq(format($$ select validada_por, sede_id from public.autorizacion_tutor where usuario_id = %L and revocada_en is null $$, :'menor'),
  format($$ values (%L::uuid, %L::uuid) $$, tests.id(:'admin_suyo'), :'sede_menor'), 'Consta quién validó y en qué sede');

-- Ficha y revocación desde el gimnasio
select tests.como(:'admin_otro');
select throws_ok(format($$ select * from public.autorizacion_tutor_de_socio(%L, %L) $$, :norte, :'menor'), 'P0001', 'SIN_PERMISO', 'Otra sede no ve la autorización');
select throws_ok(format($$ select public.revocar_autorizacion_tutor(%L, %L) $$, :norte, :'menor'), 'P0001', 'SIN_PERMISO', 'Ni la revoca');
select tests.como('socio.menor@ejemplo.test');
select throws_ok(format($$ select public.revocar_autorizacion_tutor(%L, %L) $$, :norte, :'menor'), 'P0001', 'SIN_PERMISO', 'El menor no revoca');
select tests.como('jefe.sur@ejemplo.test');
select throws_ok(format($$ select public.revocar_autorizacion_tutor(%L, %L) $$, :norte, :'menor'), 'P0001', 'SIN_PERMISO', 'Otra cadena tampoco');
select tests.como('jefe.norte@ejemplo.test');
select lives_ok(format($$ select public.revocar_autorizacion_tutor(%L, %L) $$, :norte, :'menor'), 'El Jefe revoca a pedido del tutor');
select throws_ok(format($$ select public.revocar_autorizacion_tutor(%L, %L) $$, :norte, :'menor'), 'P0001', 'SIN_AUTORIZACION', 'No hay nada más que revocar');

-- Código vencido e intentos
select tests.como('socio.menor@ejemplo.test');
select codigo as codigo2 from public.pedir_codigo_tutor(:norte) \gset
reset role;
update public.pedido_autorizacion_tutor set vence_en = now() - interval '1 minute' where via = 'recepcion' and usado_en is null;
select tests.como(:'admin_suyo');
select is(public.ver_codigo_tutor(:norte, :'codigo2') ->> 'resultado', 'CODIGO_INVALIDO', 'Código vencido');
select public.ver_codigo_tutor(:norte, 'ZZZZZZZ' || n) from generate_series(2, 8) n;
select is(public.ver_codigo_tutor(:norte, 'ZZZZZZZZ') ->> 'resultado', 'CODIGO_INVALIDO', 'Décimo intento fallido');
select is(public.ver_codigo_tutor(:norte, 'ZZZZZZZZ') ->> 'resultado', 'DEMASIADOS_INTENTOS', 'Después de 10 fallidos en 15 minutos, se frena');

-- -----------------------------------------------------------------------------
-- Retención, exportación y borrado
-- -----------------------------------------------------------------------------
reset role;
update public.pedido_autorizacion_tutor set vence_en = now() - interval '31 days' where token_hash = tests.hash('vence');
select privado.limpiar_pedidos_tutor();
select is((select email from public.pedido_autorizacion_tutor where token_hash = tests.hash('vence')), null, 'A los 30 días de vencido se borra el email');
select is((select count(*)::int from cron.job where jobname = 'limpiar-pedidos-tutor'), 1, 'La limpieza está programada');

select is(jsonb_array_length(public.exportar_datos_titular(:'menor', :norte) -> 'autorizaciones_tutor'), 2, 'La exportación trae sus autorizaciones');
select ok(public.exportar_datos_titular(:'menor', :norte)::text !~ '(token|codigo)_hash', 'Sin hashes de enlaces ni códigos');
select ok(public.exportar_datos_titular(:'menor', :norte)::text !~ 'tutora@ejemplo', 'Sin el email completo del tutor');
select public.borrar_datos_titular(:'menor', :norte);
select is((select count(*)::int from public.autorizacion_tutor where usuario_id = :'menor')
        + (select count(*)::int from public.pedido_autorizacion_tutor where usuario_id = :'menor'), 0, 'Borrar la cuenta borra los datos del tutor');

select * from finish();
rollback;
