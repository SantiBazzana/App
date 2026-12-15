-- C-46: specs perfil-social, seguimiento-social, publicaciones-sociales y las deltas de
-- consentimientos, autorizacion-del-tutor, datos-del-titular y aislamiento-entre-cadenas.
begin;
\ir _helpers.psql

select plan(64);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur '''b0000000-0000-4000-8000-000000000002'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.norte@ejemplo.test') as otro \gset
select tests.id('socio.dos.cadenas@ejemplo.test') as dos \gset
select tests.id('socio.sur@ejemplo.test') as sur_socio \gset
select tests.id('socio.menor@ejemplo.test') as menor \gset

-- -----------------------------------------------------------------------------
-- Datos de prueba (como postgres)
-- -----------------------------------------------------------------------------
update public.perfil_cadena set fecha_nacimiento = coalesce(fecha_nacimiento, date '1990-05-05'), tutor_autorizado_en = null
 where usuario_id in (:'centro', :'otro', :'dos', :'sur_socio');
update public.perfil_cadena set tutor_autorizado_en = null where usuario_id = :'menor';
delete from public.consentimiento where tipo = 'perfil_social';

insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, notas, inicio, fin, volumen_kg, series_total, version)
values ('e4600000-0000-4000-8000-000000000001', :'centro', :norte, 'test', 'Pierna con Juan', 'nota privada',
        '2026-12-10 15:00-03', '2026-12-10 15:58-03', 4320, 18, 1),
       ('e4600000-0000-4000-8000-000000000002', :'otro', :norte, 'test', 'Espalda', null,
        '2026-12-11 10:00-03', '2026-12-11 10:40-03', 2000, 10, 1),
       ('e4600000-0000-4000-8000-000000000003', :'centro', :norte, 'test', 'Sin terminar', null,
        '2026-12-12 10:00-03', null, 0, 0, 1);
insert into public.logro_usuario (usuario_id, gimnasio_id, logro, obtenido_en)
values (:'centro', :norte, 'sesiones_10', '2026-12-03 12:00-03')
on conflict (usuario_id, gimnasio_id, logro) do update set obtenido_en = excluded.obtenido_en;

-- -----------------------------------------------------------------------------
-- Activar
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select is(public.mi_perfil_social(:norte), null, 'sin activar no hay perfil');
select throws_ok(format($$ select public.buscar_perfiles_sociales(%L, 'abc') $$, :norte), 'SIN_PERFIL_SOCIAL', 'sin perfil no se busca');
select throws_ok(format($$ select public.otorgar_consentimiento(%L, 'perfil_social', 'v1') $$, :norte), 'SIN_PERFIL_SOCIAL',
  'no hay consentimiento social sin perfil');
select throws_ok(format($$ select public.activar_perfil_social(%L, 'toro@83', 'v1') $$, :norte), 'DATOS_INVALIDOS', 'alias con caracteres raros');
select throws_ok(format($$ select public.activar_perfil_social(%L, 'ab', 'v1') $$, :norte), 'DATOS_INVALIDOS', 'alias corto');
select lives_ok(format($$ select public.activar_perfil_social(%L, 'Toro.83', 'v1') $$, :norte), 'activa');
select is(public.mi_perfil_social(:norte) ->> 'alias', 'Toro.83', 've su alias');

select tests.como('socio.norte@ejemplo.test');
select throws_ok(format($$ select public.activar_perfil_social(%L, 'TORO.83', 'v1') $$, :norte), 'ALIAS_EN_USO', 'alias repetido sin mayúsculas');
reset role;
select is((select count(*)::integer from public.consentimiento where usuario_id = :'otro' and tipo = 'perfil_social'), 0,
  'alias en uso no deja consentimiento otorgado');
select tests.como('socio.norte@ejemplo.test');
select lives_ok(format($$ select public.activar_perfil_social(%L, 'Tomi', 'v1') $$, :norte), 'activa otro');

select tests.como('socio.sur@ejemplo.test');
select lives_ok(format($$ select public.activar_perfil_social(%L, 'Toro.83', 'v1') $$, :sur), 'el mismo alias sirve en otra cadena');
select throws_ok(format($$ select public.activar_perfil_social(%L, 'Intruso', 'v1') $$, :norte), 'NO_ES_MIEMBRO', 'no se activa en cadena ajena');

select tests.como('jefe.norte@ejemplo.test');
select throws_ok(format($$ select public.activar_perfil_social(%L, 'Jefe', 'v1') $$, :norte), 'NO_ES_MIEMBRO', 'el personal no tiene perfil social');

-- Menor
select tests.como('socio.menor@ejemplo.test');
select throws_ok(format($$ select public.activar_perfil_social(%L, 'Mate', 'v1') $$, :norte), 'REQUIERE_AUTORIZACION_TUTOR', 'menor sin tutor');
reset role;
update public.perfil_cadena set tutor_autorizado_en = now() where usuario_id = :'menor' and gimnasio_id = :norte;
select tests.como('socio.menor@ejemplo.test');
select lives_ok(format($$ select public.activar_perfil_social(%L, 'Mate', 'v1') $$, :norte), 'menor autorizado activa');

-- -----------------------------------------------------------------------------
-- Buscar y seguir
-- -----------------------------------------------------------------------------
select tests.como('socio.norte@ejemplo.test');
select throws_ok(format($$ select public.buscar_perfiles_sociales(%L, 'to') $$, :norte), 'DATOS_INVALIDOS', 'menos de 3 letras');
select results_eq(format($$ select alias, lo_sigo from public.buscar_perfiles_sociales(%L, 'tor') $$, :norte),
  $$ values ('Toro.83', false) $$, 'encuentra solo el de la cadena');
select is_empty(format($$ select * from public.buscar_perfiles_sociales(%L, '%%%%%%') $$, :norte), 'el comodín se toma literal');
select is_empty(format($$ select * from public.buscar_perfiles_sociales(%L, 'tomi') $$, :norte), 'no se encuentra a sí mismo');

select id as p_toro from public.buscar_perfiles_sociales(:norte, 'tor') \gset
select lives_ok(format($$ select public.seguir_social(%L, %L) $$, :norte, :'p_toro'), 'sigue');
select lives_ok(format($$ select public.seguir_social(%L, %L) $$, :norte, :'p_toro'), 'seguir dos veces no falla');
select is((public.ver_perfil_social(:norte, :'p_toro') ->> 'seguidores')::integer, 1, 'un seguidor');
select is((public.ver_perfil_social(:norte, :'p_toro') ->> 'loSigo')::boolean, true, 'lo sigo');
select throws_ok(format($$ select public.seguir_social(%L, %L) $$, :norte, public.mi_perfil_social(:norte) ->> 'id'),
  'DATOS_INVALIDOS', 'no se sigue a sí mismo');
select results_eq(format($$ select alias from public.listar_seguimiento_social(%L, 'seguidos') $$, :norte), $$ values ('Toro.83') $$, 'seguidos');
select throws_ok('select * from public.seguimiento_social', '42501', null, 'nadie lee la tabla directamente');
select throws_ok('select * from public.perfil_social', '42501', null, 'tampoco los perfiles');

-- -----------------------------------------------------------------------------
-- Publicar y feed
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ select public.publicar_social(%L, 'entrenamiento', 'e4600000-0000-4000-8000-000000000002') $$, :norte),
  'NO_ENCONTRADO', 'no comparte uno ajeno');
select throws_ok(format($$ select public.publicar_social(%L, 'entrenamiento', 'e4600000-0000-4000-8000-000000000003') $$, :norte),
  'NO_ENCONTRADO', 'no comparte uno sin terminar');
select throws_ok(format($$ select public.publicar_social(%L, 'foto', 'x') $$, :norte), 'DATOS_INVALIDOS', 'tipo cerrado');
select is((public.vista_previa_publicacion(:norte, 'entrenamiento', 'e4600000-0000-4000-8000-000000000001') ->> 'publicacionId'), null,
  'la vista previa no publica');
select public.publicar_social(:norte, 'entrenamiento', 'e4600000-0000-4000-8000-000000000001') as pub_e \gset
select is(public.publicar_social(:norte, 'entrenamiento', 'e4600000-0000-4000-8000-000000000001'), :'pub_e'::uuid, 'compartir dos veces no duplica');
select lives_ok(format($$ select public.publicar_social(%L, 'logro', 'sesiones_10') $$, :norte), 'comparte un logro');
select is((select count(*)::integer from public.feed_social(:norte)), 2, 've las propias');

select tests.como('socio.norte@ejemplo.test');
select results_eq(format($$ select datos from public.feed_social(%L) where tipo = 'entrenamiento' $$, :norte),
  $$ values ('{"fecha": "2026-12-10", "series": 18, "records": 0, "duracionS": 3480, "volumenKg": 4320.00, "ejercicios": 0}'::jsonb) $$,
  'vista fija sin título, notas ni sede');
select results_eq(format($$ select datos ->> 'ganadoEl', alias, mia from public.feed_social(%L) where tipo = 'logro' $$, :norte),
  $$ values ('2026-12-03', 'Toro.83', false) $$, 'logro en el feed');
select throws_ok(format($$ select public.borrar_publicacion_social(%L) $$, :'pub_e'), 'NO_ENCONTRADO', 'no borra ajenas');
reset role;
update public.entrenamiento set volumen_kg = 4500 where id = 'e4600000-0000-4000-8000-000000000001';
select tests.como('socio.norte@ejemplo.test');
select is((select datos ->> 'volumenKg' from public.feed_social(:norte) where tipo = 'entrenamiento'), '4320.00', 'editar no cambia lo publicado');

-- Menor que no sigue: no ve nada
select tests.como('socio.menor@ejemplo.test');
select is_empty(format($$ select * from public.feed_social(%L) $$, :norte), 'sin seguir no se ven publicaciones');

-- Otra cadena
select tests.como('socio.sur@ejemplo.test');
select is_empty(format($$ select * from public.feed_social(%L) $$, :sur), 'en otra cadena no aparece nada');
select throws_ok(format($$ select public.ver_perfil_social(%L, %L) $$, :sur, :'p_toro'), 'NO_DISPONIBLE', 'perfil de otra cadena');
select throws_ok(format($$ select public.feed_social(%L) $$, :norte), 'SIN_PERFIL_SOCIAL', 'feed de cadena ajena');

-- Alias nuevo se ve en lo publicado
select tests.como('socio.centro@ejemplo.test');
select lives_ok(format($$ select public.cambiar_alias_social(%L, 'ElToro') $$, :norte), 'cambia alias');
select tests.como('socio.norte@ejemplo.test');
select is((select distinct alias from public.feed_social(:norte)), 'ElToro', 'las publicaciones muestran el alias nuevo');

-- Baja: oculto, sin borrar
reset role;
update public.membresia set estado = 'baja', baja_en = now() where usuario_id = :'centro' and gimnasio_id = :norte and rol = 'socio';
select tests.como('socio.norte@ejemplo.test');
select is_empty(format($$ select * from public.feed_social(%L) $$, :norte), 'la baja oculta sus publicaciones');
select is_empty(format($$ select * from public.buscar_perfiles_sociales(%L, 'eltoro') $$, :norte), 'y no se lo encuentra');
reset role;
update public.membresia set estado = 'activa', baja_en = null where usuario_id = :'centro' and gimnasio_id = :norte and rol = 'socio';
select is((select count(*)::integer from public.publicacion_social where usuario_id = :'centro'), 2, 'la baja no borra');

-- -----------------------------------------------------------------------------
-- Bloqueo
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select id as p_tomi from public.buscar_perfiles_sociales(:norte, 'tom') \gset
select public.seguir_social(:norte, :'p_tomi');
select lives_ok(format($$ select public.bloquear_social(%L, %L) $$, :norte, :'p_tomi'), 'bloquea');
select is((public.mi_perfil_social(:norte) ->> 'seguidores')::integer, 0, 'se cortan los seguidores');
select is((public.mi_perfil_social(:norte) ->> 'seguidos')::integer, 0, 'y los seguidos');
select results_eq(format($$ select alias from public.listar_bloqueados_social(%L) $$, :norte), $$ values ('Tomi') $$, 'lista de bloqueados');

select tests.como('socio.norte@ejemplo.test');
select is_empty(format($$ select * from public.buscar_perfiles_sociales(%L, 'eltoro') $$, :norte), 'el bloqueado no lo encuentra');
select throws_ok(format($$ select public.seguir_social(%L, %L) $$, :norte, :'p_toro'), 'NO_DISPONIBLE', 'ni lo puede seguir');
select is_empty(format($$ select * from public.feed_social(%L) $$, :norte), 'ni ve sus publicaciones');

select tests.como('socio.centro@ejemplo.test');
select lives_ok(format($$ select public.desbloquear_social(%L, %L) $$, :norte, :'p_tomi'), 'desbloquea');
select tests.como('socio.norte@ejemplo.test');
select is((public.ver_perfil_social(:norte, :'p_toro') ->> 'loSigo')::boolean, false, 'desbloquear no restaura el seguimiento');

-- -----------------------------------------------------------------------------
-- Exportación, retiro, revocación
-- -----------------------------------------------------------------------------
select public.seguir_social(:norte, :'p_toro');
reset role;
select is((public.exportar_datos_titular(:'centro', :norte) -> 'perfil_social' -> 0 ->> 'seguidores')::integer, 1,
  'el export dice cuántos lo siguen');
select is(jsonb_array_length(public.exportar_datos_titular(:'centro', :norte) -> 'publicaciones_sociales'), 2, 'export: publicaciones');
select is(public.exportar_datos_titular(:'otro', :norte) -> 'siguiendo' -> 0 ->> 'alias', 'ElToro', 'export: alias que sigue');

select tests.como('socio.centro@ejemplo.test');
select lives_ok(format($$ select public.retirar_consentimiento(%L, 'perfil_social') $$, :norte), 'retira');
reset role;
select is((select count(*)::integer from public.perfil_social where usuario_id = :'centro')
        + (select count(*)::integer from public.publicacion_social where usuario_id = :'centro')
        + (select count(*)::integer from public.seguimiento_social where seguido_id = :'centro' or seguidor_id = :'centro'), 0,
  'retirar borra todo lo social');
select tests.como('socio.norte@ejemplo.test');
select lives_ok(format($$ select public.cambiar_alias_social(%L, 'ElToro') $$, :norte), 'el alias quedó libre');

reset role;
select privado.revocar_tutor(:'menor', :norte);
select is((select count(*)::integer from public.perfil_social where usuario_id = :'menor'), 0, 'revocar el tutor borra lo social del menor');
select public.borrar_datos_titular(:'otro', :norte);
select is((select count(*)::integer from public.perfil_social where usuario_id = :'otro'), 0, 'borrar la cuenta borra lo social');

select * from finish();
rollback;
