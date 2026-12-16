-- C-54: specs baja-de-cadena, plataforma-superadmin, notificaciones-push y aislamiento-entre-cadenas.
begin;
\ir _helpers.psql

select plan(42);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur '''b0000000-0000-4000-8000-000000000002'''

select tests.id('superadmin@ejemplo.test') as super \gset
select tests.id('socio.norte@ejemplo.test') as solo \gset
select tests.id('socio.dos.cadenas@ejemplo.test') as dos \gset
select tests.id('jefe.norte@ejemplo.test') as jefe \gset

-- Datos de prueba (como postgres): archivos de la cadena, de una persona y de la otra cadena.
insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, fin, volumen_kg, series_total, version, foto_path)
values ('e5400000-0000-4000-8000-000000000001', :'solo', :norte, 'test', 'Pierna', now() - interval '3 days',
        now() - interval '3 days' + interval '1 hour', 100, 1, 1, :'solo' || '/e5400000-0000-4000-8000-000000000001/a.jpg'),
       ('e5400000-0000-4000-8000-000000000002', :'dos', :sur, 'test', 'Torso', now() - interval '2 days',
        now() - interval '2 days' + interval '1 hour', 100, 1, 1, :'dos' || '/e5400000-0000-4000-8000-000000000002/b.jpg');
insert into storage.objects (bucket_id, name) values
  ('fotos-entreno', :'solo' || '/e5400000-0000-4000-8000-000000000001/a.jpg'),
  ('fotos-entreno', :'dos' || '/e5400000-0000-4000-8000-000000000002/b.jpg'),
  ('marcas', 'b0000000-0000-4000-8000-000000000001/logo-1.png'),
  ('marcas', 'b0000000-0000-4000-8000-000000000002/logo-1.png'),
  ('exportaciones', 'cadenas/b0000000-0000-4000-8000-000000000001/datos.zip');
insert into public.dispositivo_push (usuario_id, gimnasio_id, expo_token, plataforma)
values (:'solo', :norte, 'ExpoPushToken[c54-solo]', 'android');
insert into public.preferencia_notificacion (usuario_id, gimnasio_id, avisos, comentarios, resumen)
values (:'solo', :norte, false, false, false)
on conflict (usuario_id, gimnasio_id) do update set avisos = false, comentarios = false, resumen = false;

-- Cuenta las filas de una cadena en cada tabla con gimnasio_id, salvo las que quedan a propósito.
create function tests.filas_de_cadena(p_gimnasio uuid) returns jsonb language plpgsql as $$
declare
  t record;
  n bigint;
  r jsonb := '{}';
begin
  for t in
    select c.table_schema as esquema, c.table_name as tabla
      from information_schema.columns c
      join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name
     where c.column_name = 'gimnasio_id' and c.table_schema in ('public', 'privado') and tb.table_type = 'BASE TABLE'
       and c.table_name not in ('accion_plataforma', 'borrado_cadena')
  loop
    execute format('select count(*) from %I.%I where gimnasio_id = $1', t.esquema, t.tabla) into n using p_gimnasio;
    if n > 0 then r := r || jsonb_build_object(t.tabla, n); end if;
  end loop;
  return r;
end;
$$;
select tests.filas_de_cadena(:sur) as sur_antes \gset

select is(privado.dias_antes_de_borrar_cadena(), 30, 'el plazo es de 30 días, como DIAS_ANTES_DE_BORRAR_CADENA');

-- -----------------------------------------------------------------------------
-- La baja
-- -----------------------------------------------------------------------------
select tests.como('superadmin@ejemplo.test');
select lives_ok(format($$ select public.admin_plataforma_dar_de_baja_cadena(%L, 'cadena-norte') $$, :norte), 'da de baja');
reset role;
select ok((select baja_en is not null from public.gimnasio where id = :norte), 'guarda la fecha de baja');
select is(
  (select count(*) from public.notificacion where gimnasio_id = :norte and tipo::text = 'fin_de_servicio'),
  (select count(distinct usuario_id) from public.membresia where gimnasio_id = :norte and rol = 'socio' and estado = 'activa'),
  'un aviso por socio activo');
select is(
  (select push_estado::text from public.notificacion where usuario_id = :'solo' and tipo::text = 'fin_de_servicio'),
  'pendiente', 'la push sale aunque tenga los avisos apagados');
select is(
  (select count(*) from public.notificacion where usuario_id = :'jefe' and tipo::text = 'fin_de_servicio'),
  0::bigint, 'quien solo es personal no recibe el aviso');
select is(public.fin_de_servicio('cadena-norte'),
  privado.dia_cadena(:norte, now() + interval '30 days'), 'fecha de fin en la zona de la cadena');
select is(public.fin_de_servicio('cadena-sur'), null, 'una cadena activa no tiene fecha de fin');
select is(public.estado_servicio('no-existe')::text, 'borrada', 'una cadena desconocida no existe para la app');

set local role service_role;
select results_eq(
  $$ select aviso_titulo, referencia_id from public.push_pendientes(500) where tipo = 'fin_de_servicio' $$,
  $$ values ('Cadena Norte'::text, 'b0000000-0000-4000-8000-000000000001'::uuid) $$,
  'la push lleva el nombre de la cadena y una referencia');
reset role;

select tests.como('socio.norte@ejemplo.test');
select is(
  (select titulo from public.mis_notificaciones(:norte) where tipo = 'fin_de_servicio'),
  'Cadena Norte', 'la bandeja trae el nombre de la cadena');

-- -----------------------------------------------------------------------------
-- Antes del plazo
-- -----------------------------------------------------------------------------
select tests.como('superadmin@ejemplo.test');
select throws_ok(format($$ select public.admin_plataforma_iniciar_borrado(%L, 'cadena-norte') $$, :norte),
  'PLAZO_NO_VENCIDO', 'no se borra antes de 30 días');
select lives_ok(format($$ select public.admin_plataforma_reactivar_cadena(%L) $$, :norte), 'se puede reactivar');
reset role;
select is((select baja_en from public.gimnasio where id = :norte), null, 'reactivar limpia la fecha');
select is((select count(*) from public.notificacion where gimnasio_id = :norte and tipo::text = 'fin_de_servicio'),
  0::bigint, 'y saca los avisos de fin de servicio');

select tests.como('superadmin@ejemplo.test');
select public.admin_plataforma_dar_de_baja_cadena(:norte, 'cadena-norte');
reset role;
update public.gimnasio set baja_en = now() - interval '31 days' where id = :norte;

-- -----------------------------------------------------------------------------
-- Permisos y confirmación
-- -----------------------------------------------------------------------------
select tests.como('jefe.norte@ejemplo.test');
select throws_ok(format($$ select public.admin_plataforma_iniciar_borrado(%L, 'cadena-norte') $$, :norte), 'SIN_PERMISO');
select throws_ok(format($$ select public.admin_plataforma_resumen_borrado(%L) $$, :norte), 'SIN_PERMISO');
select throws_ok(format($$ select public.borrado_avanzar(%L, 10) $$, :norte), '42501', null, 'las etapas son del servidor');
select throws_ok($$ select * from public.borrado_cadena $$, '42501', null, 'la tabla de avance está cerrada');

select tests.como('superadmin@ejemplo.test');
select throws_ok(format($$ select public.admin_plataforma_iniciar_borrado(%L, 'norte') $$, :norte), 'CONFIRMACION_INVALIDA');
select is((public.admin_plataforma_resumen_borrado(:norte) ->> 'archivos')::int, 3, 'cuenta los archivos de la cadena y de sus personas');
select ok((public.admin_plataforma_resumen_borrado(:norte) ->> 'conOtraCadena')::int >= 1, 'cuenta a quienes están en otra cadena');
select lives_ok(format($$ select public.admin_plataforma_iniciar_borrado(%L, 'cadena-norte') $$, :norte), 'inicia el borrado');
select throws_ok(format($$ select public.admin_plataforma_reactivar_cadena(%L) $$, :norte), 'BORRADO_INICIADO');
select is(public.admin_plataforma_avance_borrado(:norte) ->> 'etapa', 'archivos', 'empieza por los archivos');

-- -----------------------------------------------------------------------------
-- Etapas (como la Edge Function, con la service role)
-- -----------------------------------------------------------------------------
reset role;
set local role service_role;
select is((select count(*)::int from public.borrado_archivos(:norte, 100)), 3, 'lista los 3 archivos');
select is(public.borrado_avanzar(:norte, 2) ->> 'etapa', 'archivos', 'no avanza mientras queden archivos');
reset role;
-- Lo que haría la API de Storage (el borrado directo está bloqueado por un trigger).
set local session_replication_role = replica;
delete from storage.objects o using (select * from public.borrado_archivos(:norte, 100)) a
 where o.bucket_id = a.bucket and o.name = a.ruta;
set local session_replication_role = origin;
set local role service_role;
select is(public.borrado_avanzar(:norte, 2) ->> 'etapa', 'personas', 'pasa a las personas');
select is((public.borrado_avanzar(:norte, 2) ->> 'personasHechas')::int, 2, 'avanza de a tandas');
select lives_ok(format($$ select public.borrado_avanzar(%L, 500) $$, :norte), 'termina las personas');
select is(public.borrado_avanzar(:norte, 500) ->> 'etapa', 'cuentas', 'borra lo de la cadena');
reset role;

select is(tests.filas_de_cadena(:norte), '{}'::jsonb, 'no queda ninguna fila de la cadena en ninguna tabla');
select is(tests.filas_de_cadena(:sur), :'sur_antes'::jsonb, 'la otra cadena queda igual');
select is((select count(*) from storage.objects where name like '%' || :'dos' || '%'), 1::bigint, 'y sus archivos también');

set local role service_role;
select ok(:'solo'::uuid in (select * from public.borrado_cuentas(:norte, 500)), 'la cuenta de una sola cadena se borra');
select ok(:'dos'::uuid not in (select * from public.borrado_cuentas(:norte, 500)), 'la de dos cadenas no');
select ok(:'super'::uuid not in (select * from public.borrado_cuentas(:norte, 500)), 'el superadmin nunca');
reset role;
-- Lo que haría auth.admin.deleteUser.
select public.borrado_cuentas(:norte, 500) as cuenta into temp por_borrar;
select lives_ok($$ delete from auth.users where id in (select cuenta from por_borrar) $$, 'las cuentas se pueden borrar');

set local role service_role;
select is(public.borrado_avanzar(:norte, 500) ->> 'etapa', 'terminado', 'termina');
reset role;
select results_eq(
  format($$ select estado::text, nombre, slug, logo_path, color_acento, nombre_app, borrada_en is not null
              from public.gimnasio where id = %L $$, :norte),
  $$ values ('borrada', 'Cadena Norte', 'cadena-norte', null::text, null::text, null::text, true) $$,
  'queda la fila mínima');
select is((select count(*) from public.accion_plataforma where gimnasio_id = :norte
            and accion in ('iniciar_borrado_cadena', 'terminar_borrado_cadena') and actor_id = :'super'),
  2::bigint, 'inicio y fin quedan en el registro');
select tests.como('superadmin@ejemplo.test');
select throws_ok(format($$ select public.crear_sede(%L, 'Nueva', 'Calle Ficticia 1', 'America/Argentina/Buenos_Aires') $$, :norte),
  'BORRADO_INICIADO', 'no se le puede agregar nada');

select * from finish();
rollback;
