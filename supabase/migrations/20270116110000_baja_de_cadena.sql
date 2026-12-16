-- C-54 baja-cadena-cliente (CRÍTICO, propuesta y mockups aprobados por el usuario el 2026-12-16).
--   D1  `baja_en` y `borrada_en` en la cadena; el plazo es de 30 días.
--   D2  El borrado se inicia aparte, con el plazo vencido y el identificador escrito.
--   D3  Avance retomable en una tabla cerrada.
--   D4  La Edge Function `borrar-cadena` borra archivos y cuentas; las filas se borran acá por etapas.
--   D7  `fin_de_servicio(slug)` es la única otra consulta pública sin sesión.
--   D8  Aviso de fin de servicio a los socios: sale aunque tengan apagados los avisos del gimnasio.

-- -----------------------------------------------------------------------------
-- 1. Columnas, plazo y avance
-- -----------------------------------------------------------------------------
alter table public.gimnasio
  add column baja_en timestamptz,
  add column borrada_en timestamptz;
-- Las que ya estaban en baja empiezan su plazo hoy.
update public.gimnasio set baja_en = now() where estado = 'baja';

create function privado.dias_antes_de_borrar_cadena() returns integer
language sql immutable set search_path = '' as $$ select 30 $$;
revoke all on function privado.dias_antes_de_borrar_cadena() from public, anon, authenticated;

create table public.borrado_cadena (
  gimnasio_id uuid primary key references public.gimnasio (id),
  iniciado_en timestamptz not null default now(),
  iniciado_por uuid references public.perfil (id) on delete set null,
  etapa text not null default 'archivos' check (etapa in ('archivos', 'personas', 'cadena', 'cuentas', 'terminado')),
  -- Se fijan al iniciar: después de borrar las membresías ya no se podrían saber.
  personas uuid[] not null default '{}',
  cuentas uuid[] not null default '{}',
  personas_hechas integer not null default 0,
  archivos_total integer not null default 0,
  archivos_borrados integer not null default 0,
  cuentas_borradas integer not null default 0,
  terminado_en timestamptz,
  ultimo_error text check (ultimo_error is null or length(ultimo_error) <= 500)
);
create index borrado_cadena_iniciado_por_idx on public.borrado_cadena (iniciado_por) where iniciado_por is not null;
alter table public.borrado_cadena enable row level security;
alter table public.borrado_cadena force row level security;
revoke all on public.borrado_cadena from anon, authenticated, service_role;

alter table public.accion_plataforma drop constraint accion_plataforma_accion_check;
alter table public.accion_plataforma add constraint accion_plataforma_accion_check check (accion in (
  'crear_cadena', 'cambiar_estado_cadena', 'cambiar_plan', 'actualizar_marca',
  'crear_sede', 'cerrar_sede', 'reabrir_sede',
  'alta_jefe_admin', 'baja_jefe_admin',
  'crear_invitacion', 'revocar_invitacion', 'alta_masiva', 'reenviar_invitaciones',
  'modulo_maquinas',
  'cambiar_ia', 'dar_de_baja_cadena', 'reactivar_cadena',
  'exportar_cadena', 'iniciar_borrado_cadena', 'terminar_borrado_cadena',
  'crear_ejercicio_global', 'editar_ejercicio_global', 'borrar_ejercicio_global',
  'crear_alimento_global', 'editar_alimento_global', 'verificar_alimento_global', 'borrar_alimento_global',
  'consultar_consentimientos'));

-- Con el borrado iniciado no se le agrega nada a la cadena.
create function privado.rechazar_si_se_esta_borrando() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir(not exists (select 1 from public.borrado_cadena b where b.gimnasio_id = new.gimnasio_id),
                         'BORRADO_INICIADO');
  return new;
end;
$$;
revoke all on function privado.rechazar_si_se_esta_borrando() from public, anon, authenticated;
create trigger sede_no_borrandose before insert on public.sede
  for each row execute function privado.rechazar_si_se_esta_borrando();
create trigger invitacion_no_borrandose before insert on public.invitacion
  for each row execute function privado.rechazar_si_se_esta_borrando();
create trigger membresia_no_borrandose before insert on public.membresia
  for each row execute function privado.rechazar_si_se_esta_borrando();

-- -----------------------------------------------------------------------------
-- 2. Aviso de fin de servicio (D8)
-- -----------------------------------------------------------------------------
-- `semana` guarda, para este tipo, el día en que termina el servicio.
alter table public.notificacion drop constraint notificacion_referencia;
alter table public.notificacion add constraint notificacion_referencia check (
  (tipo::text = 'aviso' and aviso_id is not null and comentario_id is null and semana is null and analisis_id is null and acceso_profesional_id is null)
  or (tipo::text = 'comentario' and comentario_id is not null and aviso_id is null and semana is null and analisis_id is null and acceso_profesional_id is null)
  or (tipo::text = 'resumen' and semana is not null and aviso_id is null and comentario_id is null and analisis_id is null and acceso_profesional_id is null)
  or (tipo::text = 'analisis_ia' and analisis_id is not null and aviso_id is null and comentario_id is null and semana is null and acceso_profesional_id is null)
  or (tipo::text = 'meta_profesional' and acceso_profesional_id is not null and motivo is not null
      and aviso_id is null and comentario_id is null and semana is null and analisis_id is null)
  or (tipo::text = 'fin_de_servicio' and semana is not null and aviso_id is null and comentario_id is null
      and analisis_id is null and acceso_profesional_id is null));

create or replace function privado.estado_push_inicial(p_usuario uuid, p_gimnasio uuid, p_tipo public.tipo_notificacion)
returns public.estado_push
language sql stable security definer set search_path = '' as $$
  select case
    when (p_tipo::text in ('analisis_ia', 'meta_profesional', 'fin_de_servicio')
          or coalesce((select case p_tipo::text when 'aviso' then pr.avisos when 'comentario' then pr.comentarios else pr.resumen end
                         from public.preferencia_notificacion pr where pr.usuario_id = p_usuario and pr.gimnasio_id = p_gimnasio), true))
         and exists (select 1 from public.dispositivo_push d where d.usuario_id = p_usuario and d.gimnasio_id = p_gimnasio)
    then 'pendiente'::public.estado_push else 'omitida'::public.estado_push end;
$$;

-- Misma forma de antes: para `fin_de_servicio`, `titulo` trae el nombre de la cadena y `semana` la fecha.
create or replace function public.mis_notificaciones(
  p_gimnasio uuid, p_antes_creado timestamptz default null, p_antes_id uuid default null, p_limite integer default 20
)
returns table (
  id uuid, tipo text, titulo text, cuerpo text, texto text, autor_nombre text, autor_apellido text,
  semana date, entrenamiento_id uuid, creada_en timestamptz, leida_en timestamptz,
  analisis_id uuid, analisis_ok boolean
)
language sql stable security definer set search_path = '' as $$
  select n.id, n.tipo::text,
         case when n.tipo::text = 'fin_de_servicio' then g.nombre else a.titulo end,
         coalesce(a.cuerpo, n.motivo), c.texto,
         coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre', case when n.acceso_profesional_id is not null then privado.email_de(ap.profesional_id) end),
         coalesce(pc.apellido, u.raw_user_meta_data ->> 'apellido'),
         n.semana, c.entrenamiento_id, n.creada_en, n.leida_en,
         n.analisis_id, case when n.analisis_id is null then null else ai.estado = 'ok' end
    from public.notificacion n
    join public.gimnasio g on g.id = n.gimnasio_id
    left join public.aviso a on a.id = n.aviso_id
    left join public.comentario c on c.id = n.comentario_id
    left join public.analisis_ia ai on ai.id = n.analisis_id
    left join public.acceso_profesional ap on ap.id = n.acceso_profesional_id
    left join auth.users u on u.id = c.autor_id
    left join public.perfil_cadena pc on pc.usuario_id = c.autor_id and pc.gimnasio_id = n.gimnasio_id
   where n.usuario_id = (select auth.uid())
     and n.gimnasio_id = p_gimnasio
     and n.creada_en >= now() - interval '60 days'
     and privado.es_miembro(p_gimnasio)
     and (p_antes_creado is null or (n.creada_en, n.id) < (p_antes_creado, p_antes_id))
   order by n.creada_en desc, n.id desc
   limit least(greatest(coalesce(p_limite, 20), 1), 50);
$$;

-- Para la push: `aviso_titulo` es el nombre de la cadena y `aviso_cuerpo` la fecha (AAAA-MM-DD).
create or replace function public.push_pendientes(p_limite integer default 500)
returns table (
  notificacion_id uuid, expo_token text, tipo text, aviso_titulo text, aviso_cuerpo text,
  autor_nombre text, referencia_id uuid, analisis_ok boolean
)
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.notificacion n set push_estado = 'fallida'
   where n.push_estado = 'pendiente' and n.push_intentos >= 3
     and n.push_reclamada_en is not null and n.push_reclamada_en < now() - interval '5 minutes';
  update public.notificacion n set push_estado = 'omitida'
   where n.push_estado = 'pendiente'
     and not exists (select 1 from public.dispositivo_push d where d.usuario_id = n.usuario_id and d.gimnasio_id = n.gimnasio_id);

  return query
    with elegidas as (
      select n.id from public.notificacion n
       where n.push_estado = 'pendiente'
         and (n.push_reclamada_en is null or n.push_reclamada_en < now() - interval '5 minutes')
       order by n.creada_en
       limit least(greatest(coalesce(p_limite, 500), 1), 1000)
       for update skip locked),
    reclamadas as (
      update public.notificacion n set push_reclamada_en = now(), push_intentos = n.push_intentos + 1
        from elegidas e where n.id = e.id
      returning n.id, n.usuario_id, n.gimnasio_id, n.tipo, n.aviso_id, n.comentario_id, n.analisis_id, n.acceso_profesional_id, n.semana)
    select r.id, d.expo_token, r.tipo::text,
           case when r.tipo::text = 'fin_de_servicio' then g.nombre else a.titulo end,
           case when r.tipo::text = 'fin_de_servicio' then r.semana::text else a.cuerpo end,
           coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'),
           -- Siempre hay referencia: para el fin de servicio, la cadena.
           coalesce(r.aviso_id, r.comentario_id, r.analisis_id, r.acceso_profesional_id,
                    case when r.tipo::text = 'fin_de_servicio' then r.gimnasio_id end),
           case when r.analisis_id is null then null else ai.estado = 'ok' end
      from reclamadas r
      join public.dispositivo_push d on d.usuario_id = r.usuario_id and d.gimnasio_id = r.gimnasio_id
      join public.gimnasio g on g.id = r.gimnasio_id
      left join public.aviso a on a.id = r.aviso_id
      left join public.comentario c on c.id = r.comentario_id
      left join public.analisis_ia ai on ai.id = r.analisis_id
      left join auth.users u on u.id = c.autor_id
      left join public.perfil_cadena pc on pc.usuario_id = c.autor_id and pc.gimnasio_id = r.gimnasio_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Baja y reactivación
-- -----------------------------------------------------------------------------
create or replace function public.admin_plataforma_dar_de_baja_cadena(p_gimnasio uuid, p_slug text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_slug text;
  v_anterior public.estado_gimnasio;
  v_fin date;
  v_avisos integer;
begin
  perform privado.exigir_superadmin();
  select g.slug, g.estado into v_slug, v_anterior from public.gimnasio g where g.id = p_gimnasio for update;
  perform privado.exigir(found, 'CADENA_INEXISTENTE');
  perform privado.exigir(v_anterior in ('activo', 'suspendido'), 'ESTADO_INVALIDO');
  perform privado.exigir(p_slug is not null and p_slug = v_slug, 'CONFIRMACION_INVALIDA');
  update public.gimnasio set estado = 'baja', baja_en = now() where id = p_gimnasio;

  v_fin := privado.dia_cadena(p_gimnasio, now() + make_interval(days => privado.dias_antes_de_borrar_cadena()));
  insert into public.notificacion (usuario_id, gimnasio_id, tipo, semana, push_estado)
  select s.usuario_id, p_gimnasio, 'fin_de_servicio', v_fin,
         privado.estado_push_inicial(s.usuario_id, p_gimnasio, 'fin_de_servicio')
    from (select distinct m.usuario_id from public.membresia m
           where m.gimnasio_id = p_gimnasio and m.rol = 'socio' and m.estado = 'activa') s;
  get diagnostics v_avisos = row_count;

  perform privado.registrar_accion('dar_de_baja_cadena', p_gimnasio,
    jsonb_build_object('de', v_anterior, 'a', 'baja', 'avisos', v_avisos));
end;
$$;

create or replace function public.admin_plataforma_reactivar_cadena(p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_anterior public.estado_gimnasio;
begin
  perform privado.exigir_superadmin();
  select g.estado into v_anterior from public.gimnasio g where g.id = p_gimnasio for update;
  perform privado.exigir(found, 'CADENA_INEXISTENTE');
  perform privado.exigir(not exists (select 1 from public.borrado_cadena b where b.gimnasio_id = p_gimnasio), 'BORRADO_INICIADO');
  perform privado.exigir(v_anterior = 'baja', 'ESTADO_INVALIDO');
  update public.gimnasio set estado = 'activo', baja_en = null where id = p_gimnasio;
  delete from public.notificacion where gimnasio_id = p_gimnasio and tipo::text = 'fin_de_servicio';
  perform privado.registrar_accion('reactivar_cadena', p_gimnasio, jsonb_build_object('de', 'baja', 'a', 'activo'));
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. Lo que ve la app sin sesión (D7)
-- -----------------------------------------------------------------------------
-- Una cadena desconocida se trata como borrada: la app no deja entrar.
create or replace function public.estado_servicio(p_slug text) returns public.estado_gimnasio
language sql stable security definer set search_path = '' as $$
  select coalesce((select g.estado from public.gimnasio g where g.slug = p_slug), 'borrada'::public.estado_gimnasio);
$$;

create function public.fin_de_servicio(p_slug text) returns date
language sql stable security definer set search_path = '' as $$
  select privado.dia_cadena(g.id, g.baja_en + make_interval(days => privado.dias_antes_de_borrar_cadena()))
    from public.gimnasio g where g.slug = p_slug and g.estado = 'baja';
$$;
revoke all on function public.fin_de_servicio(text) from public;
grant execute on function public.fin_de_servicio(text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5. Borrar lo de una persona en una cadena
-- -----------------------------------------------------------------------------
-- Lo que antes estaba dentro de `borrar_datos_titular`; acá no se controla el rol, porque en la baja
-- de una cadena también se borra al personal.
create function privado.borrar_persona_en_cadena(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform set_config('app.borrando_titular', 'on', true);

  delete from public.foto_comida where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from privado.consumo_ia where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.registro_comida where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.registro_agua where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.meta_nutricional where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.comida_guardada where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.favorito_nutricion where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.receta where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.alimento where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  delete from public.perfil_social where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  delete from public.participacion_desafio where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.logro_usuario where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.record_personal where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.entrenamiento where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.asignacion_rutina where socio_id = p_usuario and gimnasio_id = p_gimnasio;
  update public.rutina set origen_rutina_id = null
   where origen_rutina_id in (select id from public.rutina where usuario_id = p_usuario and gimnasio_id = p_gimnasio)
     and usuario_id is distinct from p_usuario;
  delete from public.rutina where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.carpeta_rutina where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.ejercicio where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  delete from public.foto_progreso where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.medida_corporal where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.zona_medida where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  delete from public.enlace_compartido where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.acceso_profesional where (socio_id = p_usuario or profesional_id = p_usuario) and gimnasio_id = p_gimnasio;
  delete from public.invitacion_profesional where socio_id = p_usuario and gimnasio_id = p_gimnasio;
  update public.meta_nutricional set editada_por = null where editada_por = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.pedido_autorizacion_tutor where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.autorizacion_tutor where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.notificacion where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.dispositivo_push where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.preferencia_notificacion where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.consentimiento where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.perfil_cadena where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.membresia where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  perform set_config('app.borrando_titular', 'off', true);
end;
$$;
revoke all on function privado.borrar_persona_en_cadena(uuid, uuid) from public, anon, authenticated;

create or replace function public.borrar_datos_titular(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir(not (public.resumen_borrado_titular(p_usuario, p_gimnasio) ->> 'personal')::boolean,
                         'ROL_DE_PERSONAL');
  perform privado.borrar_persona_en_cadena(p_usuario, p_gimnasio);
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. Qué hay para borrar
-- -----------------------------------------------------------------------------
-- Lo que queda en Storage de una cadena. Las carpetas de fotos son por persona, así que se llega
-- por las filas; por eso los archivos se borran antes que las filas.
create function privado.archivos_de_cadena(p_gimnasio uuid) returns table (bucket text, ruta text)
language sql stable security definer set search_path = '' as $$
  select o.bucket_id, o.name from storage.objects o
   where (o.bucket_id in ('ejercicios-media', 'marcas', 'maquinas') and o.name like p_gimnasio::text || '/%')
      or (o.bucket_id = 'exportaciones'
          and (o.name like 'cadenas/' || p_gimnasio::text || '/%' or o.name like '%/' || p_gimnasio::text || '/%'))
      or (o.bucket_id = 'fotos-entreno'
          and (split_part(o.name, '/', 2) in (select e.id::text from public.entrenamiento e where e.gimnasio_id = p_gimnasio)
               or o.name in (select e.foto_path from public.entrenamiento e where e.gimnasio_id = p_gimnasio and e.foto_path is not null)))
      or (o.bucket_id = 'fotos-comida'
          and o.name in (select f.storage_path from public.foto_comida f where f.gimnasio_id = p_gimnasio))
      or (o.bucket_id = 'fotos-progreso'
          and o.name in (select f.storage_path from public.foto_progreso f where f.gimnasio_id = p_gimnasio));
$$;

create function privado.personas_de_cadena(p_gimnasio uuid) returns table (usuario_id uuid)
language sql stable security definer set search_path = '' as $$
  select m.usuario_id from public.membresia m where m.gimnasio_id = p_gimnasio
  union
  select pc.usuario_id from public.perfil_cadena pc where pc.gimnasio_id = p_gimnasio
  union
  select a.profesional_id from public.acceso_profesional a where a.gimnasio_id = p_gimnasio;
$$;

-- ¿La cuenta se puede borrar al borrar esta cadena? Nunca el superadmin ni quien esté en otra.
create function privado.es_cuenta_borrable(p_usuario uuid, p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.perfil p where p.id = p_usuario and p.es_superadmin)
     and not exists (select 1 from public.membresia m where m.usuario_id = p_usuario and m.gimnasio_id <> p_gimnasio)
     and not exists (select 1 from public.perfil_cadena pc where pc.usuario_id = p_usuario and pc.gimnasio_id <> p_gimnasio);
$$;
revoke all on function privado.archivos_de_cadena(uuid), privado.personas_de_cadena(uuid),
  privado.es_cuenta_borrable(uuid, uuid) from public, anon, authenticated;

create function privado.exigir_cadena_en_baja(p_gimnasio uuid) returns public.gimnasio
language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.gimnasio;
begin
  perform privado.exigir_superadmin();
  select * into v from public.gimnasio g where g.id = p_gimnasio for update;
  perform privado.exigir(found, 'CADENA_INEXISTENTE');
  perform privado.exigir(v.estado = 'baja', 'ESTADO_INVALIDO');
  return v;
end;
$$;
revoke all on function privado.exigir_cadena_en_baja(uuid) from public, anon, authenticated;

create function public.admin_plataforma_resumen_borrado(p_gimnasio uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir_cadena_en_baja(p_gimnasio);
  return (
    with personas as (select p.usuario_id, privado.es_cuenta_borrable(p.usuario_id, p_gimnasio) as borrable
                        from privado.personas_de_cadena(p_gimnasio) p)
    select jsonb_build_object(
      'socios', (select count(distinct m.usuario_id) from public.membresia m where m.gimnasio_id = p_gimnasio and m.rol = 'socio'),
      'personal', (select count(distinct m.usuario_id) from public.membresia m where m.gimnasio_id = p_gimnasio and m.rol <> 'socio'),
      'cuentas', (select count(*) from personas where borrable),
      'conOtraCadena', (select count(*) from personas where not borrable),
      'archivos', (select count(*) from privado.archivos_de_cadena(p_gimnasio))));
end;
$$;

create function public.admin_plataforma_iniciar_borrado(p_gimnasio uuid, p_slug text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.gimnasio;
begin
  v := privado.exigir_cadena_en_baja(p_gimnasio);
  perform privado.exigir(not exists (select 1 from public.borrado_cadena b where b.gimnasio_id = p_gimnasio), 'BORRADO_INICIADO');
  perform privado.exigir(
    v.baja_en is not null and v.baja_en + make_interval(days => privado.dias_antes_de_borrar_cadena()) <= now(),
    'PLAZO_NO_VENCIDO');
  perform privado.exigir(p_slug is not null and p_slug = v.slug, 'CONFIRMACION_INVALIDA');
  insert into public.borrado_cadena (gimnasio_id, iniciado_por, personas, cuentas, archivos_total)
  select p_gimnasio, (select auth.uid()),
         coalesce(array_agg(p.usuario_id order by p.usuario_id), '{}'),
         coalesce(array_agg(p.usuario_id order by p.usuario_id) filter (where privado.es_cuenta_borrable(p.usuario_id, p_gimnasio)), '{}'),
         (select count(*) from privado.archivos_de_cadena(p_gimnasio))
    from privado.personas_de_cadena(p_gimnasio) p;
  perform privado.registrar_accion('iniciar_borrado_cadena', p_gimnasio, '{}'::jsonb);
end;
$$;

create function privado.avance_borrado(p_gimnasio uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'etapa', b.etapa, 'iniciadoEn', b.iniciado_en, 'terminadoEn', b.terminado_en,
    'archivosTotal', b.archivos_total, 'archivosBorrados', b.archivos_borrados,
    'personasTotal', cardinality(b.personas), 'personasHechas', b.personas_hechas,
    'cuentasTotal', cardinality(b.cuentas), 'cuentasBorradas', b.cuentas_borradas,
    'ultimoError', b.ultimo_error)
    from public.borrado_cadena b where b.gimnasio_id = p_gimnasio;
$$;
revoke all on function privado.avance_borrado(uuid) from public, anon, authenticated;

create function public.admin_plataforma_avance_borrado(p_gimnasio uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  return privado.avance_borrado(p_gimnasio);
end;
$$;

revoke all on function public.admin_plataforma_resumen_borrado(uuid), public.admin_plataforma_iniciar_borrado(uuid, text),
  public.admin_plataforma_avance_borrado(uuid) from public, anon;
grant execute on function public.admin_plataforma_resumen_borrado(uuid), public.admin_plataforma_iniciar_borrado(uuid, text),
  public.admin_plataforma_avance_borrado(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 7. Etapas (solo el servidor)
-- -----------------------------------------------------------------------------
create function public.borrado_archivos(p_gimnasio uuid, p_limite integer default 500)
returns table (bucket text, ruta text)
language sql stable security definer set search_path = '' as $$
  select a.bucket, a.ruta from privado.archivos_de_cadena(p_gimnasio) a
   where exists (select 1 from public.borrado_cadena b where b.gimnasio_id = p_gimnasio and b.etapa = 'archivos')
   order by 1, 2
   limit least(greatest(coalesce(p_limite, 500), 1), 1000);
$$;

-- Cuentas que todavía existen y siguen siendo borrables: se vuelve a mirar porque alguien pudo
-- sumarse a otra cadena mientras corría el borrado.
create function public.borrado_cuentas(p_gimnasio uuid, p_limite integer default 100) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select u.id
    from public.borrado_cadena b
    join auth.users u on u.id = any (b.cuentas)
   where b.gimnasio_id = p_gimnasio and b.etapa = 'cuentas' and privado.es_cuenta_borrable(u.id, p_gimnasio)
   order by u.id
   limit least(greatest(coalesce(p_limite, 100), 1), 1000);
$$;

-- Lo que es de la cadena y no de una persona (lo de las personas ya se borró).
create function privado.borrar_contenido_cadena(p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_tabla text;
begin
  perform set_config('app.borrando_titular', 'on', true);
  delete from public.maquina_ejercicio me
   using public.maquina m where m.id = me.maquina_id and m.gimnasio_id = p_gimnasio;
  -- El orden respeta las claves foráneas. Si se suma una tabla con `gimnasio_id`, va acá
  -- (lo controla 700_baja_de_cadena.test.sql).
  foreach v_tabla in array array[
    'public.intento_codigo_tutor', 'public.pedido_autorizacion_tutor', 'public.autorizacion_tutor',
    'public.notificacion', 'public.aviso', 'public.dispositivo_push', 'public.preferencia_notificacion',
    'public.enlace_compartido', 'public.acceso_profesional', 'public.invitacion_profesional',
    'public.publicacion_social', 'public.seguimiento_social', 'public.bloqueo_social', 'public.perfil_social',
    'public.analisis_ia', 'public.foto_comida', 'privado.consumo_ia', 'privado.gasto_ia', 'privado.pedido_informe',
    'public.participacion_desafio', 'public.desafio', 'public.logro_usuario', 'public.record_personal',
    'public.entrenamiento', 'public.asignacion_rutina', 'public.rutina', 'public.carpeta_rutina', 'public.maquina',
    'public.registro_comida', 'public.registro_agua', 'public.meta_nutricional', 'public.comida_guardada',
    'public.favorito_nutricion', 'public.receta', 'public.alimento', 'public.ejercicio',
    'public.foto_progreso', 'public.medida_corporal', 'public.zona_medida',
    'public.consentimiento', 'public.perfil_cadena', 'public.invitacion', 'public.lote_alta',
    'public.membresia', 'public.sede'
  ] loop
    execute format('delete from %s where gimnasio_id = $1', v_tabla) using p_gimnasio;
  end loop;
  perform set_config('app.borrando_titular', 'off', true);
end;
$$;
revoke all on function privado.borrar_contenido_cadena(uuid) from public, anon, authenticated;

-- Un paso del borrado. Es idempotente: llamarlo de nuevo no rompe nada ni borra de más.
create function public.borrado_avanzar(p_gimnasio uuid, p_limite integer default 25) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.borrado_cadena;
  v_quedan integer;
  v_hasta integer;
  v_usuario uuid;
begin
  select * into v from public.borrado_cadena b where b.gimnasio_id = p_gimnasio for update;
  perform privado.exigir(found, 'BORRADO_NO_INICIADO');
  update public.borrado_cadena set ultimo_error = null where gimnasio_id = p_gimnasio;

  if v.etapa = 'archivos' then
    select count(*) into v_quedan from privado.archivos_de_cadena(p_gimnasio);
    update public.borrado_cadena
       set archivos_borrados = greatest(archivos_total - v_quedan, 0),
           etapa = case when v_quedan = 0 then 'personas' else 'archivos' end
     where gimnasio_id = p_gimnasio;
    if v_quedan = 0 then
      -- Rutinas de toda la cadena primero: las de unas personas usan ejercicios de otras.
      perform set_config('app.borrando_titular', 'on', true);
      delete from public.asignacion_rutina where gimnasio_id = p_gimnasio;
      update public.rutina set origen_rutina_id = null where gimnasio_id = p_gimnasio;
      delete from public.rutina where gimnasio_id = p_gimnasio;
      delete from public.entrenamiento where gimnasio_id = p_gimnasio;
      delete from public.desafio where gimnasio_id = p_gimnasio;
      perform set_config('app.borrando_titular', 'off', true);
    end if;

  elsif v.etapa = 'personas' then
    v_hasta := least(v.personas_hechas + least(greatest(coalesce(p_limite, 25), 1), 1000), cardinality(v.personas));
    foreach v_usuario in array v.personas[v.personas_hechas + 1 : v_hasta] loop
      perform privado.borrar_persona_en_cadena(v_usuario, p_gimnasio);
    end loop;
    update public.borrado_cadena
       set personas_hechas = v_hasta, etapa = case when v_hasta >= cardinality(personas) then 'cadena' else 'personas' end
     where gimnasio_id = p_gimnasio;

  elsif v.etapa = 'cadena' then
    perform privado.borrar_contenido_cadena(p_gimnasio);
    update public.gimnasio
       set estado = 'borrada', borrada_en = now(), nombre_app = null, logo_path = null, color_acento = null,
           plan_id = null, ia_habilitada = false, modulo_qr_maquinas = false, suspendida_en = null
     where id = p_gimnasio;
    update public.borrado_cadena set etapa = 'cuentas' where gimnasio_id = p_gimnasio;

  elsif v.etapa = 'cuentas' then
    select count(*) into v_quedan
      from auth.users u where u.id = any (v.cuentas) and privado.es_cuenta_borrable(u.id, p_gimnasio);
    update public.borrado_cadena set cuentas_borradas = cardinality(cuentas) - v_quedan where gimnasio_id = p_gimnasio;
    if v_quedan = 0 then
      update public.borrado_cadena set etapa = 'terminado', terminado_en = now() where gimnasio_id = p_gimnasio;
      insert into public.accion_plataforma (actor_id, accion, gimnasio_id, detalle)
      values (v.iniciado_por, 'terminar_borrado_cadena', p_gimnasio,
              jsonb_build_object('personas', cardinality(v.personas), 'cuentas', cardinality(v.cuentas),
                                 'archivos', v.archivos_total));
    end if;
  end if;

  return privado.avance_borrado(p_gimnasio);
end;
$$;

create function public.borrado_anotar_error(p_gimnasio uuid, p_error text) returns void
language sql volatile security definer set search_path = '' as $$
  update public.borrado_cadena set ultimo_error = left(p_error, 500) where gimnasio_id = p_gimnasio;
$$;

revoke all on function public.borrado_archivos(uuid, integer), public.borrado_cuentas(uuid, integer),
  public.borrado_avanzar(uuid, integer), public.borrado_anotar_error(uuid, text) from public, anon, authenticated;
grant execute on function public.borrado_archivos(uuid, integer), public.borrado_cuentas(uuid, integer),
  public.borrado_avanzar(uuid, integer), public.borrado_anotar_error(uuid, text) to service_role;
