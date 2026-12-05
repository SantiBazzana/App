-- C-20: spec metas-nutricionales — metas por socio y cadena, déficit bloqueado para menores
-- en la base (RN-NU-08, design D5) y origen "profesional" fuera de F1.
begin;
\ir _helpers.psql

select plan(12);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set m_menor '''c3300000-0000-4000-8000-000000000001'''
\set m_centro '''c3300000-0000-4000-8000-000000000002'''

select tests.id('socio.menor@ejemplo.test') as menor \gset
select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.norte@ejemplo.test') as norte_socia \gset

-- Como postgres: el menor (16 años en el seed) con autorización del tutor y consentimiento;
-- la socia de Norte sin fecha de nacimiento.
update public.perfil_cadena set tutor_autorizado_en = now() where usuario_id = :'menor' and gimnasio_id = :norte;
update public.perfil_cadena set fecha_nacimiento = null where usuario_id = :'norte_socia' and gimnasio_id = :norte;
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
select u, :norte, 'registro_nutricional', 'v-test' from unnest(array[:'menor', :'centro', :'norte_socia']::uuid[]) as u
on conflict do nothing;

create function tests.meta(p_objetivo text, p_tipo_dia text default 'todos', p_origen text default 'calculada')
returns text language sql as $$
  select format($f$ insert into public.meta_nutricional (gimnasio_id, usuario_id, vigente_desde, tipo_dia, kcal, proteinas_g,
                                                         carbohidratos_g, grasas_g, objetivo, origen)
                    values ('b0000000-0000-4000-8000-000000000001', auth.uid(), current_date, %L, 2000, 120, 220, 60, %L, %L) $f$,
                p_tipo_dia, p_objetivo, p_origen);
$$;
grant execute on function tests.meta(text, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Menor de edad
-- -----------------------------------------------------------------------------
select tests.como('socio.menor@ejemplo.test');
select throws_ok(tests.meta('bajar_grasa'), 'P0001', 'OBJETIVO_NO_PERMITIDO_MENOR',
  'un menor con autorización del tutor no elige bajar grasa');
select lives_ok(tests.meta('mantener', 'entreno'), 'un menor elige mantener');
select lives_ok(
  $$ update public.meta_nutricional set kcal = 2100 where usuario_id = auth.uid() $$,
  'un menor edita las kcal de su meta');
select throws_ok(
  $$ update public.meta_nutricional set objetivo = 'bajar_grasa' where usuario_id = auth.uid() $$,
  'P0001', 'OBJETIVO_NO_PERMITIDO_MENOR', 'un menor no cambia su meta a bajar grasa');

reset role;
select throws_ok(
  format($$ insert into public.meta_nutricional (gimnasio_id, usuario_id, vigente_desde, kcal, proteinas_g, carbohidratos_g, grasas_g, objetivo)
            values (%L, %L, current_date + 1, 2000, 120, 220, 60, 'bajar_grasa') $$, :norte, :'menor'),
  'P0001', 'OBJETIVO_NO_PERMITIDO_MENOR', 'el bloqueo vale en la base aun sin RLS (por ejemplo, desde una función del servidor)');

-- -----------------------------------------------------------------------------
-- Adultos, sin fecha de nacimiento y justo 18 años
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select lives_ok(tests.meta('bajar_grasa'), 'un adulto elige bajar grasa');

select tests.como('socio.norte@ejemplo.test');
select throws_ok(tests.meta('bajar_grasa'), 'P0001', 'FALTA_FECHA_NACIMIENTO',
  'sin fecha de nacimiento en la cadena no se elige bajar grasa');
select lives_ok(tests.meta('ganar_musculo'), 'sin fecha de nacimiento se elige otro objetivo');

reset role;
update public.perfil_cadena set fecha_nacimiento = current_date - interval '18 years' + interval '1 day'
 where usuario_id = :'norte_socia' and gimnasio_id = :norte;
select tests.como('socio.norte@ejemplo.test');
select throws_ok(tests.meta('bajar_grasa', 'entreno'), 'P0001', 'OBJETIVO_NO_PERMITIDO_MENOR',
  'un día antes de cumplir 18 todavía es menor');
reset role;
update public.perfil_cadena set fecha_nacimiento = current_date - interval '18 years'
 where usuario_id = :'norte_socia' and gimnasio_id = :norte;
select tests.como('socio.norte@ejemplo.test');
select lives_ok(tests.meta('bajar_grasa', 'entreno'), 'el día que cumple 18 elige bajar grasa');

-- -----------------------------------------------------------------------------
-- Origen y autor de la edición
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select throws_ok(tests.meta('mantener', 'descanso', 'profesional'), '42501', null,
  'el socio no guarda metas de origen profesional');

reset role;
update public.meta_nutricional set editada_por = null where usuario_id = :'centro';
select tests.como('socio.centro@ejemplo.test');
update public.meta_nutricional set kcal = 2200, origen = 'manual' where usuario_id = auth.uid();
reset role;
select is((select array_agg(distinct editada_por) from public.meta_nutricional where usuario_id = :'centro'),
  array[:'centro']::uuid[], 'la base registra quién editó la meta');

select * from finish();
rollback;
