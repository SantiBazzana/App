-- =============================================================================
-- C-08 · Superadmin mínimo: cadenas, marca, sedes, Jefes, invitaciones y alta masiva
-- Spec: openspec/changes/c-08-superadmin-minimo-gimnasios-invitaciones · Governance ALTO
--   D2  Cada RPC de plataforma exige privado.es_superadmin() (SIN_PERMISO) antes que nada.
--   D4  Registro de acciones de solo agregado, escrito en la misma transacción que la acción.
--   D6  Marca y bucket `marcas` (público, sin SVG).
--   D9  Alta masiva: lote, invitaciones individuales, envíos, avance y reenvío.
-- Reglas duras: 1 (RLS en todo), 3 (solo migraciones), 2 (service role solo servidor).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Registro de acciones de la plataforma (D4)
-- -----------------------------------------------------------------------------
create table public.accion_plataforma (
  id bigint generated always as identity primary key,
  actor_id uuid not null references public.perfil (id),
  accion text not null check (accion in (
    'crear_cadena', 'cambiar_estado_cadena', 'cambiar_plan', 'actualizar_marca',
    'crear_sede', 'cerrar_sede', 'reabrir_sede',
    'alta_jefe_admin', 'baja_jefe_admin',
    'crear_invitacion', 'revocar_invitacion', 'alta_masiva', 'reenviar_invitaciones')),
  gimnasio_id uuid references public.gimnasio (id),
  -- Solo identificadores y cantidades: nunca emails, nombres ni el contenido de un CSV (RN-AU-08).
  detalle jsonb not null default '{}'::jsonb,
  creado_en timestamptz not null default now()
);
create index accion_plataforma_gimnasio_idx on public.accion_plataforma (gimnasio_id, creado_en desc);
create index accion_plataforma_creado_idx on public.accion_plataforma (creado_en desc);
create index accion_plataforma_actor_idx on public.accion_plataforma (actor_id);

revoke all on public.accion_plataforma from anon, authenticated;
grant select on public.accion_plataforma to authenticated;
alter table public.accion_plataforma enable row level security;
alter table public.accion_plataforma force row level security;
create policy accion_plataforma_select on public.accion_plataforma for select to authenticated
  using ((select privado.es_superadmin()));

-- Escribe una entrada. Sin chequeo propio: la llama una RPC que ya exigió superadmin.
create function privado.registrar_accion(p_accion text, p_gimnasio uuid, p_detalle jsonb default '{}'::jsonb)
returns void
language sql volatile security definer set search_path = '' as $$
  insert into public.accion_plataforma (actor_id, accion, gimnasio_id, detalle)
  values ((select auth.uid()), p_accion, p_gimnasio, coalesce(p_detalle, '{}'::jsonb));
$$;
revoke all on function privado.registrar_accion(text, uuid, jsonb) from public, anon, authenticated;

-- Registra solo si quien llama es superadmin (RPC compartidas con jefes y admins).
create function privado.registrar_si_superadmin(p_accion text, p_gimnasio uuid, p_detalle jsonb default '{}'::jsonb)
returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if privado.es_superadmin() then
    perform privado.registrar_accion(p_accion, p_gimnasio, p_detalle);
  end if;
end;
$$;
revoke all on function privado.registrar_si_superadmin(text, uuid, jsonb) from public, anon, authenticated;

-- Sesión + superadmin, en ese orden (D2).
create function privado.exigir_superadmin() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
begin
  perform privado.exigir(privado.es_superadmin(), 'SIN_PERMISO');
  return v_uid;
end;
$$;
revoke all on function privado.exigir_superadmin() from public, anon;
grant execute on function privado.exigir_superadmin() to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Lotes del alta masiva e invitaciones individuales con nombre y envío (D9)
-- -----------------------------------------------------------------------------
create table public.lote_alta (
  id uuid primary key default gen_random_uuid(),
  gimnasio_id uuid not null references public.gimnasio (id),
  nombre_archivo text not null check (length(trim(nombre_archivo)) between 1 and 200),
  invitadas integer not null default 0 check (invitadas >= 0),
  salteadas integer not null default 0 check (salteadas >= 0),
  filas_con_error integer not null default 0 check (filas_con_error >= 0),
  creado_por uuid references public.perfil (id),
  creado_en timestamptz not null default now()
);
create index lote_alta_gimnasio_idx on public.lote_alta (gimnasio_id, creado_en desc);
create index lote_alta_creado_por_idx on public.lote_alta (creado_por);

revoke all on public.lote_alta from anon, authenticated;
grant select on public.lote_alta to authenticated;
alter table public.lote_alta enable row level security;
alter table public.lote_alta force row level security;
-- En F1 solo el superadmin; el panel del gimnasio (C-36) sumará al Jefe de la cadena.
create policy lote_alta_select on public.lote_alta for select to authenticated
  using ((select privado.es_superadmin()));

alter table public.invitacion
  add column lote_id uuid references public.lote_alta (id),
  add column nombre_invitado text check (nombre_invitado is null or length(trim(nombre_invitado)) between 1 and 120),
  add column enviada_en timestamptz,
  add column envios integer not null default 0 check (envios >= 0),
  add column error_envio text check (error_envio is null or length(error_envio) <= 300),
  add constraint invitacion_nombre_solo_individual check (nombre_invitado is null or email is not null);
create index invitacion_lote_idx on public.invitacion (lote_id) where lote_id is not null;

-- -----------------------------------------------------------------------------
-- 3. Bucket de marcas (D6): logos públicos, PNG/JPEG/WebP hasta 1 MB, sin SVG.
--    Ruta `<gimnasio_id>/<archivo>`. Sube, cambia y borra solo el superadmin.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marcas', 'marcas', true, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create function privado.ruta_de_cadena(p_nombre text) returns boolean
language sql stable security definer set search_path = '' as $$
  select array_length(string_to_array(p_nombre, '/'), 1) = 2
     and split_part(p_nombre, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     and exists (select 1 from public.gimnasio g where g.id::text = split_part(p_nombre, '/', 1));
$$;
revoke all on function privado.ruta_de_cadena(text) from public, anon;
grant execute on function privado.ruta_de_cadena(text) to authenticated;

create policy marcas_select on storage.objects for select to authenticated
  using (bucket_id = 'marcas' and (select privado.es_superadmin()));
create policy marcas_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'marcas' and (select privado.es_superadmin()) and privado.ruta_de_cadena(name));
create policy marcas_update on storage.objects for update to authenticated
  using (bucket_id = 'marcas' and (select privado.es_superadmin()))
  with check (bucket_id = 'marcas' and (select privado.es_superadmin()) and privado.ruta_de_cadena(name));
create policy marcas_delete on storage.objects for delete to authenticated
  using (bucket_id = 'marcas' and (select privado.es_superadmin()));

-- -----------------------------------------------------------------------------
-- 4. Cadenas (D6). Reemplazan las de C-02 con validaciones y registro.
-- -----------------------------------------------------------------------------
create or replace function public.admin_plataforma_crear_cadena(p_nombre text, p_slug text, p_plan uuid)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_slug text := lower(trim(coalesce(p_slug, '')));
begin
  perform privado.exigir_superadmin();
  perform privado.exigir(length(trim(coalesce(p_nombre, ''))) between 1 and 120, 'NOMBRE_INVALIDO');
  perform privado.exigir(v_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(v_slug) <= 60
                         and v_slug = trim(coalesce(p_slug, '')), 'SLUG_INVALIDO');
  perform privado.exigir(not exists (select 1 from public.gimnasio g where g.slug = v_slug), 'SLUG_EN_USO');
  -- Sin plan se sigue pudiendo (contrato de C-02); el panel y el CLI siempre mandan uno.
  perform privado.exigir(
    p_plan is null or exists (select 1 from public.plan p where p.id = p_plan and p.activo), 'PLAN_INEXISTENTE');

  insert into public.gimnasio (nombre, slug, plan_id) values (trim(p_nombre), v_slug, p_plan)
  returning id into v_id;
  perform privado.registrar_accion('crear_cadena', v_id, jsonb_build_object('slug', v_slug, 'planId', p_plan));
  return v_id;
end;
$$;

create or replace function public.admin_plataforma_cambiar_estado_cadena(p_gimnasio uuid, p_estado public.estado_gimnasio)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_anterior public.estado_gimnasio;
begin
  perform privado.exigir_superadmin();
  select g.estado into v_anterior from public.gimnasio g where g.id = p_gimnasio for update;
  perform privado.exigir(found, 'CADENA_INEXISTENTE');
  update public.gimnasio set estado = p_estado where id = p_gimnasio;
  perform privado.registrar_accion('cambiar_estado_cadena', p_gimnasio,
    jsonb_build_object('de', v_anterior, 'a', p_estado));
end;
$$;

create function public.admin_plataforma_cambiar_plan(p_gimnasio uuid, p_plan uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  perform privado.exigir(exists (select 1 from public.plan p where p.id = p_plan and p.activo), 'PLAN_INEXISTENTE');
  update public.gimnasio set plan_id = p_plan where id = p_gimnasio;
  perform privado.exigir(found, 'CADENA_INEXISTENTE');
  perform privado.registrar_accion('cambiar_plan', p_gimnasio, jsonb_build_object('planId', p_plan));
end;
$$;

create function public.admin_plataforma_actualizar_marca(
  p_gimnasio uuid, p_nombre text, p_nombre_app text, p_color_acento text, p_logo_path text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_actual public.gimnasio;
  v_color text := nullif(lower(trim(coalesce(p_color_acento, ''))), '');
  v_app text := nullif(trim(coalesce(p_nombre_app, '')), '');
  v_logo text := nullif(trim(coalesce(p_logo_path, '')), '');
  v_campos text[] := '{}';
begin
  perform privado.exigir_superadmin();
  select * into v_actual from public.gimnasio g where g.id = p_gimnasio for update;
  perform privado.exigir(found, 'CADENA_INEXISTENTE');
  perform privado.exigir(length(trim(coalesce(p_nombre, ''))) between 1 and 120, 'NOMBRE_INVALIDO');
  perform privado.exigir(v_app is null or length(v_app) <= 30, 'NOMBRE_APP_INVALIDO');
  perform privado.exigir(v_color is null or v_color ~ '^#[0-9a-f]{6}$', 'COLOR_INVALIDO');
  perform privado.exigir(
    v_logo is null or (v_logo like p_gimnasio::text || '/%' and privado.ruta_de_cadena(v_logo)), 'LOGO_INVALIDO');

  if v_actual.nombre is distinct from trim(p_nombre) then v_campos := array_append(v_campos, 'nombre'); end if;
  if v_actual.nombre_app is distinct from v_app then v_campos := array_append(v_campos, 'nombreApp'); end if;
  if v_actual.color_acento is distinct from v_color then v_campos := array_append(v_campos, 'colorAcento'); end if;
  if v_actual.logo_path is distinct from v_logo then v_campos := array_append(v_campos, 'logo'); end if;

  update public.gimnasio
     set nombre = trim(p_nombre), nombre_app = v_app, color_acento = v_color, logo_path = v_logo
   where id = p_gimnasio;
  perform privado.registrar_accion('actualizar_marca', p_gimnasio, jsonb_build_object('campos', to_jsonb(v_campos)));
end;
$$;

-- Lista para la pantalla de cadenas.
create function public.admin_plataforma_cadenas()
returns table (id uuid, nombre text, slug text, estado public.estado_gimnasio, plan_id uuid, plan_nombre text,
               sedes integer, socios integer, jefes text[], creado_en timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  return query
    select g.id, g.nombre, g.slug, g.estado, g.plan_id, p.nombre,
           (select count(*)::int from public.sede s where s.gimnasio_id = g.id),
           (select count(*)::int from public.membresia m
             where m.gimnasio_id = g.id and m.rol = 'socio' and m.estado = 'activa'),
           coalesce((select array_agg(j.nombre order by j.nombre)
                       from (select coalesce(nullif(trim(concat_ws(' ',
                                      coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'),
                                      coalesce(pc.apellido, u.raw_user_meta_data ->> 'apellido'))), ''), u.email::text) as nombre
                               from public.membresia m
                               join auth.users u on u.id = m.usuario_id
                               left join public.perfil_cadena pc on pc.usuario_id = m.usuario_id and pc.gimnasio_id = m.gimnasio_id
                              where m.gimnasio_id = g.id and m.rol = 'jefe_admin' and m.estado = 'activa') j), '{}'),
           g.creado_en
      from public.gimnasio g
      left join public.plan p on p.id = g.plan_id
     order by g.nombre;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Sedes (D7): registro en crear y cerrar; reabrir es nueva.
-- -----------------------------------------------------------------------------
create or replace function public.crear_sede(p_gimnasio uuid, p_nombre text, p_direccion text, p_zona_horaria text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  perform privado.usuario_actual();
  perform privado.exigir_cadena_activa(p_gimnasio);
  perform privado.exigir(
    privado.es_superadmin() or privado.es_miembro(p_gimnasio, array['jefe_admin']::public.rol_membresia[]),
    'SIN_PERMISO');
  insert into public.sede (gimnasio_id, nombre, direccion, zona_horaria)
  -- Texto vacío = sin valor (los tipos generados no admiten null en los argumentos).
  values (p_gimnasio, p_nombre, nullif(trim(p_direccion), ''), nullif(trim(p_zona_horaria), ''))
  returning id into v_id;
  perform privado.registrar_si_superadmin('crear_sede', p_gimnasio, jsonb_build_object('sedeId', v_id));
  return v_id;
end;
$$;

create or replace function public.cerrar_sede(p_sede uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_gimnasio uuid;
begin
  perform privado.usuario_actual();
  select s.gimnasio_id into v_gimnasio from public.sede s where s.id = p_sede;
  perform privado.exigir(v_gimnasio is not null, 'SEDE_INEXISTENTE');
  perform privado.exigir_cadena_activa(v_gimnasio);
  perform privado.exigir(
    privado.es_superadmin() or privado.es_miembro(v_gimnasio, array['jefe_admin']::public.rol_membresia[]),
    'SIN_PERMISO');
  update public.sede set estado = 'cerrada' where id = p_sede;
  perform privado.registrar_si_superadmin('cerrar_sede', v_gimnasio, jsonb_build_object('sedeId', p_sede));
end;
$$;

create function public.admin_plataforma_reabrir_sede(p_sede uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_gimnasio uuid;
begin
  perform privado.exigir_superadmin();
  update public.sede set estado = 'activa' where id = p_sede returning gimnasio_id into v_gimnasio;
  perform privado.exigir(v_gimnasio is not null, 'SEDE_INEXISTENTE');
  perform privado.registrar_accion('reabrir_sede', v_gimnasio, jsonb_build_object('sedeId', p_sede));
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. Jefes de Administradores (D5)
-- -----------------------------------------------------------------------------
create or replace function public.alta_jefe_admin(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.usuario_actual();
  perform privado.exigir(privado.es_superadmin(), 'SIN_PERMISO');
  perform privado.exigir(exists (select 1 from public.gimnasio g where g.id = p_gimnasio), 'CADENA_INEXISTENTE');
  perform privado.exigir(
    exists (select 1 from public.perfil p where p.id = p_usuario and p.borrado_en is null), 'USUARIO_INEXISTENTE');
  perform privado.exigir(
    not exists (select 1 from public.membresia m
                 where m.usuario_id = p_usuario and m.gimnasio_id = p_gimnasio
                   and m.rol = 'jefe_admin' and m.estado = 'activa'),
    'MEMBRESIA_EXISTENTE');
  insert into public.membresia (usuario_id, gimnasio_id, rol, creada_por)
  values (p_usuario, p_gimnasio, 'jefe_admin', (select auth.uid()))
  on conflict (usuario_id, gimnasio_id, rol)
  do update set estado = 'activa', baja_en = null, alta_en = now();
  perform privado.registrar_accion('alta_jefe_admin', p_gimnasio, jsonb_build_object('usuarioId', p_usuario));
end;
$$;

create or replace function public.baja_jefe_admin(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.usuario_actual();
  perform privado.exigir(privado.es_superadmin(), 'SIN_PERMISO');
  perform privado.exigir(
    (select count(*) from public.membresia m
      where m.gimnasio_id = p_gimnasio and m.rol = 'jefe_admin' and m.estado = 'activa') > 1,
    'ULTIMO_JEFE_ADMIN');
  update public.membresia set estado = 'baja', baja_en = now()
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio and rol = 'jefe_admin' and estado = 'activa';
  perform privado.exigir(found, 'NO_ES_JEFE_ADMIN');
  perform privado.registrar_accion('baja_jefe_admin', p_gimnasio, jsonb_build_object('usuarioId', p_usuario));
end;
$$;

-- Id de la cuenta con ese email, o null. Solo para sumar al Jefe inicial.
create function public.admin_plataforma_usuario_por_email(p_email text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  perform privado.exigir_superadmin();
  select u.id into v_id from auth.users u where lower(u.email) = lower(trim(coalesce(p_email, '')));
  return v_id;
end;
$$;

-- Jefes activos de una cadena, con su email y si ya tiene contraseña o ingresó alguna vez (si no, falta crear la contraseña).
create function public.admin_plataforma_jefes(p_gimnasio uuid)
returns table (usuario_id uuid, nombre text, apellido text, email text, con_contrasena boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  return query
    -- El nombre vive en perfil_cadena (C-51); si el Jefe todavía no lo cargó, sale de los metadatos del alta.
    select m.usuario_id,
           coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'),
           coalesce(pc.apellido, u.raw_user_meta_data ->> 'apellido'),
           u.email::text,
           -- Falta crear la contraseña: cuenta creada por la plataforma (marca en app_metadata, que la persona
           -- no puede editar) que nunca ingresó. GoTrue le pone una contraseña al azar, así que no sirve mirarla.
           not coalesce((u.raw_app_meta_data ->> 'creado_por_plataforma')::boolean, false) or u.last_sign_in_at is not null
      from public.membresia m
      join auth.users u on u.id = m.usuario_id
      left join public.perfil_cadena pc on pc.usuario_id = m.usuario_id and pc.gimnasio_id = m.gimnasio_id
     where m.gimnasio_id = p_gimnasio and m.rol = 'jefe_admin' and m.estado = 'activa'
     order by 3, 2;
end;
$$;

-- -----------------------------------------------------------------------------
-- 7. Invitaciones (D8): registro al crear; revocación nueva.
-- -----------------------------------------------------------------------------
create or replace function public.crear_invitacion(
  p_gimnasio uuid,
  p_rol public.rol_membresia,
  p_sede uuid,
  p_usos_max integer,
  p_vence_en timestamptz,
  p_email text
)
returns table (id uuid, codigo text)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_email text := nullif(lower(trim(p_email)), '');
  v_codigo text;
  v_id uuid;
begin
  perform privado.usuario_actual();
  perform privado.exigir_cadena_activa(p_gimnasio);

  perform privado.exigir(
    privado.es_superadmin()
      or (privado.es_miembro(p_gimnasio, array['jefe_admin']::public.rol_membresia[])
          and p_rol in ('socio', 'entrenador', 'admin_sede'))
      or (p_sede is not null
          and p_rol in ('socio', 'entrenador')
          and privado.alcanza_sede(p_sede, array['admin_sede']::public.rol_membresia[])),
    'SIN_PERMISO');

  if p_sede is not null then
    perform privado.exigir(privado.gimnasio_de_sede(p_sede) = p_gimnasio, 'SEDE_DE_OTRA_CADENA');
    perform privado.exigir(
      exists (select 1 from public.sede s where s.id = p_sede and s.estado = 'activa'), 'SEDE_CERRADA');
  end if;
  perform privado.exigir(p_rol <> 'profesional', 'ROL_NO_INVITABLE');
  perform privado.exigir(p_usos_max >= 1 and (v_email is null or p_usos_max = 1), 'USOS_INVALIDOS');
  perform privado.exigir(p_vence_en > now(), 'VENCIMIENTO_INVALIDO');

  v_codigo := privado.nuevo_codigo_invitacion();
  insert into public.invitacion (gimnasio_id, sede_id, codigo, email, rol, usos_max, vence_en, creada_por)
  values (p_gimnasio, p_sede, v_codigo, v_email, p_rol, p_usos_max, p_vence_en, (select auth.uid()))
  returning invitacion.id into v_id;

  perform privado.registrar_si_superadmin('crear_invitacion', p_gimnasio, jsonb_build_object(
    'invitacionId', v_id, 'rol', p_rol, 'sedeId', p_sede, 'usosMax', p_usos_max, 'individual', v_email is not null));
  return query select v_id, v_codigo;
end;
$$;

create function public.admin_plataforma_revocar_invitacion(p_invitacion uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_gimnasio uuid;
begin
  perform privado.exigir_superadmin();
  update public.invitacion set revocada_en = coalesce(revocada_en, now())
   where id = p_invitacion returning gimnasio_id into v_gimnasio;
  perform privado.exigir(v_gimnasio is not null, 'INVITACION_INEXISTENTE');
  perform privado.registrar_accion('revocar_invitacion', v_gimnasio, jsonb_build_object('invitacionId', p_invitacion));
end;
$$;

-- -----------------------------------------------------------------------------
-- 8. Alta masiva (D9)
-- -----------------------------------------------------------------------------
-- Qué emails ya son socios activos o ya tienen una invitación vigente sin canjear en la cadena.
create function public.admin_plataforma_revisar_alta_masiva(p_gimnasio uuid, p_emails text[])
returns table (email text, motivo text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  return query
    with e as (select distinct lower(trim(x)) as email from unnest(p_emails) x)
    select e.email,
           case when exists (
                  select 1 from public.membresia m join auth.users u on u.id = m.usuario_id
                   where m.gimnasio_id = p_gimnasio and m.rol = 'socio' and m.estado = 'activa'
                     and lower(u.email) = e.email)
                then 'YA_ES_SOCIO' else 'YA_INVITADO' end
      from e
     where exists (
             select 1 from public.membresia m join auth.users u on u.id = m.usuario_id
              where m.gimnasio_id = p_gimnasio and m.rol = 'socio' and m.estado = 'activa'
                and lower(u.email) = e.email)
        or exists (
             select 1 from public.invitacion i
              where i.gimnasio_id = p_gimnasio and i.email = e.email
                and i.revocada_en is null and i.vence_en > now() and i.usos < coalesce(i.usos_max, 2147483647));
end;
$$;

-- Crea el lote y una invitación de socio de un uso por fila válida, atada al email y a la sede, a 30 días.
-- p_filas: [{nombre, email, sedeId}]. Devuelve {loteId, invitadas, salteadas: [{email, motivo}]}.
create function public.admin_plataforma_alta_masiva(
  p_gimnasio uuid, p_nombre_archivo text, p_filas jsonb, p_filas_con_error integer
) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.exigir_superadmin();
  v_estado public.estado_gimnasio;
  v_lote uuid;
  v_fila jsonb;
  v_email text;
  v_nombre text;
  v_sede uuid;
  v_motivo text;
  v_vistos text[] := '{}';
  v_salteadas jsonb := '[]'::jsonb;
  v_invitadas integer := 0;
begin
  select g.estado into v_estado from public.gimnasio g where g.id = p_gimnasio;
  perform privado.exigir(v_estado is not null, 'CADENA_INEXISTENTE');
  perform privado.exigir(v_estado = 'activo', 'CADENA_SUSPENDIDA');
  perform privado.exigir(jsonb_typeof(p_filas) = 'array', 'FILAS_INVALIDAS');
  perform privado.exigir(jsonb_array_length(p_filas) <= 5000, 'DEMASIADAS_FILAS');

  insert into public.lote_alta (gimnasio_id, nombre_archivo, filas_con_error, creado_por)
  values (p_gimnasio, left(trim(coalesce(p_nombre_archivo, 'listado.csv')), 200), greatest(coalesce(p_filas_con_error, 0), 0), v_uid)
  returning id into v_lote;

  for v_fila in select * from jsonb_array_elements(p_filas) loop
    v_email := lower(trim(coalesce(v_fila ->> 'email', '')));
    v_nombre := trim(coalesce(v_fila ->> 'nombre', ''));
    v_sede := case when (v_fila ->> 'sedeId') ~ '^[0-9a-f-]{36}$' then (v_fila ->> 'sedeId')::uuid end;
    v_motivo := null;

    if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      v_motivo := 'EMAIL_INVALIDO';
    elsif v_nombre = '' or length(v_nombre) > 120 then
      v_motivo := 'NOMBRE_VACIO';
    elsif v_email = any (v_vistos) then
      v_motivo := 'EMAIL_REPETIDO';
    elsif v_sede is null or not exists (
            select 1 from public.sede s where s.id = v_sede and s.gimnasio_id = p_gimnasio and s.estado = 'activa') then
      v_motivo := 'SEDE_INVALIDA';
    elsif exists (
            select 1 from public.membresia m join auth.users u on u.id = m.usuario_id
             where m.gimnasio_id = p_gimnasio and m.rol = 'socio' and m.estado = 'activa' and lower(u.email) = v_email) then
      v_motivo := 'YA_ES_SOCIO';
    elsif exists (
            select 1 from public.invitacion i
             where i.gimnasio_id = p_gimnasio and i.email = v_email
               and i.revocada_en is null and i.vence_en > now() and i.usos < coalesce(i.usos_max, 2147483647)) then
      v_motivo := 'YA_INVITADO';
    end if;

    if v_email <> '' then
      v_vistos := v_vistos || v_email;
    end if;

    if v_motivo is null then
      insert into public.invitacion (gimnasio_id, sede_id, codigo, email, rol, usos_max, vence_en, creada_por,
                                     lote_id, nombre_invitado)
      values (p_gimnasio, v_sede, privado.nuevo_codigo_invitacion(), v_email, 'socio', 1, now() + interval '30 days', v_uid,
              v_lote, v_nombre);
      v_invitadas := v_invitadas + 1;
    else
      v_salteadas := v_salteadas || jsonb_build_object('email', coalesce(nullif(v_email, ''), v_fila ->> 'email'), 'motivo', v_motivo);
    end if;
  end loop;

  update public.lote_alta set invitadas = v_invitadas, salteadas = jsonb_array_length(v_salteadas) where id = v_lote;
  perform privado.registrar_accion('alta_masiva', p_gimnasio, jsonb_build_object(
    'loteId', v_lote, 'invitadas', v_invitadas, 'salteadas', jsonb_array_length(v_salteadas),
    'filasConError', greatest(coalesce(p_filas_con_error, 0), 0)));

  return jsonb_build_object('loteId', v_lote, 'invitadas', v_invitadas, 'salteadas', v_salteadas);
end;
$$;

-- Resultado de un envío: sin error, suma un envío; con error, lo guarda (el último envío no cambia).
create function public.admin_plataforma_registrar_envios(p_ids uuid[], p_error text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  perform privado.exigir(
    not exists (select 1 from public.invitacion i
                 where i.id = any (p_ids)
                   and (i.email is null or i.usos >= coalesce(i.usos_max, 2147483647))),
    'INVITACION_NO_ENVIABLE');
  if nullif(trim(p_error), '') is null then
    update public.invitacion set enviada_en = now(), envios = envios + 1, error_envio = null where id = any (p_ids);
  else
    update public.invitacion set error_envio = left(p_error, 300) where id = any (p_ids);
  end if;
end;
$$;

-- Deja listas para (re)enviar las que corresponda y devuelve sus ids:
-- individuales, sin canjear, no revocadas y sin un mail en los últimos 10 minutos.
-- Las vencidas se renuevan por 30 días.
create function public.admin_plataforma_preparar_reenvio(p_ids uuid[]) returns table (id uuid)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ids uuid[];
  v_gimnasio uuid;
begin
  perform privado.exigir_superadmin();
  select array_agg(i.id), min(i.gimnasio_id::text)::uuid into v_ids, v_gimnasio
    from public.invitacion i
   where i.id = any (p_ids)
     and i.email is not null
     and i.revocada_en is null
     and i.usos < coalesce(i.usos_max, 2147483647)
     and (i.enviada_en is null or i.enviada_en < now() - interval '10 minutes');

  if v_ids is null then
    return;
  end if;
  update public.invitacion i set vence_en = now() + interval '30 days'
   where i.id = any (v_ids) and i.vence_en <= now();
  perform privado.registrar_accion('reenviar_invitaciones', v_gimnasio,
    jsonb_build_object('cantidad', cardinality(v_ids)));
  return query select unnest(v_ids);
end;
$$;

-- Personas de un lote con su estado: sumada, revocada, vencida, error_envio, sin_enviar o pendiente.
create function public.admin_plataforma_invitaciones_lote(p_lote uuid)
returns table (id uuid, nombre text, email text, sede_id uuid, sede text, codigo text, estado text,
               enviada_en timestamptz, envios integer, error_envio text, vence_en timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  return query
    select i.id, i.nombre_invitado, i.email, i.sede_id, s.nombre, i.codigo,
           case
             when i.usos >= coalesce(i.usos_max, 2147483647) then 'sumada'
             when i.revocada_en is not null then 'revocada'
             when i.vence_en <= now() then 'vencida'
             when i.error_envio is not null then 'error_envio'
             when i.enviada_en is null then 'sin_enviar'
             else 'pendiente'
           end,
           i.enviada_en, i.envios, i.error_envio, i.vence_en
      from public.invitacion i
      left join public.sede s on s.id = i.sede_id
     where i.lote_id = p_lote
     order by i.nombre_invitado, i.email;
end;
$$;

-- Lotes de una cadena (más nuevo primero), con quién lo creó y cuántas personas ya se sumaron.
create function public.admin_plataforma_lotes(p_gimnasio uuid)
returns table (id uuid, nombre_archivo text, invitadas integer, salteadas integer, filas_con_error integer,
               sumadas integer, creado_en timestamptz, creado_por text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  return query
    select l.id, l.nombre_archivo, l.invitadas, l.salteadas, l.filas_con_error,
           (select count(*)::int from public.invitacion i
             where i.lote_id = l.id and i.usos >= coalesce(i.usos_max, 2147483647)),
           l.creado_en, u.email::text
      from public.lote_alta l
      left join auth.users u on u.id = l.creado_por
     where l.gimnasio_id = p_gimnasio
     order by l.creado_en desc, l.id;
end;
$$;

-- -----------------------------------------------------------------------------
-- 8 bis. Registro para la pantalla: últimas 200 acciones, con el email de quien la hizo (D4).
-- -----------------------------------------------------------------------------
create function public.admin_plataforma_registro(p_gimnasio uuid default null)
returns table (id bigint, creado_en timestamptz, actor text, accion text, gimnasio_id uuid, gimnasio text, detalle jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  return query
    select a.id, a.creado_en, u.email::text, a.accion, a.gimnasio_id, g.nombre, a.detalle
      from public.accion_plataforma a
      left join auth.users u on u.id = a.actor_id
      left join public.gimnasio g on g.id = a.gimnasio_id
     where p_gimnasio is null or a.gimnasio_id = p_gimnasio
     order by a.creado_en desc, a.id desc
     limit 200;
end;
$$;

-- -----------------------------------------------------------------------------
-- 9. Permisos de ejecución: solo usuarios con sesión (y cada RPC exige superadmin).
-- -----------------------------------------------------------------------------
revoke all on function
  public.admin_plataforma_crear_cadena(text, text, uuid),
  public.admin_plataforma_cambiar_estado_cadena(uuid, public.estado_gimnasio),
  public.admin_plataforma_cambiar_plan(uuid, uuid),
  public.admin_plataforma_actualizar_marca(uuid, text, text, text, text),
  public.admin_plataforma_cadenas(),
  public.admin_plataforma_reabrir_sede(uuid),
  public.admin_plataforma_usuario_por_email(text),
  public.admin_plataforma_jefes(uuid),
  public.admin_plataforma_revocar_invitacion(uuid),
  public.admin_plataforma_revisar_alta_masiva(uuid, text[]),
  public.admin_plataforma_alta_masiva(uuid, text, jsonb, integer),
  public.admin_plataforma_registrar_envios(uuid[], text),
  public.admin_plataforma_preparar_reenvio(uuid[]),
  public.admin_plataforma_invitaciones_lote(uuid),
  public.admin_plataforma_lotes(uuid),
  public.admin_plataforma_registro(uuid),
  public.crear_sede(uuid, text, text, text),
  public.cerrar_sede(uuid),
  public.alta_jefe_admin(uuid, uuid),
  public.baja_jefe_admin(uuid, uuid),
  public.crear_invitacion(uuid, public.rol_membresia, uuid, integer, timestamptz, text)
from public, anon;
grant execute on function
  public.admin_plataforma_crear_cadena(text, text, uuid),
  public.admin_plataforma_cambiar_estado_cadena(uuid, public.estado_gimnasio),
  public.admin_plataforma_cambiar_plan(uuid, uuid),
  public.admin_plataforma_actualizar_marca(uuid, text, text, text, text),
  public.admin_plataforma_cadenas(),
  public.admin_plataforma_reabrir_sede(uuid),
  public.admin_plataforma_usuario_por_email(text),
  public.admin_plataforma_jefes(uuid),
  public.admin_plataforma_revocar_invitacion(uuid),
  public.admin_plataforma_revisar_alta_masiva(uuid, text[]),
  public.admin_plataforma_alta_masiva(uuid, text, jsonb, integer),
  public.admin_plataforma_registrar_envios(uuid[], text),
  public.admin_plataforma_preparar_reenvio(uuid[]),
  public.admin_plataforma_invitaciones_lote(uuid),
  public.admin_plataforma_lotes(uuid),
  public.admin_plataforma_registro(uuid),
  public.crear_sede(uuid, text, text, text),
  public.cerrar_sede(uuid),
  public.alta_jefe_admin(uuid, uuid),
  public.baja_jefe_admin(uuid, uuid),
  public.crear_invitacion(uuid, public.rol_membresia, uuid, integer, timestamptz, text)
to authenticated;
