-- C-55: specs nutricionista-de-cadena, roles-y-alcance-por-sede y consentimientos.
begin;
\ir _helpers.psql
\ir _nutri.psql
select no_plan();

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.menor@ejemplo.test') as menor \gset
select tests.id('nutri.centro@ejemplo.test') as nc \gset
select tests.id('nutri.dos@ejemplo.test') as nd \gset

create function tests.vigentes(p_socio uuid) returns bigint language sql security definer as $$
  select count(*) from public.vinculo_nutricionista where socio_id = p_socio and terminado_en is null $$;

-- Alta y baja por sede ---------------------------------------------------------
select tests.como('entrenador.centro@ejemplo.test');
select throws_ok($$ select public.alta_nutricionista_en_sede(tests.id('nutri.centro@ejemplo.test'), 'c0000000-0000-4000-8000-000000000001') $$,
  'P0001', 'SIN_PERMISO', 'Un entrenador no suma nutricionistas');
select tests.como('admin.centro1@ejemplo.test');
select throws_ok($$ select public.alta_nutricionista_en_sede(tests.id('nutri.centro@ejemplo.test'), 'c0000000-0000-4000-8000-000000000002') $$,
  'P0001', 'SIN_PERMISO', 'La admin de Centro no suma en Norte');
select lives_ok($$ select public.alta_nutricionista_en_sede(tests.id('nutri.centro@ejemplo.test'), 'c0000000-0000-4000-8000-000000000001') $$,
  'La admin de Centro suma en Centro');
select lives_ok($$ select public.sumar_al_equipo('b0000000-0000-4000-8000-000000000001', 'nutri.dos@ejemplo.test', 'nutricionista', 'c0000000-0000-4000-8000-000000000001') $$,
  'También desde Equipo por email');
select is((select count(*) from public.equipo_de_mi_alcance(:norte) where rol = 'nutricionista'), 2::bigint, 'Equipo los muestra');
reset role;
select tests.sumar_nutri('nutri.norte@ejemplo.test', :norte, :norte_sede);
select tests.sumar_nutri('nutri.sur@ejemplo.test', :sur, 'c0000000-0000-4000-8000-000000000003');
insert into public.membresia_sede (membresia_id, sede_id, origen)
  select id, :norte_sede, 'asignada' from public.membresia where usuario_id = :'nd' and rol = 'nutricionista';

-- Disponibles y elegir ---------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select results_eq($$ select usuario_id from public.nutricionistas_disponibles('b0000000-0000-4000-8000-000000000001') order by 1 $$,
  $$ values (tests.id('nutri.centro@ejemplo.test')), (tests.id('nutri.dos@ejemplo.test')) $$, 'Solo los de sus sedes');
select throws_ok($$ select public.elegir_nutricionista('b0000000-0000-4000-8000-000000000001', tests.id('nutri.centro@ejemplo.test')) $$,
  'P0001', 'SIN_CONSENTIMIENTO', 'Sin consentimientos no se elige');
select throws_ok($$ select tests.elegir('nutri.norte@ejemplo.test') $$, 'P0001', 'NUTRICIONISTA_NO_DISPONIBLE', 'De otra sede');
select throws_ok($$ select tests.elegir('nutri.sur@ejemplo.test') $$, 'P0001', 'NUTRICIONISTA_NO_DISPONIBLE', 'De otra cadena');
select throws_ok($$ select tests.elegir('entrenador.centro@ejemplo.test') $$, 'P0001', 'NUTRICIONISTA_NO_DISPONIBLE', 'Un entrenador no es nutricionista');
select lives_ok($$ select tests.elegir('nutri.centro@ejemplo.test') $$, 'Elige');
select is(public.mi_nutricionista(:norte) #>> '{vinculo,nutricionistaId}', :'nc', 'Lo ve como su nutricionista');
select is((public.mi_nutricionista(:norte) ->> 'disponibles')::int, 2, 'y cuántos hay');

reset role;
select ok(privado.nutricionista_de(:'centro', :norte) = :'nc'::uuid, 'Vínculo válido');

-- Cambiar de nutricionista -----------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select lives_ok($$ select tests.elegir('nutri.dos@ejemplo.test') $$, 'Cambia');
reset role;
select is((select count(*) from public.vinculo_nutricionista where socio_id = :'centro' and terminado_en is null), 1::bigint, 'Uno vigente');
select is((select motivo_fin from public.vinculo_nutricionista where socio_id = :'centro' and nutricionista_id = :'nc'), 'cambio', 'El anterior terminó');

-- Quién lee la tabla -----------------------------------------------------------
select tests.como('jefe.norte@ejemplo.test');
select is((select count(*) from public.vinculo_nutricionista), 0::bigint, 'El Jefe no ve vínculos');
select tests.como('admin.centro1@ejemplo.test');
select is((select count(*) from public.vinculo_nutricionista), 0::bigint, 'La admin tampoco');
select tests.como('superadmin@ejemplo.test');
select is((select count(*) from public.vinculo_nutricionista), 0::bigint, 'Ni el superadmin');
select tests.como('nutri.dos@ejemplo.test');
select is((select count(*) from public.vinculo_nutricionista), 0::bigint, 'El nutricionista no lee la tabla directo');
select tests.como('socio.norte@ejemplo.test');
select is((select count(*) from public.vinculo_nutricionista), 0::bigint, 'Otra socia no ve nada');
select tests.como('socio.centro@ejemplo.test');
select throws_ok($$ update public.vinculo_nutricionista set terminado_en = null $$, '42501', null, 'No se escribe directo');

-- Cortes -----------------------------------------------------------------------
select public.retirar_consentimiento(:norte, 'compartir_nutricionista');
select is(tests.vigentes(:'centro'), 0::bigint, 'Retirar el consentimiento termina el vínculo');
select public.otorgar_consentimiento(:norte, 'compartir_nutricionista', 'v1');
select is(tests.vigentes(:'centro'), 0::bigint, 'Volver a otorgarlo no lo reactiva');
select tests.elegir('nutri.dos@ejemplo.test');
select public.retirar_consentimiento(:norte, 'registro_nutricional');
select is(tests.vigentes(:'centro'), 0::bigint, 'Retirar registro nutricional también');

select tests.elegir('nutri.centro@ejemplo.test');
reset role;
-- Sin sede en común: no termina, pero no sirve.
update public.membresia_sede set baja_en = now()
 where membresia_id = (select id from public.membresia where usuario_id = :'nc' and rol = 'nutricionista');
select is(privado.nutricionista_de(:'centro', :norte), null::uuid, 'Sin sede en común no hay acceso');
update public.membresia_sede set baja_en = null
 where membresia_id = (select id from public.membresia where usuario_id = :'nc' and rol = 'nutricionista');
select is(privado.nutricionista_de(:'centro', :norte), :'nc'::uuid, 'Vuelve al compartir sede');
update public.gimnasio set estado = 'suspendido' where id = :norte;
select is(privado.nutricionista_de(:'centro', :norte), null::uuid, 'Con la cadena suspendida tampoco');
update public.gimnasio set estado = 'activo' where id = :norte;

select tests.como('admin.centro1@ejemplo.test');
select public.quitar_nutricionista_de_sede(:'nc', :centro_sede);
reset role;
select is(tests.vigentes(:'centro'), 0::bigint, 'Quitar al nutricionista de su última sede termina sus vínculos');

-- Baja del socio ---------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select tests.elegir('nutri.dos@ejemplo.test');
reset role;
update public.membresia set estado = 'baja', baja_en = now() where usuario_id = :'centro' and gimnasio_id = :norte and rol = 'socio';
select is(tests.vigentes(:'centro'), 0::bigint, 'La baja del socio termina el vínculo');

-- Menor ------------------------------------------------------------------------
select tests.como('socio.menor@ejemplo.test');
select throws_ok($$ select public.otorgar_consentimiento('b0000000-0000-4000-8000-000000000001', 'compartir_nutricionista', 'v1') $$,
  'P0001', 'REQUIERE_AUTORIZACION_TUTOR', 'Un menor necesita al tutor');
reset role;
update public.perfil_cadena set tutor_autorizado_en = now() where usuario_id = :'menor' and gimnasio_id = :norte;
select tests.como('socio.menor@ejemplo.test');
select lives_ok($$ select tests.elegir('nutri.dos@ejemplo.test') $$, 'Con autorización elige');
reset role;
select privado.revocar_tutor(:'menor', :norte);
select is(tests.vigentes(:'menor'), 0::bigint, 'Revocar al tutor termina el vínculo');

select tests.anonimo();
select throws_ok($$ select public.nutricionistas_disponibles('b0000000-0000-4000-8000-000000000001') $$, '42501', null, 'Anónimo no');

select * from finish();
rollback;
