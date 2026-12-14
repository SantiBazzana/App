-- C-31: specs enlaces-compartidos y deltas de consentimientos y datos-del-titular.
-- La lectura pública es del servidor: corre como postgres (equivale a service_role).
begin;
\ir _helpers.psql

select no_plan();

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.norte@ejemplo.test') as snorte \gset
select tests.id('socio.menor@ejemplo.test') as menor \gset
select tests.id('jefe.norte@ejemplo.test') as jefe \gset

update public.perfil_cadena set fecha_nacimiento = '1990-05-05' where usuario_id in (:'centro', :'snorte') and gimnasio_id = :norte;

create function tests.crear(p_secciones text[] default '{entrenamientos}', p_dias int default 7,
  p_desde date default current_date - 30, p_hasta date default current_date - 1,
  p_gimnasio uuid default 'b0000000-0000-4000-8000-000000000001') returns jsonb language sql as $$
  select public.crear_enlace_compartido(p_gimnasio, p_desde, p_hasta, p_secciones, p_dias) $$;
create function tests.hash(p text) returns text language sql immutable as $$
  select encode(extensions.digest(p, 'sha256'), 'hex') $$;
-- Lee como el servidor.
create function tests.leer(p_token text, p_origen text default 'origen-a') returns jsonb language sql as $$
  select public.leer_enlace_compartido(tests.hash(p_token), tests.hash(p_origen)) $$;
grant execute on function tests.crear(text[], int, date, date, uuid), tests.hash(text), tests.leer(text, text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Crear
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select throws_ok($$ select tests.crear() $$, 'P0001', 'SIN_CONSENTIMIENTO', 'Sin compartir con un profesional no se crea');
select public.otorgar_consentimiento(:norte, 'compartir_profesional', 'v1');
select public.otorgar_consentimiento(:norte, 'registro_nutricional', 'v1');

select throws_ok($$ select tests.crear(p_gimnasio => 'b0000000-0000-4000-8000-000000000002') $$,
  'P0001', 'NO_ES_MIEMBRO', 'No se crea en una cadena ajena');
select throws_ok($$ select tests.crear('{}') $$, 'P0001', 'SECCIONES_INVALIDAS', 'Sin secciones');
select throws_ok($$ select tests.crear('{fotos}') $$, 'P0001', 'SECCIONES_INVALIDAS', 'Fotos solo junto con comidas');
select throws_ok($$ select tests.crear('{comidas,progreso}') $$, 'P0001', 'SECCIONES_INVALIDAS', 'Sección desconocida');
select throws_ok($$ select tests.crear(p_dias => 60) $$, 'P0001', 'VENCIMIENTO_INVALIDO', 'Solo 7, 15 o 30 días');
select throws_ok($$ select tests.crear(p_desde => current_date - 1, p_hasta => current_date - 5) $$, 'P0001', 'RANGO_INVALIDO', 'Rango invertido');
select throws_ok($$ select tests.crear(p_desde => current_date - 1, p_hasta => current_date + 2) $$, 'P0001', 'RANGO_INVALIDO', 'No termina en el futuro');
select throws_ok($$ select tests.crear(p_desde => current_date - 400) $$, 'P0001', 'RANGO_INVALIDO', 'Más de 366 días');

select tests.crear('{entrenamientos,peso}') as creado \gset
select matches(:'creado'::jsonb ->> 'token', '^[A-Za-z0-9_-]{43}$', 'Devuelve un token de 32 bytes en base64url');
select :'creado'::jsonb ->> 'token' as token_entreno \gset
select :'creado'::jsonb ->> 'id' as id_entreno \gset
reset role;
select is((select token_hash from public.enlace_compartido where id = :'id_entreno'), tests.hash(:'token_entreno'),
  'Se guarda solo el hash');

-- -----------------------------------------------------------------------------
-- Quién lee la tabla
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select is((select count(*) from (select id, desde, hasta, secciones, vence_en, revocado_en, accesos, ultimo_acceso_en
    from public.enlace_compartido) e), 1::bigint, 'El titular ve sus enlaces');
select throws_ok($$ select token_hash from public.enlace_compartido $$, '42501', null, 'Ni el titular lee el hash');
select throws_ok($$ update public.enlace_compartido set vence_en = now() + interval '1 year' $$, '42501', null, 'No se edita directo');
select throws_ok($$ delete from public.enlace_compartido $$, '42501', null, 'No se borra directo');
select throws_ok(format($$ select public.leer_enlace_compartido(%L, %L) $$, tests.hash('x'), tests.hash('o')),
  '42501', null, 'La lectura pública no se llama desde la app');
select tests.como('jefe.norte@ejemplo.test');
select is((select count(id) from public.enlace_compartido), 0::bigint, 'El Jefe no ve enlaces ajenos');
select tests.como('superadmin@ejemplo.test');
select is((select count(id) from public.enlace_compartido), 0::bigint, 'El superadmin tampoco');
select tests.como('socio.norte@ejemplo.test');
select is((select count(id) from public.enlace_compartido), 0::bigint, 'Ni otra socia');
select throws_ok(format($$ select public.revocar_enlace_compartido(%L) $$, :'id_entreno'),
  'P0001', 'ENLACE_INEXISTENTE', 'No revoca el de otro');

-- -----------------------------------------------------------------------------
-- Leer: alcance y rango
-- -----------------------------------------------------------------------------
reset role;
-- Un entrenamiento fuera de rango no aparece.
select tests.leer(:'token_entreno') as r \gset
select is(:'r'::jsonb ->> 'resultado', 'OK', 'Enlace vigente');
select is(:'r'::jsonb ->> 'nombre', (select nombre || ' ' || apellido from public.perfil_cadena where usuario_id = :'centro' and gimnasio_id = :norte), 'Nombre del socio');
select is(:'r'::jsonb ->> 'cadena', 'Cadena Norte', 'y cadena');
select ok(jsonb_array_length(:'r'::jsonb -> 'entrenamientos') > 0, 'Trae los entrenamientos del rango');
select ok(not (:'r'::jsonb ?| array['comidas', 'fotos', 'metas', 'agua']), 'Sin la sección, no viaja nada de nutrición');
select ok((:'r'::jsonb ? 'peso'), 'Trae el peso');
select ok(:'r' !~* 'nota|comentario|@ejemplo|fecha_?nacimiento', 'Sin notas, comentarios, email ni nacimiento');
select is((select accesos from public.enlace_compartido where id = :'id_entreno'), 1, 'Cuenta la apertura');

select tests.como('socio.centro@ejemplo.test');
select (tests.crear(p_desde => current_date - 400 + 60, p_hasta => current_date - 300) ->> 'token') as token_viejo \gset
reset role;
select is(jsonb_array_length(tests.leer(:'token_viejo') -> 'entrenamientos'), 0, 'Fuera del rango no aparece nada');

-- Nutrición
select tests.como('socio.centro@ejemplo.test');
select public.agregar_a_comida(:norte, current_date - 1, 'merienda', '{"nombre": "Alfajor de prueba", "kcal": 250}');
insert into public.registro_agua (gimnasio_id, fecha_local, ml) values (:norte, current_date - 1, 500);
update public.registro_comida set nota = 'nota privada' where usuario_id = auth.uid();
insert into public.meta_nutricional (gimnasio_id, vigente_desde, kcal, proteinas_g, carbohidratos_g, grasas_g, objetivo)
values (:norte, current_date - 40, 2000, 130, 200, 60, 'mantener');
select (tests.crear('{comidas,fotos}') ->> 'token') as token_comidas \gset
reset role;
select tests.leer(:'token_comidas') as c \gset
select is(:'c'::jsonb #>> '{comidas,0,items,0,nombre}', 'Alfajor de prueba', 'Trae los ítems');
select is((:'c'::jsonb #>> '{agua,0,ml}')::int, 500, 'y el agua');
select is((:'c'::jsonb #>> '{metas,0,kcal}')::int, 2000, 'y las metas');
select ok(:'c'::jsonb ? 'fotos', 'y la lista de fotos');
select ok(not (:'c'::jsonb ?| array['entrenamientos', 'peso']), 'Sin entrenamientos ni peso');
select ok(:'c' !~ 'nota privada', 'Las notas no viajan');

select tests.como('socio.centro@ejemplo.test');
select public.retirar_consentimiento(:norte, 'registro_nutricional');
reset role;
select ok(not (tests.leer(:'token_comidas') ?| array['comidas', 'agua', 'metas', 'fotos']),
  'Retirado el registro nutricional, el enlace no muestra comidas');

-- -----------------------------------------------------------------------------
-- Cortes
-- -----------------------------------------------------------------------------
select is(tests.leer('no-existe') ->> 'resultado', 'NO_DISPONIBLE', 'Token inexistente');
update public.enlace_compartido set vence_en = now() - interval '1 second' where token_hash = tests.hash(:'token_viejo');
select is(tests.leer(:'token_viejo'), jsonb_build_object('resultado', 'NO_DISPONIBLE'), 'Vencido responde igual');

update public.gimnasio set estado = 'suspendido', suspendida_en = now() where id = :norte;
select is(tests.leer(:'token_entreno') ->> 'resultado', 'OK', 'Cadena suspendida: el enlace creado sigue');
select tests.como('socio.centro@ejemplo.test');
select throws_ok($$ select tests.crear() $$, 'P0001', 'CADENA_SUSPENDIDA', 'pero no se crean nuevos');
reset role;
update public.gimnasio set estado = 'baja' where id = :norte;
select is(tests.leer(:'token_entreno') ->> 'resultado', 'NO_DISPONIBLE', 'Cadena de baja: no abre');
update public.gimnasio set estado = 'activo', suspendida_en = null where id = :norte;

select tests.como('socio.centro@ejemplo.test');
select lives_ok(format($$ select public.revocar_enlace_compartido(%L) $$, :'id_entreno'), 'El titular revoca');
select lives_ok(format($$ select public.revocar_enlace_compartido(%L) $$, :'id_entreno'), 'Repetir no falla');
reset role;
select is(tests.leer(:'token_entreno') ->> 'resultado', 'NO_DISPONIBLE', 'Revocado: no abre');

-- Retirar el consentimiento anula todo y volver a otorgar no revive
select tests.como('socio.centro@ejemplo.test');
select public.retirar_consentimiento(:norte, 'compartir_profesional');
select public.otorgar_consentimiento(:norte, 'compartir_profesional', 'v1');
reset role;
select is(tests.leer(:'token_comidas') ->> 'resultado', 'NO_DISPONIBLE', 'Retirado y vuelto a otorgar: sigue cortado');
select is((select count(*)::int from public.enlace_compartido where usuario_id = :'centro' and revocado_en is null and vence_en > now()), 0,
  'Todos quedaron revocados');

-- Máximo 5 vigentes
select tests.como('socio.centro@ejemplo.test');
select tests.crear() from generate_series(1, 5);
select throws_ok($$ select tests.crear() $$, 'P0001', 'DEMASIADOS_ENLACES', 'El sexto se rechaza');

-- Baja de la membresía
select public.revocar_enlace_compartido(id) from (select id from public.enlace_compartido where revocado_en is null limit 1) e;
select (tests.crear() ->> 'token') as token_baja \gset
reset role;
update public.membresia set estado = 'baja', baja_en = now() where usuario_id = :'centro' and gimnasio_id = :norte;
select is(tests.leer(:'token_baja') ->> 'resultado', 'NO_DISPONIBLE', 'Membresía de baja: no abre');
update public.membresia set estado = 'activa', baja_en = null where usuario_id = :'centro' and gimnasio_id = :norte;
select is(tests.leer(:'token_baja') ->> 'resultado', 'NO_DISPONIBLE', 'Reactivar la membresía no revive el enlace');

-- -----------------------------------------------------------------------------
-- Menores (D6)
-- -----------------------------------------------------------------------------
select tests.como('socio.menor@ejemplo.test');
select public.otorgar_consentimiento(:norte, 'compartir_profesional', 'v1');
select throws_ok($$ select tests.crear() $$, 'P0001', 'REQUIERE_AUTORIZACION_TUTOR', 'Menor sin autorización');
reset role;
update public.perfil_cadena set tutor_autorizado_en = now() where usuario_id = :'menor' and gimnasio_id = :norte;
select tests.como('socio.menor@ejemplo.test');
select (tests.crear() ->> 'token') as token_menor \gset
reset role;
select is(tests.leer(:'token_menor') ->> 'resultado', 'OK', 'Con autorización, abre');
select privado.revocar_tutor(:'menor', :norte);
select is(tests.leer(:'token_menor') ->> 'resultado', 'NO_DISPONIBLE', 'Revocada la autorización del tutor, no abre');
update public.perfil_cadena set tutor_autorizado_en = now() where usuario_id = :'menor' and gimnasio_id = :norte;
select is(tests.leer(:'token_menor') ->> 'resultado', 'NO_DISPONIBLE', 'Autorizar de nuevo no lo revive');

update public.perfil_cadena set fecha_nacimiento = null where usuario_id = :'snorte' and gimnasio_id = :norte;
select tests.como('socio.norte@ejemplo.test');
select public.otorgar_consentimiento(:norte, 'compartir_profesional', 'v1');
select throws_ok($$ select tests.crear() $$, 'P0001', 'FALTA_FECHA_NACIMIENTO', 'Sin fecha de nacimiento no se sabe la edad');

-- -----------------------------------------------------------------------------
-- Límite de intentos (D8)
-- -----------------------------------------------------------------------------
reset role;
select tests.leer('malo-' || n, 'atacante') from generate_series(1, 30) n;
select is(tests.leer('malo-31', 'atacante') ->> 'resultado', 'DEMASIADOS_INTENTOS', 'El intento 31 se frena');
select is(tests.leer('malo', 'otro-origen') ->> 'resultado', 'NO_DISPONIBLE', 'Otro origen no se ve afectado');

-- -----------------------------------------------------------------------------
-- Datos del titular
-- -----------------------------------------------------------------------------
select is(jsonb_array_length(public.exportar_datos_titular(:'menor', :norte) -> 'enlaces_compartidos'), 1, 'La exportación trae los enlaces');
select ok((public.exportar_datos_titular(:'menor', :norte) -> 'enlaces_compartidos')::text !~ 'token', 'sin token ni hash');
select public.borrar_datos_titular(:'menor', :norte);
select is((select count(*)::int from public.enlace_compartido where usuario_id = :'menor'), 0, 'Borrar la cuenta borra los enlaces');

select * from finish();
rollback;
