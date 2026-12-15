-- C-32: spec informe-pdf. `datos_informe` la llama solo la Edge Function (service_role); acá corre
-- como postgres, que equivale.
begin;
\ir _helpers.psql

select no_plan();

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.norte@ejemplo.test') as snorte \gset
select tests.id('socio.menor@ejemplo.test') as menor \gset

update public.perfil_cadena set fecha_nacimiento = '1990-05-05' where usuario_id in (:'centro', :'snorte') and gimnasio_id = :norte;

create function tests.informe(p_usuario uuid, p_secciones text[] default '{entrenamientos}',
  p_desde date default current_date - 30, p_hasta date default current_date - 1,
  p_gimnasio uuid default 'b0000000-0000-4000-8000-000000000001') returns jsonb language sql as $$
  select public.datos_informe(p_usuario, p_gimnasio, p_desde, p_hasta, p_secciones) $$;
grant execute on function tests.informe(uuid, text[], date, date, uuid) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Quién la llama
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ select tests.informe(%L) $$, :'centro'), '42501', null, 'Ni el titular la llama desde la app');
select tests.anonimo();
select throws_ok(format($$ select tests.informe(%L) $$, :'centro'), '42501', null, 'Sin sesión tampoco');
reset role;
select throws_ok($$ set local role authenticated; select count(*) from privado.pedido_informe $$, '42501', null,
  'La tabla del tope no se lee desde la app');
reset role;

-- -----------------------------------------------------------------------------
-- Condiciones (D3)
-- -----------------------------------------------------------------------------
select throws_ok(format($$ select tests.informe(%L) $$, :'centro'), 'P0001', 'SIN_CONSENTIMIENTO', 'Sin compartir no se genera');
select tests.como('socio.centro@ejemplo.test');
select public.otorgar_consentimiento(:norte, 'compartir_profesional', 'v1');
select public.otorgar_consentimiento(:norte, 'registro_nutricional', 'v1');
select public.agregar_a_comida(:norte, current_date - 1, 'merienda', '{"nombre": "Alfajor de prueba", "kcal": 250}');
update public.registro_comida set nota = 'nota privada' where usuario_id = auth.uid();
reset role;
delete from privado.pedido_informe;

select throws_ok(format($$ select tests.informe(%L, p_gimnasio => %L) $$, :'centro', :sur),
  'P0001', 'NO_ES_MIEMBRO', 'No hay informe de una cadena ajena');
select throws_ok(format($$ select tests.informe(%L, '{}') $$, :'centro'), 'P0001', 'SECCIONES_INVALIDAS', 'Sin secciones');
select throws_ok(format($$ select tests.informe(%L, '{fotos}') $$, :'centro'), 'P0001', 'SECCIONES_INVALIDAS', 'Fotos solo con comidas');
select throws_ok(format($$ select tests.informe(%L, '{comidas,progreso}') $$, :'centro'), 'P0001', 'SECCIONES_INVALIDAS', 'Sección desconocida');
select throws_ok(format($$ select tests.informe(%L, p_desde => current_date - 1, p_hasta => current_date - 5) $$, :'centro'),
  'P0001', 'RANGO_INVALIDO', 'Rango invertido');
select throws_ok(format($$ select tests.informe(%L, p_hasta => current_date + 2) $$, :'centro'),
  'P0001', 'RANGO_INVALIDO', 'No termina en el futuro');
select throws_ok(format($$ select tests.informe(%L, p_desde => current_date - 93, p_hasta => current_date - 1) $$, :'centro'),
  'P0001', 'RANGO_INVALIDO', '93 días es demasiado');
select lives_ok(format($$ select tests.informe(%L, p_desde => current_date - 92, p_hasta => current_date - 1) $$, :'centro'),
  '92 días entra');
delete from privado.pedido_informe;

-- -----------------------------------------------------------------------------
-- Contenido
-- -----------------------------------------------------------------------------
select tests.informe(:'centro', '{comidas,fotos,entrenamientos,peso}') as r \gset
select is(:'r'::jsonb ->> 'cadena', 'Cadena Norte', 'Trae la cadena');
select is(:'r'::jsonb ->> 'nombre', (select nombre || ' ' || apellido from public.perfil_cadena where usuario_id = :'centro' and gimnasio_id = :norte), 'y el nombre');
select ok(:'r'::jsonb ?& array['color', 'zonaHoraria', 'sinNutricion', 'comidas', 'fotos', 'metas', 'agua', 'entrenamientos', 'peso'], 'Trae lo que necesita el PDF');
select is((:'r'::jsonb ->> 'sinNutricion')::boolean, false, 'Con registro nutricional vigente');
select is(:'r'::jsonb #>> '{comidas,0,items,0,nombre}', 'Alfajor de prueba', 'Trae los ítems');
select ok(:'r' !~* 'nota|comentario|@ejemplo|fecha_?nacimiento', 'Sin notas, comentarios, email ni nacimiento');

select tests.informe(:'centro', '{entrenamientos}') as s \gset
select ok(not (:'s'::jsonb ?| array['comidas', 'fotos', 'metas', 'agua', 'peso']), 'Solo lo elegido');

-- El enlace y el informe muestran lo mismo (D6).
select tests.como('socio.centro@ejemplo.test');
select public.crear_enlace_compartido(:norte, current_date - 30, current_date - 1, '{comidas,fotos,entrenamientos,peso}', 7) ->> 'token' as token \gset
reset role;
select public.leer_enlace_compartido(encode(extensions.digest(:'token', 'sha256'), 'hex'), encode(extensions.digest('o', 'sha256'), 'hex')) as e \gset
select is(:'r'::jsonb - array['color', 'zonaHoraria', 'sinNutricion'], :'e'::jsonb - array['resultado', 'venceEn'],
  'Mismos datos que el enlace');

select tests.como('socio.centro@ejemplo.test');
select public.retirar_consentimiento(:norte, 'registro_nutricional');
reset role;
select tests.informe(:'centro', '{comidas,entrenamientos}') as n \gset
select ok(not (:'n'::jsonb ?| array['comidas', 'agua', 'metas', 'fotos']), 'Sin registro nutricional no hay comidas');
select is((:'n'::jsonb ->> 'sinNutricion')::boolean, true, 'y lo avisa');
select is((tests.informe(:'centro', '{entrenamientos}') ->> 'sinNutricion')::boolean, false, 'Sin pedir comidas no avisa');

-- -----------------------------------------------------------------------------
-- Cadena suspendida, baja y membresía
-- -----------------------------------------------------------------------------
delete from privado.pedido_informe;
update public.gimnasio set estado = 'suspendido', suspendida_en = now() where id = :norte;
select lives_ok(format($$ select tests.informe(%L) $$, :'centro'), 'Cadena suspendida: se puede generar');
update public.gimnasio set estado = 'baja' where id = :norte;
select throws_ok(format($$ select tests.informe(%L) $$, :'centro'), 'P0001', 'NO_ES_MIEMBRO', 'Cadena de baja: no');
update public.gimnasio set estado = 'activo', suspendida_en = null where id = :norte;
update public.membresia set estado = 'baja', baja_en = now() where usuario_id = :'centro' and gimnasio_id = :norte;
select throws_ok(format($$ select tests.informe(%L) $$, :'centro'), 'P0001', 'NO_ES_MIEMBRO', 'Membresía de baja: no');
update public.membresia set estado = 'activa', baja_en = null where usuario_id = :'centro' and gimnasio_id = :norte;

-- -----------------------------------------------------------------------------
-- Menores y fecha de nacimiento
-- -----------------------------------------------------------------------------
select tests.como('socio.menor@ejemplo.test');
select public.otorgar_consentimiento(:norte, 'compartir_profesional', 'v1');
reset role;
select throws_ok(format($$ select tests.informe(%L) $$, :'menor'), 'P0001', 'REQUIERE_AUTORIZACION_TUTOR', 'Menor sin autorización');
update public.perfil_cadena set tutor_autorizado_en = now() where usuario_id = :'menor' and gimnasio_id = :norte;
select lives_ok(format($$ select tests.informe(%L) $$, :'menor'), 'Con autorización, sí');

select tests.como('socio.norte@ejemplo.test');
select public.otorgar_consentimiento(:norte, 'compartir_profesional', 'v1');
reset role;
update public.perfil_cadena set fecha_nacimiento = null where usuario_id = :'snorte' and gimnasio_id = :norte;
select throws_ok(format($$ select tests.informe(%L) $$, :'snorte'), 'P0001', 'FALTA_FECHA_NACIMIENTO', 'Sin fecha no se sabe la edad');

-- -----------------------------------------------------------------------------
-- Tope por hora (D5)
-- -----------------------------------------------------------------------------
delete from privado.pedido_informe;
select tests.informe(:'centro') from generate_series(1, 5);
select throws_ok(format($$ select tests.informe(%L) $$, :'centro'), 'P0001', 'DEMASIADOS_PEDIDOS', 'El sexto en una hora se rechaza');
select lives_ok(format($$ select tests.informe(%L) $$, :'menor'), 'El tope es por persona');
update privado.pedido_informe set creado_en = now() - interval '61 minutes' where usuario_id = :'centro';
select lives_ok(format($$ select tests.informe(%L) $$, :'centro'), 'Pasada la hora, vuelve a andar');
update privado.pedido_informe set creado_en = now() - interval '25 hours';
select tests.informe(:'menor') as _ \gset
select is((select count(*)::int from privado.pedido_informe), 1, 'Los de más de un día se purgan');

select * from finish();
rollback;
