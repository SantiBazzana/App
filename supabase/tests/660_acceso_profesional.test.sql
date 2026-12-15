-- C-33: specs acceso-profesional, diario-del-profesional y deltas de metas, consentimientos y datos del titular.
-- El profesional entra con su propia sesión (profesional@ejemplo.test); la identidad la crea el servidor.
begin;
\ir _helpers.psql

select no_plan();

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.norte@ejemplo.test') as snorte \gset
select tests.id('socio.menor@ejemplo.test') as menor \gset
select tests.id('profesional@ejemplo.test') as prof \gset

update public.perfil_cadena set fecha_nacimiento = '1990-05-05' where usuario_id in (:'centro', :'snorte') and gimnasio_id = :norte;

create function tests.invitar(p_email text default 'nutri.nueva@ejemplo.test', p_secciones text[] default '{comidas}',
  p_editar boolean default false, p_dias int default 90, p_desde date default current_date - 10,
  p_gimnasio uuid default 'b0000000-0000-4000-8000-000000000001') returns jsonb language sql as $$
  select public.invitar_profesional(p_gimnasio, p_email, p_secciones, p_desde, p_editar, p_dias) $$;
create function tests.hash(p text) returns text language sql immutable as $$
  select encode(extensions.digest(p, 'sha256'), 'hex') $$;
grant execute on function tests.invitar(text, text[], boolean, int, date, uuid), tests.hash(text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Invitar: requisitos
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select throws_ok($$ select tests.invitar() $$, 'P0001', 'SIN_CONSENTIMIENTO', 'Sin «compartir con un profesional» no se invita');
select public.otorgar_consentimiento(:norte, 'compartir_profesional', 'v1');
select public.otorgar_consentimiento(:norte, 'registro_nutricional', 'v1');

select throws_ok($$ select tests.invitar(p_gimnasio => 'b0000000-0000-4000-8000-000000000002') $$, 'P0001', 'NO_ES_MIEMBRO', 'Cadena ajena');
select throws_ok($$ select tests.invitar(p_secciones => '{}') $$, 'P0001', 'SECCIONES_INVALIDAS', 'Sin secciones');
select throws_ok($$ select tests.invitar(p_secciones => '{fotos}') $$, 'P0001', 'SECCIONES_INVALIDAS', 'Fotos de platos solo con comidas');
select throws_ok($$ select tests.invitar(p_secciones => '{comidas,xyz}') $$, 'P0001', 'SECCIONES_INVALIDAS', 'Sección desconocida');
select throws_ok($$ select tests.invitar(p_secciones => '{comidas,medidas}') $$, 'P0001', 'SIN_CONSENTIMIENTO', 'Medidas exigen medidas_corporales vigente');
select throws_ok($$ select tests.invitar(p_dias => 45) $$, 'P0001', 'DURACION_INVALIDA', 'Solo 30, 90 o 180 días');
select throws_ok($$ select tests.invitar(p_desde => current_date + 1) $$, 'P0001', 'HISTORIAL_INVALIDO', 'El historial no empieza en el futuro');
select throws_ok($$ select tests.invitar(p_email => 'sin-arroba') $$, 'P0001', 'EMAIL_INVALIDO', 'Email inválido');
select throws_ok($$ select tests.invitar(p_email => 'socio.centro@ejemplo.test') $$, 'P0001', 'EMAIL_PROPIO', 'No se invita a uno mismo');

select public.otorgar_consentimiento(:norte, 'medidas_corporales', 'v1');
select tests.invitar('Nutri.Nueva@Ejemplo.test ', '{comidas,fotos,medidas}', true, 90) as inv \gset
select matches(:'inv'::jsonb ->> 'token', '^[A-Za-z0-9_-]{43}$', 'Devuelve un token de 32 bytes en base64url');
select :'inv'::jsonb ->> 'token' as token_inv \gset
select :'inv'::jsonb ->> 'id' as id_inv \gset
reset role;
select is((select token_hash from public.invitacion_profesional where id = :'id_inv'), tests.hash(:'token_inv'), 'Se guarda solo el hash');
select is((select email from public.invitacion_profesional where id = :'id_inv'), 'nutri.nueva@ejemplo.test', 'El email se normaliza');
select ok((select vence_en from public.invitacion_profesional where id = :'id_inv') between now() + interval '6 days 23 hours' and now() + interval '7 days 1 hour',
  'La invitación vence a los 7 días');

select tests.como('socio.centro@ejemplo.test');
select throws_ok($$ select tests.invitar('nutri.nueva@ejemplo.test') $$, 'P0001', 'INVITACION_PENDIENTE', 'Misma invitación pendiente');
select lives_ok($$ select tests.invitar('b@ejemplo.test') $$, 'Segundo');
select lives_ok($$ select tests.invitar('c@ejemplo.test') $$, 'Tercero');
select throws_ok($$ select tests.invitar('d@ejemplo.test') $$, 'P0001', 'DEMASIADOS_PROFESIONALES', 'El cuarto se rechaza (accesos + pendientes)');

-- -----------------------------------------------------------------------------
-- Quién lee las tablas
-- -----------------------------------------------------------------------------
select throws_ok($$ select token_hash from public.invitacion_profesional $$, '42501', null, 'Ni el titular lee el hash');
select is((select count(*) from (select id, email, secciones from public.invitacion_profesional) i), 3::bigint, 'El socio ve sus invitaciones');
select throws_ok($$ insert into public.acceso_profesional (socio_id, gimnasio_id, profesional_id, secciones, historial_desde, vence_en)
  values (auth.uid(), 'b0000000-0000-4000-8000-000000000001', auth.uid(), '{comidas}', current_date, now() + interval '1 day') $$,
  '42501', null, 'No se crean accesos directo');
select throws_ok($$ update public.invitacion_profesional set email = 'x@ejemplo.test' $$, '42501', null, 'No se edita directo');
select tests.como('socio.norte@ejemplo.test');
select is((select count(id) from public.invitacion_profesional), 0::bigint, 'Otra socia no ve invitaciones ajenas');
select throws_ok(format($$ select public.cancelar_invitacion_profesional(%L) $$, :'id_inv'), 'P0001', 'INVITACION_INEXISTENTE', 'ni las cancela');
select tests.como('jefe.norte@ejemplo.test');
select is((select count(id) from public.invitacion_profesional), 0::bigint, 'El Jefe no ve nada');
select tests.como('superadmin@ejemplo.test');
select is((select count(id) from public.invitacion_profesional), 0::bigint, 'El superadmin tampoco');

-- -----------------------------------------------------------------------------
-- Aceptar
-- -----------------------------------------------------------------------------
select tests.como('socio.norte@ejemplo.test');
select throws_ok(format($$ select public.aceptar_invitacion_profesional(%L) $$, :'token_inv'),
  'P0001', 'INVITACION_NO_DISPONIBLE', 'Otro email no acepta');
select tests.como('profesional@ejemplo.test');
select throws_ok(format($$ select public.aceptar_invitacion_profesional(%L) $$, :'token_inv'),
  'P0001', 'INVITACION_NO_DISPONIBLE', 'Un email distinto del invitado no acepta, aunque tenga cuenta');
select throws_ok($$ select public.aceptar_invitacion_profesional('no-existe') $$, 'P0001', 'INVITACION_NO_DISPONIBLE', 'Token inexistente: el mismo mensaje');

-- Invitación para Paula (profesional@ejemplo.test)
select tests.como('socio.centro@ejemplo.test');
select public.cancelar_invitacion_profesional(id) from public.invitacion_profesional where email in ('b@ejemplo.test', 'c@ejemplo.test');
select tests.invitar('profesional@ejemplo.test', '{comidas,fotos,medidas,peso}', false, 90, current_date - 5) as invp \gset
select :'invp'::jsonb ->> 'token' as token_p \gset
select :'invp'::jsonb ->> 'id' as id_invp \gset
select public.cancelar_invitacion_profesional(id) from public.invitacion_profesional where email = 'nutri.nueva@ejemplo.test';

select tests.como('profesional@ejemplo.test');
-- Ver la invitación antes de aceptar: solo el email invitado, sin tocarla
select is((public.ver_invitacion_profesional(:'token_p')) ->> 'resultado', 'OK', 'El invitado ve la invitación');
select is(public.ver_invitacion_profesional(:'token_p') -> 'secciones', '["comidas","fotos","medidas","peso"]'::jsonb, 'Ve qué se le comparte');
select ok(public.ver_invitacion_profesional(:'token_p') ? 'cadena' and public.ver_invitacion_profesional(:'token_p') ? 'nombre', 'Con el nombre de quien invita y la cadena');
select ok(not (public.ver_invitacion_profesional(:'token_p')::text ~* '(token|email|hash)'), 'Sin el token ni el email');
select is(public.ver_invitacion_profesional('no-existe') ->> 'resultado', 'NO_DISPONIBLE', 'Un token inexistente no dice por qué');
select tests.como('socio.norte@ejemplo.test');
select is(public.ver_invitacion_profesional(:'token_p') ->> 'resultado', 'NO_DISPONIBLE', 'Otro email no la ve');
select tests.como('profesional@ejemplo.test');
select public.aceptar_invitacion_profesional(:'token_p') as ac \gset
select :'ac'::jsonb ->> 'accesoId' as acceso \gset
select is((:'ac'::jsonb ->> 'gimnasioId')::uuid, :norte::uuid, 'Acepta y devuelve la cadena');
select is(public.ver_invitacion_profesional(:'token_p') ->> 'resultado', 'NO_DISPONIBLE', 'Ya usada: no se ve');
select throws_ok(format($$ select public.aceptar_invitacion_profesional(%L) $$, :'token_p'),
  'P0001', 'INVITACION_NO_DISPONIBLE', 'Un solo uso');
reset role;
select is((select count(*) from public.membresia where usuario_id = :'prof' and gimnasio_id = :norte and rol = 'profesional' and estado = 'activa'), 1::bigint,
  'Membresía profesional en la cadena, una sola');
select is((select count(*) from public.membresia_sede ms join public.membresia m on m.id = ms.membresia_id where m.usuario_id = :'prof' and m.rol = 'profesional'), 0::bigint,
  'Sin sedes');
select ok((select vence_en from public.acceso_profesional where id = :'acceso') between now() + interval '89 days 23 hours' and now() + interval '90 days 1 hour',
  'Vence a los 90 días de aceptar');

-- Mismo profesional otra vez
select tests.como('socio.centro@ejemplo.test');
select throws_ok($$ select tests.invitar('profesional@ejemplo.test') $$, 'P0001', 'PROFESIONAL_YA_TIENE_ACCESO', 'Mismo profesional con acceso vigente');

-- Datos del socio para leer
select public.agregar_a_comida(:norte, current_date - 1, 'merienda', '{"nombre": "Alfajor de prueba", "kcal": 250}');
update public.registro_comida set nota = 'nota privada' where usuario_id = auth.uid();
insert into public.meta_nutricional (gimnasio_id, vigente_desde, kcal, proteinas_g, carbohidratos_g, grasas_g, objetivo)
values (:norte, current_date - 40, 2000, 130, 200, 60, 'mantener');
select public.guardar_medida(:norte, current_date - 2, '{"peso_kg": 80.5, "cintura_cm": 90}'::jsonb);

-- -----------------------------------------------------------------------------
-- Leer el diario
-- -----------------------------------------------------------------------------
select tests.como('profesional@ejemplo.test');
select is(jsonb_array_length(public.mis_socios_profesional()), 1, 'La lista trae un socio');
select is(public.mis_socios_profesional() #>> '{0,vigente}', 'true', 'vigente');
select public.leer_diario_profesional(:'acceso', current_date - 30, current_date) as d \gset
select is(:'d'::jsonb ->> 'resultado', 'OK', 'Lee con el acceso vigente');
select is((:'d'::jsonb ->> 'desde')::date, current_date - 5, 'El historial arranca en historial_desde');
select is(:'d'::jsonb #>> '{comidas,0,items,0,nombre}', 'Alfajor de prueba', 'Trae las comidas');
select ok(:'d'::jsonb ? 'medidas', 'Trae las medidas');
select ok(not (:'d'::jsonb ?| array['entrenamientos', 'fotosProgreso']), 'Sin lo no concedido');
select ok(:'d' !~* 'nota privada|@ejemplo|fecha_?nacimiento', 'Sin notas, email ni nacimiento');
select throws_ok(format($$ select public.leer_diario_profesional(%L, current_date - 400, current_date) $$, :'acceso'), 'P0001', 'RANGO_INVALIDO', 'Rango de más de un año');
select is(public.leer_diario_profesional(gen_random_uuid(), current_date - 3, current_date) ->> 'resultado', 'NO_DISPONIBLE', 'Acceso inexistente');

select tests.como('socio.norte@ejemplo.test');
select is(public.leer_diario_profesional(:'acceso', current_date - 3, current_date) ->> 'resultado', 'NO_DISPONIBLE', 'Otra persona no lee con el acceso ajeno');
select tests.como('jefe.norte@ejemplo.test');
select is(public.leer_diario_profesional(:'acceso', current_date - 3, current_date) ->> 'resultado', 'NO_DISPONIBLE', 'El Jefe tampoco');

-- Consentimientos por sección
select tests.como('socio.centro@ejemplo.test');
select public.retirar_consentimiento(:norte, 'medidas_corporales');
select tests.como('profesional@ejemplo.test');
select ok(not (public.leer_diario_profesional(:'acceso', current_date - 3, current_date) ?| array['medidas', 'fotosProgreso']), 'Sin medidas_corporales no hay medidas');
select ok(public.leer_diario_profesional(:'acceso', current_date - 3, current_date) ? 'comidas', 'pero siguen las comidas');
select tests.como('socio.centro@ejemplo.test');
select public.retirar_consentimiento(:norte, 'registro_nutricional');
select tests.como('profesional@ejemplo.test');
select ok(not (public.leer_diario_profesional(:'acceso', current_date - 3, current_date) ?| array['comidas', 'agua', 'metas', 'fotos']), 'Sin registro_nutricional no hay comidas');
select tests.como('socio.centro@ejemplo.test');
select public.otorgar_consentimiento(:norte, 'registro_nutricional', 'v1');
select public.otorgar_consentimiento(:norte, 'medidas_corporales', 'v1');

-- -----------------------------------------------------------------------------
-- Cortes
-- -----------------------------------------------------------------------------
reset role;
update public.acceso_profesional set vence_en = now() - interval '1 second' where id = :'acceso';
select tests.como('profesional@ejemplo.test');
select is(public.leer_diario_profesional(:'acceso', current_date - 3, current_date) ->> 'resultado', 'NO_DISPONIBLE', 'Vencido: no lee');
select is(public.mis_socios_profesional() #>> '{0,vigente}', 'false', 'y la lista lo marca como terminado');
reset role;
update public.acceso_profesional set vence_en = now() + interval '30 days' where id = :'acceso';
update public.gimnasio set estado = 'baja' where id = :norte;
select tests.como('profesional@ejemplo.test');
select is(public.leer_diario_profesional(:'acceso', current_date - 3, current_date) ->> 'resultado', 'NO_DISPONIBLE', 'Cadena de baja');
reset role;
update public.gimnasio set estado = 'activo' where id = :norte;

-- Renovar y cambiar
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ select public.renovar_acceso_profesional(%L, 60) $$, :'acceso'), 'P0001', 'DURACION_INVALIDA', 'Renovar solo 30, 90 o 180');
select public.renovar_acceso_profesional(:'acceso', 180);
reset role;
select ok((select vence_en from public.acceso_profesional where id = :'acceso') > now() + interval '179 days', 'Renovado');
select tests.como('socio.centro@ejemplo.test');
select public.actualizar_acceso_profesional(:'acceso', '{comidas,entrenamientos}', false);
select tests.como('profesional@ejemplo.test');
select ok(public.leer_diario_profesional(:'acceso', current_date - 3, current_date) ? 'entrenamientos', 'El cambio rige en la siguiente solicitud');
select ok(not (public.leer_diario_profesional(:'acceso', current_date - 3, current_date) ? 'medidas'), 'y se pierde lo quitado');

-- -----------------------------------------------------------------------------
-- Editar metas
-- -----------------------------------------------------------------------------
select tests.como('profesional@ejemplo.test');
select throws_ok(format($$ select public.guardar_meta_profesional(%L, %L::jsonb) $$, :'acceso',
  '{"objetivo":"mantener","metas":[{"tipoDia":"todos","kcal":2100,"proteinasG":130,"carbohidratosG":240,"grasasG":65,"aguaMl":2500}]}'),
  'P0001', 'SIN_PERMISO_METAS', 'Sin puede_editar_metas se rechaza');
select tests.como('socio.centro@ejemplo.test');
select public.actualizar_acceso_profesional(:'acceso', '{comidas}', true);
select tests.como('profesional@ejemplo.test');
select lives_ok(format($$ select public.guardar_meta_profesional(%L, %L::jsonb) $$, :'acceso',
  '{"objetivo":"mantener","metas":[{"tipoDia":"todos","kcal":2100,"proteinasG":130,"carbohidratosG":240,"grasasG":65,"aguaMl":2500}]}'),
  'Con permiso guarda');
reset role;
-- Aviso en la bandeja y push para el socio (Q2): dice quién y qué pasó, sin los valores
select is((select count(*) from public.notificacion where usuario_id = :'centro' and tipo::text = 'meta_profesional' and motivo = 'metas'), 1::bigint, 'Guardar metas avisa al socio');
select is((select push_estado::text from public.notificacion where usuario_id = :'centro' and tipo::text = 'meta_profesional'), 'omitida', 'Sin dispositivo registrado, la push se omite');
select tests.como('socio.centro@ejemplo.test');
select is((select count(*) from public.mis_notificaciones(:norte) where tipo = 'meta_profesional' and cuerpo = 'metas' and autor_nombre = 'profesional@ejemplo.test'), 1::bigint, 'La bandeja lo muestra con el email de quien cambió');
select is((select count(*) from public.mis_notificaciones(:norte) where tipo = 'meta_profesional' and (coalesce(titulo, '') || coalesce(texto, '')) ~ '2100'), 0::bigint, 'y no lleva los valores');
select is(public.notificaciones_sin_leer(:norte) >= 1, true, 'Cuenta como sin leer');
select tests.como('socio.norte@ejemplo.test');
select is((select count(*) from public.mis_notificaciones(:norte) where tipo = 'meta_profesional'), 0::bigint, 'Otra socia no ve avisos ajenos');
reset role;
select is((select origen::text from public.meta_nutricional where usuario_id = :'centro' and kcal = 2100), 'profesional', 'Origen profesional');
select is((select editada_por from public.meta_nutricional where usuario_id = :'centro' and kcal = 2100), :'prof'::uuid, 'Con su autoría');
select tests.como('profesional@ejemplo.test');
select throws_ok(format($$ select public.guardar_meta_profesional(%L, %L::jsonb) $$, :'acceso',
  '{"objetivo":"mantener","metas":[{"tipoDia":"todos","kcal":100,"proteinasG":130,"carbohidratosG":240,"grasasG":65,"aguaMl":2500}]}'),
  '23514', null, 'Los rangos de la tabla siguen valiendo');
select throws_ok(format($$ select public.guardar_meta_profesional(%L, %L::jsonb) $$, gen_random_uuid(),
  '{"objetivo":"mantener","metas":[{"tipoDia":"todos","kcal":2100,"proteinasG":130,"carbohidratosG":240,"grasasG":65,"aguaMl":2500}]}'),
  'P0001', 'ACCESO_NO_DISPONIBLE', 'Sin acceso no hay edición');
select throws_ok(format($$ insert into public.meta_nutricional (usuario_id, gimnasio_id, vigente_desde, kcal, proteinas_g, carbohidratos_g, grasas_g, objetivo, origen)
  values (%L, 'b0000000-0000-4000-8000-000000000001', current_date, 2000, 100, 100, 50, 'mantener', 'profesional') $$, :'centro'), '42501', null,
  'El profesional no escribe en la tabla directamente');
select tests.como('socio.centro@ejemplo.test');
select throws_ok($$ insert into public.meta_nutricional (gimnasio_id, vigente_desde, kcal, proteinas_g, carbohidratos_g, grasas_g, objetivo, origen)
  values ('b0000000-0000-4000-8000-000000000001', current_date + 1, 2000, 100, 100, 50, 'mantener', 'profesional') $$, '42501', null,
  'El socio tampoco finge origen profesional');
reset role;
update public.gimnasio set estado = 'suspendido', suspendida_en = now() where id = :norte;
select tests.como('profesional@ejemplo.test');
select throws_ok(format($$ select public.guardar_meta_profesional(%L, %L::jsonb) $$, :'acceso',
  '{"objetivo":"mantener","metas":[{"tipoDia":"todos","kcal":2200,"proteinasG":130,"carbohidratosG":240,"grasasG":65,"aguaMl":2500}]}'),
  'P0001', 'CADENA_SUSPENDIDA', 'Cadena suspendida: se lee, no se edita');
select is(public.leer_diario_profesional(:'acceso', current_date - 3, current_date) ->> 'resultado', 'OK', 'pero se lee');
reset role;
update public.gimnasio set estado = 'activo', suspendida_en = null where id = :norte;

-- Revocar (vale siempre) y retirar el consentimiento (corta para siempre)
select tests.como('socio.norte@ejemplo.test');
select throws_ok(format($$ select public.revocar_acceso_profesional(%L) $$, :'acceso'), 'P0001', 'ACCESO_INEXISTENTE', 'No revoca el de otro');
select tests.como('socio.centro@ejemplo.test');
select lives_ok(format($$ select public.revocar_acceso_profesional(%L) $$, :'acceso'), 'El titular revoca');
select lives_ok(format($$ select public.revocar_acceso_profesional(%L) $$, :'acceso'), 'Repetir no falla');
select tests.como('profesional@ejemplo.test');
select is(public.leer_diario_profesional(:'acceso', current_date - 3, current_date) ->> 'resultado', 'NO_DISPONIBLE', 'Revocado: no lee');
select throws_ok(format($$ select public.guardar_meta_profesional(%L, %L::jsonb) $$, :'acceso',
  '{"objetivo":"mantener","metas":[{"tipoDia":"todos","kcal":2200,"proteinasG":130,"carbohidratosG":240,"grasasG":65,"aguaMl":2500}]}'),
  'P0001', 'ACCESO_NO_DISPONIBLE', 'ni edita');

select tests.como('socio.centro@ejemplo.test');
select tests.invitar('profesional@ejemplo.test', '{comidas}') ->> 'token' as token_2 \gset
select tests.invitar('pendiente@ejemplo.test', '{comidas}') ->> 'id' as id_pend \gset
select tests.como('profesional@ejemplo.test');
select public.aceptar_invitacion_profesional(:'token_2') ->> 'accesoId' as acceso2 \gset
select is(public.leer_diario_profesional(:'acceso2', current_date - 3, current_date) ->> 'resultado', 'OK', 'Un acceso nuevo (invitación nueva) funciona');
select tests.como('socio.centro@ejemplo.test');
select public.retirar_consentimiento(:norte, 'compartir_profesional');
select public.otorgar_consentimiento(:norte, 'compartir_profesional', 'v1');
select tests.como('profesional@ejemplo.test');
select is(public.leer_diario_profesional(:'acceso2', current_date - 3, current_date) ->> 'resultado', 'NO_DISPONIBLE', 'Retirado y vuelto a otorgar: sigue cortado');
reset role;
select ok((select revocado_en is not null from public.acceso_profesional where id = :'acceso2'), 'Quedó revocado');
select ok((select revocada_en is not null from public.invitacion_profesional where id = :'id_pend'), 'Las invitaciones pendientes se cancelan');

-- Baja de la membresía del socio
select tests.como('socio.centro@ejemplo.test');
select tests.invitar('profesional@ejemplo.test', '{comidas}') ->> 'token' as token_3 \gset
select tests.como('profesional@ejemplo.test');
select public.aceptar_invitacion_profesional(:'token_3') ->> 'accesoId' as acceso3 \gset
reset role;
update public.membresia set estado = 'baja', baja_en = now() where usuario_id = :'centro' and gimnasio_id = :norte and rol = 'socio';
select tests.como('profesional@ejemplo.test');
select is(public.leer_diario_profesional(:'acceso3', current_date - 3, current_date) ->> 'resultado', 'NO_DISPONIBLE', 'Socio de baja: no lee');
reset role;
update public.membresia set estado = 'activa', baja_en = null where usuario_id = :'centro' and gimnasio_id = :norte and rol = 'socio';
select tests.como('profesional@ejemplo.test');
select is(public.leer_diario_profesional(:'acceso3', current_date - 3, current_date) ->> 'resultado', 'NO_DISPONIBLE', 'Reactivar la membresía no revive el acceso');

-- Membresía profesional de baja
reset role;
update public.membresia set estado = 'activa' where usuario_id = :'prof';

-- -----------------------------------------------------------------------------
-- Menores y déficit
-- -----------------------------------------------------------------------------
select tests.como('socio.menor@ejemplo.test');
select public.otorgar_consentimiento(:norte, 'compartir_profesional', 'v1');
select throws_ok($$ select tests.invitar() $$, 'P0001', 'REQUIERE_AUTORIZACION_TUTOR', 'Menor sin autorización del tutor');
reset role;
update public.perfil_cadena set tutor_autorizado_en = now() where usuario_id = :'menor' and gimnasio_id = :norte;
select tests.como('socio.menor@ejemplo.test');
select throws_ok($$ select tests.invitar('profesional@ejemplo.test', '{comidas,medidas,fotos_progreso}') $$, 'P0001', 'SECCIONES_INVALIDAS',
  'Un menor no comparte fotos de progreso');
select tests.invitar('profesional@ejemplo.test', '{comidas}', true) ->> 'token' as token_m \gset
select tests.como('profesional@ejemplo.test');
select public.aceptar_invitacion_profesional(:'token_m') ->> 'accesoId' as acceso_m \gset
select tests.como('socio.menor@ejemplo.test');
select public.otorgar_consentimiento(:norte, 'registro_nutricional', 'v1');
select throws_ok($$ insert into public.meta_nutricional (gimnasio_id, vigente_desde, kcal, proteinas_g, carbohidratos_g, grasas_g, objetivo)
  values ('b0000000-0000-4000-8000-000000000001', current_date, 2000, 100, 100, 50, 'bajar_grasa') $$, 'P0001', 'OBJETIVO_NO_PERMITIDO_MENOR',
  'Sin habilitación el menor no baja grasa');
select is(public.deficit_menor_habilitado(:norte), false, 'La app lo sabe');
select tests.como('profesional@ejemplo.test');
select lives_ok(format($$ select public.habilitar_deficit_menor(%L, true) $$, :'acceso_m'), 'El profesional habilita');
select tests.como('socio.menor@ejemplo.test');
select is((select count(*) from public.mis_notificaciones(:norte) where tipo = 'meta_profesional' and cuerpo = 'deficit_habilitado'), 1::bigint, 'Habilitar «bajar grasa» le avisa al menor');
select is(public.deficit_menor_habilitado(:norte), true, 'La app lo ve habilitado');
select lives_ok($$ insert into public.meta_nutricional (gimnasio_id, vigente_desde, kcal, proteinas_g, carbohidratos_g, grasas_g, objetivo)
  values ('b0000000-0000-4000-8000-000000000001', current_date, 2000, 100, 100, 50, 'bajar_grasa') $$, 'Con la habilitación vigente guarda');
select tests.como('socio.norte@ejemplo.test');
select throws_ok(format($$ select public.habilitar_deficit_menor(%L, true) $$, :'acceso_m'), 'P0001', 'ACCESO_NO_DISPONIBLE', 'Un tercero no habilita');
select tests.como('profesional@ejemplo.test');
select public.habilitar_deficit_menor(:'acceso_m', true);
reset role;
select is((select count(*) from public.notificacion where usuario_id = :'menor' and motivo = 'deficit_habilitado'), 1::bigint, 'Repetir lo mismo no vuelve a avisar');
select tests.como('profesional@ejemplo.test');
select lives_ok(format($$ select public.habilitar_deficit_menor(%L, false) $$, :'acceso_m'), 'Quitar la habilitación');
reset role;
select is((select count(*) from public.notificacion where usuario_id = :'menor' and motivo = 'deficit_quitado'), 1::bigint, 'avisa que se quitó');
select tests.como('profesional@ejemplo.test');
select public.habilitar_deficit_menor(:'acceso_m', true);
select throws_ok(format($$ select public.habilitar_deficit_menor(%L, false) $$, gen_random_uuid()), 'P0001', 'ACCESO_NO_DISPONIBLE', 'ni con un acceso inexistente');
select tests.como('socio.menor@ejemplo.test');
select public.revocar_acceso_profesional(:'acceso_m');
select is(public.deficit_menor_habilitado(:norte), false, 'Al revocar se pierde la habilitación');
select throws_ok($$ insert into public.meta_nutricional (gimnasio_id, vigente_desde, kcal, proteinas_g, carbohidratos_g, grasas_g, objetivo)
  values ('b0000000-0000-4000-8000-000000000001', current_date + 1, 2000, 100, 100, 50, 'bajar_grasa') $$, 'P0001', 'OBJETIVO_NO_PERMITIDO_MENOR',
  'y no puede guardar una meta nueva de bajar grasa');
-- Un adulto no tiene "habilitar déficit"
select tests.como('socio.centro@ejemplo.test');
select public.otorgar_consentimiento(:norte, 'compartir_profesional', 'v1');
select tests.invitar('profesional@ejemplo.test', '{comidas}', true) ->> 'token' as token_a \gset
select tests.como('profesional@ejemplo.test');
select public.aceptar_invitacion_profesional(:'token_a') ->> 'accesoId' as acceso_a \gset
select throws_ok(format($$ select public.habilitar_deficit_menor(%L, true) $$, :'acceso_a'), 'P0001', 'NO_ES_MENOR', 'Solo aplica a menores');

-- El tutor revoca: se cortan los accesos
select tests.como('socio.menor@ejemplo.test');
select tests.invitar('profesional@ejemplo.test', '{comidas}', true) ->> 'token' as token_t \gset
select tests.como('profesional@ejemplo.test');
select public.aceptar_invitacion_profesional(:'token_t') ->> 'accesoId' as acceso_t \gset
reset role;
select privado.revocar_tutor(:'menor', :norte);
select tests.como('profesional@ejemplo.test');
select is(public.leer_diario_profesional(:'acceso_t', current_date - 3, current_date) ->> 'resultado', 'NO_DISPONIBLE', 'El tutor revoca: se corta');

-- -----------------------------------------------------------------------------
-- Datos del titular
-- -----------------------------------------------------------------------------
reset role;
select ok(public.exportar_datos_titular(:'centro', :norte) ? 'accesos_profesional', 'La exportación incluye los accesos');
select ok(public.exportar_datos_titular(:'centro', :norte) ? 'invitaciones_profesional', 'y las invitaciones');
select ok(public.exportar_datos_titular(:'centro', :norte)::text !~ 'token_hash', 'sin hashes');
select public.borrar_datos_titular(:'centro', :norte);
select is((select count(*) from public.acceso_profesional where socio_id = :'centro'), 0::bigint, 'El borrado elimina los accesos');
select is((select count(*) from public.invitacion_profesional where socio_id = :'centro'), 0::bigint, 'y las invitaciones');

select * from finish();
rollback;
