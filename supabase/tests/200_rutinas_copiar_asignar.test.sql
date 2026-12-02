-- C-12: spec rutinas-y-plantillas — asignar una rutina a un socio (consentimiento y sede
-- compartida), rutina asignada de solo lectura (RN-RU-03) y copia a "Mis rutinas" (RN-RU-04).
begin;
\ir _helpers.psql

select plan(43);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set banca   '''f1000000-0000-4000-8000-000000000001'''
\set curl    '''f1000000-0000-4000-8000-000000000008'''
\set z_ej    '''e9400000-0000-4000-8000-000000000099'''
\set r_asig   '''e9400000-0000-4000-8000-000000000001'''
\set r_tpl    '''e9400000-0000-4000-8000-000000000002'''
\set r_plat   '''e9400000-0000-4000-8000-000000000003'''
\set r_gym    '''e9400000-0000-4000-8000-000000000004'''
\set r_otro   '''e9400000-0000-4000-8000-000000000005'''
\set r_borr   '''e9400000-0000-4000-8000-000000000006'''
\set r_propia '''e9400000-0000-4000-8000-000000000007'''
\set r_asig2  '''e9400000-0000-4000-8000-000000000008'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('entrenador.centro@ejemplo.test') as elena \gset
select tests.id('entrenador.dos@ejemplo.test') as ezequiel \gset

-- Datos de prueba (como postgres).
insert into public.ejercicio (id, ambito, nombre, equipamiento, musculo_primario, tipo)
values (:z_ej, 'global', 'Zeta que se va a borrar', 'barra', 'pecho', 'peso_reps');
insert into public.rutina (id, propietario, gimnasio_id, usuario_id, nombre, notas, es_plantilla, borrado_en)
values
  (:r_asig,   'entrenador', :norte, :'elena', 'Zeta plan de Santiago', 'Semana 1', false, null),
  (:r_tpl,    'entrenador', :norte, :'elena', 'Zeta plantilla de Elena', null, true, null),
  (:r_plat,   'plataforma', null,   null,     'Zeta general', null, true, null),
  (:r_gym,    'gimnasio',   :norte, null,     'Zeta de la casa', null, true, null),
  (:r_otro,   'socio',      :norte, tests.id('socio.norte@ejemplo.test'), 'Zeta de Sabrina', null, false, null),
  (:r_borr,   'plataforma', null,   null,     'Zeta borrada', null, true, now()),
  (:r_propia, 'socio',      :norte, :'centro', 'Zeta propia', null, false, null),
  (:r_asig2,  'entrenador', :norte, :'elena', 'Zeta semana 2', null, false, null);
insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, orden, grupo_superserie, series_objetivo, reps_min, reps_max, descanso_s, notas)
values
  (:r_asig, :banca, 1, 1, 4, 8, 12, 90, 'Bajá controlado'),
  (:r_asig, :curl,  2, 1, 3, 10, 15, 60, null),
  (:r_asig, :z_ej,  3, null, 2, null, null, null, null),
  (:r_plat, :banca, 1, null, 5, null, null, 120, null),
  (:r_gym, :curl, 1, null, 3, null, null, null, null),
  (:r_tpl, :banca, 1, null, 3, null, null, null, null),
  (:r_propia, :curl, 1, null, 3, null, null, null, null);
update public.ejercicio set borrado_en = now() where id = :z_ej;
-- Santiago (sede Centro) y Sabrina (sede Norte) le comparten sus datos al entrenador.
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'centro', :norte, 'compartir_entrenador', 'v-test'),
       (tests.id('socio.norte@ejemplo.test'), :norte, 'compartir_entrenador', 'v-test');

-- Requirement: Asignar una rutina a un socio
select tests.como('entrenador.centro@ejemplo.test');
select lives_ok(format($$ insert into public.asignacion_rutina (gimnasio_id, rutina_id, entrenador_id, socio_id) values (%L, %L, %L, %L) $$,
                       :norte, :r_asig, :'elena', :'centro'),
  'Asignar con consentimiento y sede compartida');
select throws_ok(format($$ insert into public.asignacion_rutina (gimnasio_id, rutina_id, entrenador_id, socio_id) values (%L, %L, %L, %L) $$,
                        :norte, :r_asig, :'elena', :'centro'),
  '23505', null, 'Una sola asignación activa por rutina y socio');
select throws_ok(format($$ insert into public.asignacion_rutina (gimnasio_id, rutina_id, entrenador_id, socio_id) values (%L, %L, %L, tests.id('socio.menor@ejemplo.test')) $$,
                        :norte, :r_asig, :'elena'),
  '42501', null, 'Asignar sin consentimiento: rechazado');
select throws_ok(format($$ insert into public.asignacion_rutina (gimnasio_id, rutina_id, entrenador_id, socio_id) values (%L, %L, %L, tests.id('socio.norte@ejemplo.test')) $$,
                        :norte, :r_asig, :'elena'),
  '42501', null, 'Asignar a un socio de otra sede: rechazado');
select throws_ok(format($$ insert into public.asignacion_rutina (gimnasio_id, rutina_id, entrenador_id, socio_id) values (%L, %L, %L, %L) $$,
                        :norte, :r_tpl, :'elena', :'centro'),
  'P0001', 'RUTINA_NO_ASIGNABLE', 'Asignar una plantilla: rechazado');
select throws_ok(format($$ update public.asignacion_rutina set socio_id = tests.id('socio.menor@ejemplo.test') where rutina_id = %L $$, :r_asig),
  '42501', null, 'La asignación no cambia de socio');

select tests.como('entrenador.dos@ejemplo.test');
select throws_ok(format($$ insert into public.asignacion_rutina (gimnasio_id, rutina_id, entrenador_id, socio_id) values (%L, %L, %L, %L) $$,
                        :norte, :r_asig, :'ezequiel', :'centro'),
  'P0001', 'RUTINA_NO_ASIGNABLE', 'Otro entrenador no asigna una rutina ajena');
select throws_ok(format($$ insert into public.asignacion_rutina (gimnasio_id, rutina_id, entrenador_id, socio_id) values (%L, %L, %L, %L) $$,
                        :norte, :r_asig, :'elena', :'centro'),
  '42501', null, 'Ni asigna en nombre de otra entrenadora');
select is_empty(format('select 1 from public.asignacion_rutina where rutina_id = %L', :r_asig), 'Otro entrenador no ve asignaciones ajenas');

select tests.como('admin.centro1@ejemplo.test');
select isnt_empty(format('select 1 from public.asignacion_rutina where rutina_id = %L', :r_asig), 'El admin de sede lee las asignaciones de la cadena');
select tests.como('socio.norte@ejemplo.test');
select is_empty(format('select 1 from public.asignacion_rutina where rutina_id = %L', :r_asig), 'Otro socio no ve asignaciones ajenas');

-- Requirement: El socio no edita la rutina asignada
select tests.como('socio.centro@ejemplo.test');
select isnt_empty(format('select 1 from public.asignacion_rutina where rutina_id = %L', :r_asig), 'El socio ve su asignación');
select isnt_empty(format('select 1 from public.rutina where id = %L', :r_asig), 'El socio ve la rutina asignada');
select is((select count(*)::int from public.ejercicio_de_rutina where rutina_id = :r_asig), 3, 'Y sus ejercicios');
update public.rutina set nombre = 'Cambiada por el socio', borrado_en = now() where id = :r_asig;
delete from public.ejercicio_de_rutina where rutina_id = :r_asig;
update public.ejercicio_de_rutina set series_objetivo = 10 where rutina_id = :r_asig;
select throws_ok(format($$ insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id) values (%L, %L) $$, :r_asig, :banca),
  '42501', null, 'El socio no agrega ejercicios a la rutina asignada');
reset role;
select is((select nombre || coalesce(borrado_en::text, '') from public.rutina where id = :r_asig), 'Zeta plan de Santiago',
  'El socio no renombró ni borró la rutina asignada');
select is((select count(*)::int from public.ejercicio_de_rutina where rutina_id = :r_asig and series_objetivo <> 10), 3,
  'El socio no quitó ni cambió sus ejercicios');

-- Requirement: Copiar una rutina a "Mis rutinas"
select tests.como('socio.centro@ejemplo.test');
select public.copiar_rutina(:r_asig, :norte) as copia \gset
reset role;
select results_eq(
  format($$ select propietario::text, gimnasio_id, usuario_id, carpeta_id, nombre, notas, es_plantilla, origen_rutina_id from public.rutina where id = %L $$, :'copia'),
  format($$ values ('socio'::text, %L::uuid, %L::uuid, null::uuid, 'Zeta plan de Santiago'::text, 'Semana 1'::text, false, %L::uuid) $$, :norte, :'centro', :r_asig),
  'La copia es una rutina propia, sin carpeta, que recuerda de dónde vino');
select results_eq(
  format($$ select ejercicio_id, orden, grupo_superserie, series_objetivo, reps_objetivo, reps_min, reps_max, peso_objetivo_kg, descanso_s, notas
              from public.ejercicio_de_rutina where rutina_id = %L order by orden $$, :'copia'),
  format($$ select ejercicio_id, orden, grupo_superserie, series_objetivo, reps_objetivo, reps_min, reps_max, peso_objetivo_kg, descanso_s, notas
              from public.ejercicio_de_rutina where rutina_id = %L and ejercicio_id <> %L order by orden $$, :r_asig, :z_ej),
  'Copia los ejercicios con su orden, superseries y objetivos, sin los borrados');
select tests.como('socio.centro@ejemplo.test');
update public.ejercicio_de_rutina set series_objetivo = 6 where rutina_id = :'copia';
update public.rutina set nombre = 'Mi versión' where id = :'copia';
reset role;
select is((select count(*)::int from public.ejercicio_de_rutina where rutina_id = :'copia' and series_objetivo = 6), 2, 'Editar la copia funciona');
select is((select count(*)::int from public.ejercicio_de_rutina where rutina_id = :r_asig and series_objetivo = 6), 0, 'Editar la copia no cambia el original');

select tests.como('socio.centro@ejemplo.test');
select isnt(public.copiar_rutina(:r_plat, :norte), null, 'Copia una plantilla general');
select isnt(public.copiar_rutina(:r_gym, :norte), null, 'Copia una plantilla del gimnasio');
select isnt(public.copiar_rutina(:r_tpl, :norte), null, 'Copia una plantilla de un entrenador');
select isnt(public.copiar_rutina(:r_propia, :norte), null, 'Duplica una rutina propia');
select throws_ok(format($$ select public.copiar_rutina(%L, %L) $$, :r_otro, :norte),
  'P0001', 'RUTINA_INEXISTENTE', 'Copiar la rutina de otro socio: inexistente');
select throws_ok(format($$ select public.copiar_rutina(%L, %L) $$, :r_borr, :norte),
  'P0001', 'RUTINA_INEXISTENTE', 'Copiar una rutina borrada: inexistente');
select throws_ok(format($$ select public.copiar_rutina(%L, %L) $$, gen_random_uuid(), :norte),
  'P0001', 'RUTINA_INEXISTENTE', 'Copiar una rutina que no existe: inexistente');
reset role;
select is((select count(*)::int from public.rutina where usuario_id = :'centro' and origen_rutina_id = :r_plat), 1,
  'La copia de la plantilla general queda en sus rutinas');

select tests.como('socio.sur@ejemplo.test');
select throws_ok(format($$ select public.copiar_rutina(%L, %L) $$, :r_gym, :sur),
  'P0001', 'RUTINA_INEXISTENTE', 'Un socio de otra cadena no copia la plantilla del gimnasio');
select throws_ok(format($$ select public.copiar_rutina(%L, %L) $$, :r_plat, :norte),
  'P0001', 'SIN_PERMISO', 'No copia en una cadena de la que no es socio');
select tests.como('entrenador.centro@ejemplo.test');
select throws_ok(format($$ select public.copiar_rutina(%L, %L) $$, :r_plat, :norte),
  'P0001', 'SIN_PERMISO', 'Sin membresía de socio no copia rutinas');

-- Desactivar la asignación
select lives_ok(format($$ update public.asignacion_rutina set activa = false where rutina_id = %L $$, :r_asig),
  'La entrenadora desactiva la asignación');
reset role;
select isnt((select desactivada_en from public.asignacion_rutina where rutina_id = :r_asig), null, 'Queda la fecha de desactivación');
select tests.como('socio.centro@ejemplo.test');
select is_empty(format('select 1 from public.rutina where id = %L', :r_asig), 'El socio deja de ver la rutina desactivada');
select throws_ok(format($$ select public.copiar_rutina(%L, %L) $$, :r_asig, :norte),
  'P0001', 'RUTINA_INEXISTENTE', 'Y ya no la puede copiar');
select tests.como('entrenador.centro@ejemplo.test');
select throws_ok(format($$ update public.asignacion_rutina set activa = true where rutina_id = %L $$, :r_asig),
  '23514', null, 'Una asignación desactivada no se reactiva');
select lives_ok(format($$ insert into public.asignacion_rutina (gimnasio_id, rutina_id, entrenador_id, socio_id) values (%L, %L, %L, %L) $$,
                       :norte, :r_asig, :'elena', :'centro'),
  'Se puede volver a asignar con una asignación nueva');

-- Si el socio retira el consentimiento, la asignación existente sigue.
reset role;
update public.consentimiento set retirado_en = now() where usuario_id = :'centro' and tipo = 'compartir_entrenador';
select tests.como('socio.centro@ejemplo.test');
select isnt_empty(format('select 1 from public.rutina where id = %L', :r_asig), 'Retirado el consentimiento, sigue viendo la rutina asignada');
select tests.como('entrenador.centro@ejemplo.test');
select throws_ok(format($$ insert into public.asignacion_rutina (gimnasio_id, rutina_id, entrenador_id, socio_id) values (%L, %L, %L, %L) $$,
                        :norte, :r_asig2, :'elena', :'centro'),
  '42501', null, 'Pero la entrenadora ya no le asigna rutinas nuevas');

-- Requirement: Cadena suspendida
reset role;
update public.gimnasio set estado = 'suspendido' where id = :norte;
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ select public.copiar_rutina(%L, %L) $$, :r_plat, :norte),
  'P0001', 'CADENA_SUSPENDIDA', 'Cadena suspendida: no copia rutinas');
select isnt_empty(format('select 1 from public.rutina where id = %L', :r_propia), 'Cadena suspendida: sigue viendo sus rutinas');

-- Sin sesión
select tests.anonimo();
select throws_ok(format($$ select public.copiar_rutina(%L, %L) $$, :r_plat, :norte), '42501', null, 'Sin sesión: no copia');

select * from finish();
rollback;
