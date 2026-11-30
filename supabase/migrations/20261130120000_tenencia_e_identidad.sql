-- =============================================================================
-- C-02 · Tenencia, identidad y alcance por sede
-- Spec: openspec/changes/c-02-db-tenancy-identidad-rls · Governance CRÍTICO
-- "gimnasio" = la CADENA (cliente/tenant, DD-10). Una cadena tiene sedes.
-- Reglas duras: 1 (RLS en todo), 3 (solo migraciones), 2 (service role solo servidor).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tipos (ids iguales a packages/shared/src/dominio/enums.ts)
-- -----------------------------------------------------------------------------
create type public.rol_membresia as enum ('socio', 'entrenador', 'admin_sede', 'jefe_admin', 'profesional');
create type public.estado_membresia as enum ('activa', 'baja');
create type public.estado_gimnasio as enum ('activo', 'suspendido', 'baja');
create type public.estado_sede as enum ('activa', 'cerrada');
create type public.origen_sede as enum ('asignada', 'elegida', 'entrenamiento', 'control_acceso');
create type public.sexo as enum ('femenino', 'masculino', 'otro');
create type public.unidad_peso as enum ('kg', 'lb');
create type public.tema as enum ('oscuro', 'claro');

-- Esquema privado: lógica de permisos. NO está expuesto por la API de datos (D1).
create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated;

-- actualizado_en automático
create function privado.tocar_actualizado_en() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Tablas
-- -----------------------------------------------------------------------------
create table public.plan (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique check (length(trim(nombre)) between 1 and 80),
  max_socios integer check (max_socios > 0),
  analisis_ia_por_socio_dia integer not null default 0 check (analisis_ia_por_socio_dia >= 0),
  precio_mensual_centavos bigint not null default 0 check (precio_mensual_centavos >= 0),
  moneda text not null default 'ARS' check (moneda ~ '^[A-Z]{3}$'),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

-- La cadena (DD-10). La marca blanca es de la cadena.
create table public.gimnasio (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre_app text check (nombre_app is null or length(trim(nombre_app)) between 1 and 60),
  logo_path text,
  color_acento text check (color_acento is null or color_acento ~ '^#[0-9a-f]{6}$'),
  plan_id uuid references public.plan (id),
  estado public.estado_gimnasio not null default 'activo',
  zona_horaria text not null default 'America/Argentina/Buenos_Aires',
  limite_ia_diario integer check (limite_ia_diario >= 0),
  modulo_qr_maquinas boolean not null default false, -- RN-EJ-09: opcional, apagado
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index gimnasio_plan_idx on public.gimnasio (plan_id);

create table public.sede (
  id uuid primary key default gen_random_uuid(),
  gimnasio_id uuid not null references public.gimnasio (id),
  nombre text not null check (length(trim(nombre)) between 1 and 80),
  direccion text,
  zona_horaria text, -- null = la de la cadena
  estado public.estado_sede not null default 'activa',
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (gimnasio_id, nombre),
  unique (id, gimnasio_id) -- para FK compuestas (sede de la misma cadena)
);

create table public.perfil (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text check (nombre is null or length(nombre) <= 80),
  apellido text check (apellido is null or length(apellido) <= 80),
  fecha_nacimiento date,
  sexo public.sexo,
  altura_cm numeric(5, 1) check (altura_cm is null or altura_cm between 100 and 250),
  unidad_peso public.unidad_peso not null default 'kg',
  tema public.tema not null default 'oscuro',
  tamano_texto numeric(3, 2) not null default 1 check (tamano_texto in (0.9, 1, 1.15, 1.3)),
  es_superadmin boolean not null default false,
  tutor_autorizado_en timestamptz,
  borrado_en timestamptz,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create table public.membresia (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfil (id) on delete cascade,
  gimnasio_id uuid not null references public.gimnasio (id),
  rol public.rol_membresia not null,
  estado public.estado_membresia not null default 'activa',
  alta_en timestamptz not null default now(),
  baja_en timestamptz,
  creada_por uuid references public.perfil (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (usuario_id, gimnasio_id, rol),
  check ((estado = 'baja') = (baja_en is not null))
);
-- Índices pensados para las políticas (D9)
create index membresia_activa_usuario_idx on public.membresia (usuario_id, gimnasio_id, rol) where estado = 'activa';
create index membresia_activa_gimnasio_idx on public.membresia (gimnasio_id, rol) where estado = 'activa';
create index membresia_creada_por_idx on public.membresia (creada_por);
-- FK + consultas de la app filtradas por cadena (todas): acota la evaluación de RLS a una cadena.
create index membresia_gimnasio_idx on public.membresia (gimnasio_id);

-- Sedes donde trabaja el staff (asignada) y sedes habituales del socio (DD-12).
create table public.membresia_sede (
  membresia_id uuid not null references public.membresia (id) on delete cascade,
  sede_id uuid not null references public.sede (id),
  origen public.origen_sede not null,
  alta_en timestamptz not null default now(),
  baja_en timestamptz,
  primary key (membresia_id, sede_id)
);
create index membresia_sede_activa_sede_idx on public.membresia_sede (sede_id) where baja_en is null;

create table public.invitacion (
  id uuid primary key default gen_random_uuid(),
  gimnasio_id uuid not null references public.gimnasio (id),
  sede_id uuid,
  -- 8 caracteres sin ambiguos (sin 0/O ni 1/I)
  codigo text not null unique check (codigo ~ '^[A-HJ-NP-Z2-9]{8}$'),
  email text check (email is null or (email = lower(email) and email like '%_@_%')),
  rol public.rol_membresia not null default 'socio',
  usos_max integer not null check (usos_max >= 1),
  usos integer not null default 0 check (usos >= 0 and usos <= usos_max),
  vence_en timestamptz not null,
  revocada_en timestamptz,
  creada_por uuid references public.perfil (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (sede_id, gimnasio_id) references public.sede (id, gimnasio_id),
  check (email is null or usos_max = 1), -- invitación individual = un uso (RN-AU-06)
  check (rol <> 'profesional')           -- los profesionales llegan por el socio (C-33)
);
create index invitacion_gimnasio_sede_idx on public.invitacion (gimnasio_id, sede_id);
create index invitacion_sede_idx on public.invitacion (sede_id);
create index invitacion_creada_por_idx on public.invitacion (creada_por);
create index invitacion_email_idx on public.invitacion (email) where email is not null;

create trigger plan_actualizado before update on public.plan for each row execute function privado.tocar_actualizado_en();
create trigger gimnasio_actualizado before update on public.gimnasio for each row execute function privado.tocar_actualizado_en();
create trigger sede_actualizado before update on public.sede for each row execute function privado.tocar_actualizado_en();
create trigger perfil_actualizado before update on public.perfil for each row execute function privado.tocar_actualizado_en();
create trigger membresia_actualizado before update on public.membresia for each row execute function privado.tocar_actualizado_en();
create trigger invitacion_actualizado before update on public.invitacion for each row execute function privado.tocar_actualizado_en();

-- membresia_sede: la sede es de la misma cadena y el rol admite sedes (D8).
create function privado.validar_membresia_sede() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_rol public.rol_membresia;
  v_gimnasio_membresia uuid;
  v_gimnasio_sede uuid;
begin
  select m.rol, m.gimnasio_id into v_rol, v_gimnasio_membresia
    from public.membresia m where m.id = new.membresia_id;
  select s.gimnasio_id into v_gimnasio_sede from public.sede s where s.id = new.sede_id;

  if v_gimnasio_membresia is distinct from v_gimnasio_sede then
    raise exception 'SEDE_DE_OTRA_CADENA' using errcode = 'P0001';
  end if;
  if v_rol in ('jefe_admin', 'profesional') then
    raise exception 'ROL_SIN_SEDES' using errcode = 'P0001';
  end if;
  if v_rol in ('admin_sede', 'entrenador') and new.origen <> 'asignada' then
    raise exception 'ORIGEN_INVALIDO' using errcode = 'P0001';
  end if;
  if v_rol = 'socio' and new.origen = 'asignada' then
    raise exception 'ORIGEN_INVALIDO' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger membresia_sede_valida before insert or update on public.membresia_sede
  for each row execute function privado.validar_membresia_sede();

-- -----------------------------------------------------------------------------
-- 3. Funciones auxiliares de permisos (D1): security definer, search_path vacío,
--    siempre ligadas a auth.uid(). Solo `authenticated` puede ejecutarlas.
-- -----------------------------------------------------------------------------
create function privado.es_superadmin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.perfil p
     where p.id = (select auth.uid()) and p.es_superadmin and p.borrado_en is null
  );
$$;

-- ¿El usuario actual tiene membresía activa en la cadena (con alguno de esos roles)?
create function privado.es_miembro(p_gimnasio uuid, p_roles public.rol_membresia[] default null)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.membresia m
     where m.usuario_id = (select auth.uid())
       and m.gimnasio_id = p_gimnasio
       and m.estado = 'activa'
       and (p_roles is null or m.rol = any (p_roles))
  );
$$;

-- ¿El usuario actual alcanza la sede con alguno de esos roles?
-- jefe_admin alcanza todas las sedes de su cadena; el resto, solo sus sedes activas.
create function privado.alcanza_sede(p_sede uuid, p_roles public.rol_membresia[])
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.sede s
      join public.membresia m on m.gimnasio_id = s.gimnasio_id
     where s.id = p_sede
       and m.usuario_id = (select auth.uid())
       and m.estado = 'activa'
       and m.rol = any (p_roles)
       and (
         m.rol = 'jefe_admin'
         or exists (
           select 1 from public.membresia_sede ms
            where ms.membresia_id = m.id and ms.sede_id = s.id and ms.baja_en is null
         )
       )
  );
$$;

create function privado.gimnasio_activo(p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.gimnasio g where g.id = p_gimnasio and g.estado = 'activo');
$$;

-- STUB hasta C-06 (consentimientos): sin tabla de consentimientos, nadie consintió.
-- Consecuencia buscada: hasta C-06 ningún entrenador ve socios (design.md, D10).
create function privado.tiene_consentimiento(p_usuario uuid, p_tipo text) returns boolean
language sql stable security definer set search_path = '' as $$
  select false;
$$;

-- ¿El usuario actual es entrenador activo en una sede que es sede habitual del socio,
-- y el socio dio `compartir_entrenador`? (RN-TE-08, DD-12)
create function privado.es_entrenador_de(p_socio uuid, p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select privado.tiene_consentimiento(p_socio, 'compartir_entrenador')
     and exists (
       select 1
         from public.membresia me
         join public.membresia_sede mse on mse.membresia_id = me.id and mse.baja_en is null
         join public.membresia_sede mss on mss.sede_id = mse.sede_id and mss.baja_en is null
         join public.membresia ms on ms.id = mss.membresia_id
        where me.usuario_id = (select auth.uid())
          and me.gimnasio_id = p_gimnasio
          and me.rol = 'entrenador'
          and me.estado = 'activa'
          and ms.usuario_id = p_socio
          and ms.gimnasio_id = p_gimnasio
          and ms.rol = 'socio'
          and ms.estado = 'activa'
     );
$$;

-- ¿El usuario actual (admin de sede) alcanza a una membresía por alguna de sus sedes?
create function privado.admin_alcanza_membresia(p_membresia uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.membresia_sede ms
     where ms.membresia_id = p_membresia
       and ms.baja_en is null
       and privado.alcanza_sede(ms.sede_id, array['admin_sede']::public.rol_membresia[])
  );
$$;

revoke all on all functions in schema privado from public, anon;
grant execute on all functions in schema privado to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Perfil automático al registrarse (D7). Nunca toma es_superadmin de metadatos.
-- -----------------------------------------------------------------------------
create function privado.crear_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfil (id, nombre, apellido)
  values (
    new.id,
    nullif(left(trim(new.raw_user_meta_data ->> 'nombre'), 80), ''),
    nullif(left(trim(new.raw_user_meta_data ->> 'apellido'), 80), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function privado.crear_perfil() from public, anon, authenticated;

create trigger al_registrar_usuario after insert on auth.users
  for each row execute function privado.crear_perfil();

-- -----------------------------------------------------------------------------
-- 5. Permisos de tablas (mínimos) y RLS
-- -----------------------------------------------------------------------------
revoke all on public.plan, public.gimnasio, public.sede, public.perfil,
              public.membresia, public.membresia_sede, public.invitacion
  from anon, authenticated;

grant select on public.plan, public.gimnasio, public.sede, public.perfil,
                public.membresia, public.membresia_sede, public.invitacion
  to authenticated;

-- Columnas editables (D4, D6). El resto solo por RPC o por la plataforma.
grant update (nombre, apellido, fecha_nacimiento, sexo, altura_cm, unidad_peso, tema, tamano_texto)
  on public.perfil to authenticated;
grant update (nombre_app, logo_path, color_acento, zona_horaria) on public.gimnasio to authenticated;
grant update (nombre, direccion, zona_horaria) on public.sede to authenticated;

alter table public.plan enable row level security;
alter table public.gimnasio enable row level security;
alter table public.sede enable row level security;
alter table public.perfil enable row level security;
alter table public.membresia enable row level security;
alter table public.membresia_sede enable row level security;
alter table public.invitacion enable row level security;
alter table public.plan force row level security;
alter table public.gimnasio force row level security;
alter table public.sede force row level security;
alter table public.perfil force row level security;
alter table public.membresia force row level security;
alter table public.membresia_sede force row level security;
alter table public.invitacion force row level security;

-- perfil: solo el propio (y el superadmin). El staff usa personas_de_mi_alcance().
create policy perfil_select on public.perfil for select to authenticated
  using (id = (select auth.uid()) or (select privado.es_superadmin()));
create policy perfil_update on public.perfil for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- plan: superadmin y Jefes de Administradores de cadenas con ese plan.
create policy plan_select on public.plan for select to authenticated
  using (
    (select privado.es_superadmin())
    or exists (
      select 1 from public.gimnasio g
       where g.plan_id = plan.id
         and privado.es_miembro(g.id, array['jefe_admin']::public.rol_membresia[])
    )
  );

-- gimnasio (cadena): la ven sus miembros activos; edita la marca el jefe (cadena activa).
create policy gimnasio_select on public.gimnasio for select to authenticated
  using ((select privado.es_superadmin()) or privado.es_miembro(id));
create policy gimnasio_update on public.gimnasio for update to authenticated
  using (
    (select privado.es_superadmin())
    or (privado.es_miembro(id, array['jefe_admin']::public.rol_membresia[]) and privado.gimnasio_activo(id))
  )
  with check (
    (select privado.es_superadmin())
    or (privado.es_miembro(id, array['jefe_admin']::public.rol_membresia[]) and privado.gimnasio_activo(id))
  );

-- sede: la ven los miembros de la cadena; editan datos el jefe o el admin de esa sede.
create policy sede_select on public.sede for select to authenticated
  using ((select privado.es_superadmin()) or privado.es_miembro(gimnasio_id));
create policy sede_update on public.sede for update to authenticated
  using (
    (select privado.es_superadmin())
    or (privado.gimnasio_activo(gimnasio_id)
        and privado.alcanza_sede(id, array['jefe_admin', 'admin_sede']::public.rol_membresia[]))
  )
  with check (
    (select privado.es_superadmin())
    or (privado.gimnasio_activo(gimnasio_id)
        and privado.alcanza_sede(id, array['jefe_admin', 'admin_sede']::public.rol_membresia[]))
  );

-- membresia: propias, superadmin, jefe (toda la cadena), admin de sede (sus sedes),
-- entrenador (socios de sus sedes con consentimiento). Escrituras solo por RPC (D3).
create policy membresia_select on public.membresia for select to authenticated
  using (
    usuario_id = (select auth.uid())
    or (select privado.es_superadmin())
    or privado.es_miembro(gimnasio_id, array['jefe_admin']::public.rol_membresia[])
    or privado.admin_alcanza_membresia(id)
    or (rol = 'socio' and privado.es_entrenador_de(usuario_id, gimnasio_id))
  );

-- membresia_sede: visible si su membresía es visible (RLS de membresia aplica en la subconsulta).
create policy membresia_sede_select on public.membresia_sede for select to authenticated
  using (exists (select 1 from public.membresia m where m.id = membresia_sede.membresia_id));

-- invitacion: superadmin, jefe de la cadena y admins de la sede de la invitación.
create policy invitacion_select on public.invitacion for select to authenticated
  using (
    (select privado.es_superadmin())
    or privado.es_miembro(gimnasio_id, array['jefe_admin']::public.rol_membresia[])
    or (sede_id is not null and privado.alcanza_sede(sede_id, array['admin_sede']::public.rol_membresia[]))
  );

-- -----------------------------------------------------------------------------
-- 6. Personas del alcance del staff: SOLO nombre y apellido (D6, aprobado)
-- -----------------------------------------------------------------------------
create function public.personas_de_mi_alcance(p_gimnasio uuid)
returns table (usuario_id uuid, nombre text, apellido text, roles public.rol_membresia[], sedes uuid[])
language sql stable security definer set search_path = '' as $$
  with visibles as (
    select m.id, m.usuario_id, m.rol
      from public.membresia m
     where m.gimnasio_id = p_gimnasio
       and m.estado = 'activa'
       and (
         privado.es_superadmin()
         or privado.es_miembro(p_gimnasio, array['jefe_admin']::public.rol_membresia[])
         or privado.admin_alcanza_membresia(m.id)
         or (m.rol = 'socio' and privado.es_entrenador_de(m.usuario_id, p_gimnasio))
       )
  )
  select v.usuario_id, p.nombre, p.apellido,
         array_agg(distinct v.rol order by v.rol) as roles,
         coalesce(array_agg(distinct ms.sede_id) filter (where ms.sede_id is not null), '{}') as sedes
    from visibles v
    join public.perfil p on p.id = v.usuario_id and p.borrado_en is null
    left join public.membresia_sede ms on ms.membresia_id = v.id and ms.baja_en is null
   group by v.usuario_id, p.nombre, p.apellido
   order by p.apellido, p.nombre;
$$;
revoke all on function public.personas_de_mi_alcance(uuid) from public, anon;
grant execute on function public.personas_de_mi_alcance(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 7. RPCs (D3): escrituras sensibles con validaciones explícitas y códigos estables.
--    Orden: sesión → cadena activa → permiso → pertenencia de sede → estado → invariantes.
-- -----------------------------------------------------------------------------
create function privado.usuario_actual() returns uuid
language plpgsql stable set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'SIN_SESION' using errcode = 'P0001';
  end if;
  return v_uid;
end;
$$;

create function privado.exigir(p_condicion boolean, p_codigo text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if not coalesce(p_condicion, false) then
    raise exception '%', p_codigo using errcode = 'P0001';
  end if;
end;
$$;

-- Cadena activa, salvo para el superadmin (que debe poder reactivarla).
create function privado.exigir_cadena_activa(p_gimnasio uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.es_superadmin() then
    perform privado.exigir(privado.gimnasio_activo(p_gimnasio), 'CADENA_SUSPENDIDA');
  end if;
end;
$$;

revoke all on function privado.usuario_actual(), privado.exigir(boolean, text),
  privado.exigir_cadena_activa(uuid) from public, anon;
grant execute on function privado.usuario_actual(), privado.exigir(boolean, text),
  privado.exigir_cadena_activa(uuid) to authenticated;

-- Plataforma -------------------------------------------------------------------
create function public.admin_plataforma_crear_cadena(p_nombre text, p_slug text, p_plan uuid)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  perform privado.usuario_actual();
  perform privado.exigir(privado.es_superadmin(), 'SIN_PERMISO');
  insert into public.gimnasio (nombre, slug, plan_id) values (p_nombre, p_slug, p_plan)
  returning id into v_id;
  return v_id;
end;
$$;

create function public.admin_plataforma_cambiar_estado_cadena(p_gimnasio uuid, p_estado public.estado_gimnasio)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.usuario_actual();
  perform privado.exigir(privado.es_superadmin(), 'SIN_PERMISO');
  update public.gimnasio set estado = p_estado where id = p_gimnasio;
  perform privado.exigir(found, 'CADENA_INEXISTENTE');
end;
$$;

-- Sedes ------------------------------------------------------------------------
create function public.crear_sede(p_gimnasio uuid, p_nombre text, p_direccion text, p_zona_horaria text)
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
  values (p_gimnasio, p_nombre, p_direccion, p_zona_horaria)
  returning id into v_id;
  return v_id;
end;
$$;

create function public.cerrar_sede(p_sede uuid) returns void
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
end;
$$;

-- Gimnasio de una sede, o error si no existe.
create function privado.gimnasio_de_sede(p_sede uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare
  v_gimnasio uuid;
begin
  select s.gimnasio_id into v_gimnasio from public.sede s where s.id = p_sede;
  perform privado.exigir(v_gimnasio is not null, 'SEDE_INEXISTENTE');
  return v_gimnasio;
end;
$$;
revoke all on function privado.gimnasio_de_sede(uuid) from public, anon;
grant execute on function privado.gimnasio_de_sede(uuid) to authenticated;

-- Staff por sede: helpers internos sin chequeo de permisos (lo hace la RPC que los llama).
create function privado.alta_staff_en_sede(p_usuario uuid, p_sede uuid, p_rol public.rol_membresia)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_gimnasio uuid;
  v_estado_sede public.estado_sede;
  v_membresia public.membresia%rowtype;
begin
  select s.gimnasio_id, s.estado into v_gimnasio, v_estado_sede from public.sede s where s.id = p_sede;
  perform privado.exigir(v_estado_sede = 'activa', 'SEDE_CERRADA');
  perform privado.exigir(
    exists (select 1 from public.perfil p where p.id = p_usuario and p.borrado_en is null),
    'USUARIO_INEXISTENTE');

  select * into v_membresia from public.membresia m
   where m.usuario_id = p_usuario and m.gimnasio_id = v_gimnasio and m.rol = p_rol
   for update;

  if not found then
    insert into public.membresia (usuario_id, gimnasio_id, rol, creada_por)
    values (p_usuario, v_gimnasio, p_rol, (select auth.uid()))
    returning * into v_membresia;
  elsif v_membresia.estado = 'baja' then
    update public.membresia set estado = 'activa', baja_en = null, alta_en = now()
     where id = v_membresia.id;
  elsif exists (select 1 from public.membresia_sede ms
                 where ms.membresia_id = v_membresia.id and ms.sede_id = p_sede and ms.baja_en is null) then
    raise exception 'MEMBRESIA_EXISTENTE' using errcode = 'P0001';
  end if;

  insert into public.membresia_sede (membresia_id, sede_id, origen)
  values (v_membresia.id, p_sede, 'asignada')
  on conflict (membresia_id, sede_id) do update set baja_en = null, alta_en = now(), origen = 'asignada';
end;
$$;

create function privado.quitar_staff_de_sede(p_usuario uuid, p_sede uuid, p_rol public.rol_membresia)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_membresia uuid;
begin
  select m.id into v_membresia
    from public.membresia m
    join public.sede s on s.gimnasio_id = m.gimnasio_id
   where m.usuario_id = p_usuario and m.rol = p_rol and m.estado = 'activa' and s.id = p_sede;

  update public.membresia_sede set baja_en = now()
   where membresia_id = v_membresia and sede_id = p_sede and baja_en is null;
  perform privado.exigir(found, 'NO_ASIGNADO_A_LA_SEDE');

  -- Sin sedes activas, la membresía de staff pasa a baja.
  if not exists (select 1 from public.membresia_sede ms
                  where ms.membresia_id = v_membresia and ms.baja_en is null) then
    update public.membresia set estado = 'baja', baja_en = now() where id = v_membresia;
  end if;
end;
$$;
revoke all on function privado.alta_staff_en_sede(uuid, uuid, public.rol_membresia),
  privado.quitar_staff_de_sede(uuid, uuid, public.rol_membresia) from public, anon, authenticated;

-- Administradores de sede: solo el jefe o el superadmin.
create function public.alta_admin_sede(p_usuario uuid, p_sede uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_gimnasio uuid;
begin
  perform privado.usuario_actual();
  v_gimnasio := privado.gimnasio_de_sede(p_sede);
  perform privado.exigir_cadena_activa(v_gimnasio);
  perform privado.exigir(
    privado.es_superadmin() or privado.es_miembro(v_gimnasio, array['jefe_admin']::public.rol_membresia[]),
    'SIN_PERMISO');
  perform privado.alta_staff_en_sede(p_usuario, p_sede, 'admin_sede');
end;
$$;

create function public.baja_admin_sede(p_usuario uuid, p_sede uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_gimnasio uuid;
begin
  perform privado.usuario_actual();
  v_gimnasio := privado.gimnasio_de_sede(p_sede);
  perform privado.exigir_cadena_activa(v_gimnasio);
  perform privado.exigir(
    privado.es_superadmin() or privado.es_miembro(v_gimnasio, array['jefe_admin']::public.rol_membresia[]),
    'SIN_PERMISO');
  perform privado.quitar_staff_de_sede(p_usuario, p_sede, 'admin_sede');
end;
$$;

-- Entrenadores: el jefe (cualquier sede), el admin de esa sede o el superadmin.
create function public.alta_entrenador_en_sede(p_usuario uuid, p_sede uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_gimnasio uuid;
begin
  perform privado.usuario_actual();
  v_gimnasio := privado.gimnasio_de_sede(p_sede);
  perform privado.exigir_cadena_activa(v_gimnasio);
  perform privado.exigir(
    privado.es_superadmin()
      or privado.alcanza_sede(p_sede, array['jefe_admin', 'admin_sede']::public.rol_membresia[]),
    'SIN_PERMISO');
  perform privado.alta_staff_en_sede(p_usuario, p_sede, 'entrenador');
end;
$$;

create function public.quitar_entrenador_de_sede(p_usuario uuid, p_sede uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_gimnasio uuid;
begin
  perform privado.usuario_actual();
  v_gimnasio := privado.gimnasio_de_sede(p_sede);
  perform privado.exigir_cadena_activa(v_gimnasio);
  perform privado.exigir(
    privado.es_superadmin()
      or privado.alcanza_sede(p_sede, array['jefe_admin', 'admin_sede']::public.rol_membresia[]),
    'SIN_PERMISO');
  perform privado.quitar_staff_de_sede(p_usuario, p_sede, 'entrenador');
end;
$$;

-- Jefes de Administradores: solo el superadmin; la cadena nunca queda sin jefe.
create function public.alta_jefe_admin(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.usuario_actual();
  perform privado.exigir(privado.es_superadmin(), 'SIN_PERMISO');
  perform privado.exigir(
    not exists (select 1 from public.membresia m
                 where m.usuario_id = p_usuario and m.gimnasio_id = p_gimnasio
                   and m.rol = 'jefe_admin' and m.estado = 'activa'),
    'MEMBRESIA_EXISTENTE');
  insert into public.membresia (usuario_id, gimnasio_id, rol, creada_por)
  values (p_usuario, p_gimnasio, 'jefe_admin', (select auth.uid()))
  on conflict (usuario_id, gimnasio_id, rol)
  do update set estado = 'activa', baja_en = null, alta_en = now();
end;
$$;

create function public.baja_jefe_admin(p_usuario uuid, p_gimnasio uuid) returns void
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
end;
$$;

-- Sedes habituales del socio (RN-TE-08).
create function public.agregar_sede_habitual(p_sede uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_gimnasio uuid;
  v_membresia uuid;
begin
  v_gimnasio := privado.gimnasio_de_sede(p_sede);
  perform privado.exigir_cadena_activa(v_gimnasio);
  select m.id into v_membresia from public.membresia m
   where m.usuario_id = v_uid and m.gimnasio_id = v_gimnasio and m.rol = 'socio' and m.estado = 'activa';
  perform privado.exigir(v_membresia is not null, 'SEDE_DE_OTRA_CADENA');
  perform privado.exigir(
    exists (select 1 from public.sede s where s.id = p_sede and s.estado = 'activa'), 'SEDE_CERRADA');

  insert into public.membresia_sede (membresia_id, sede_id, origen)
  values (v_membresia, p_sede, 'elegida')
  on conflict (membresia_id, sede_id) do update set baja_en = null, origen = 'elegida';
end;
$$;

create function public.quitar_sede_habitual(p_sede uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
begin
  perform privado.exigir_cadena_activa(privado.gimnasio_de_sede(p_sede));
  update public.membresia_sede ms set baja_en = now()
    from public.membresia m
   where m.id = ms.membresia_id and m.usuario_id = v_uid and m.rol = 'socio'
     and ms.sede_id = p_sede and ms.baja_en is null;
  perform privado.exigir(found, 'NO_ES_SEDE_HABITUAL');
end;
$$;

-- Socios visibles para el entrenador actual: SOLO nombre y apellido (D6).
create function public.socios_visibles_entrenador(p_gimnasio uuid)
returns table (usuario_id uuid, nombre text, apellido text, sedes uuid[])
language sql stable security definer set search_path = '' as $$
  select m.usuario_id, p.nombre, p.apellido,
         coalesce(array_agg(ms.sede_id) filter (where ms.sede_id is not null), '{}')
    from public.membresia m
    join public.perfil p on p.id = m.usuario_id and p.borrado_en is null
    left join public.membresia_sede ms on ms.membresia_id = m.id and ms.baja_en is null
   where m.gimnasio_id = p_gimnasio
     and m.rol = 'socio'
     and m.estado = 'activa'
     and m.usuario_id <> (select auth.uid())
     and privado.es_entrenador_de(m.usuario_id, p_gimnasio)
   group by m.usuario_id, p.nombre, p.apellido
   order by p.apellido, p.nombre;
$$;

-- -----------------------------------------------------------------------------
-- 8. Invitaciones (spec invitaciones-a-la-cadena; canje en C-07)
-- -----------------------------------------------------------------------------
-- Código de 8 caracteres de un alfabeto sin ambiguos (sin 0/O ni 1/I): 32 símbolos.
create function privado.nuevo_codigo_invitacion() returns text
language plpgsql volatile set search_path = '' as $$
declare
  v_alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_codigo text;
begin
  for intento in 1..10 loop
    v_bytes := extensions.gen_random_bytes(8);
    v_codigo := '';
    for i in 0..7 loop
      v_codigo := v_codigo || substr(v_alfabeto, (get_byte(v_bytes, i) % 32) + 1, 1);
    end loop;
    if not exists (select 1 from public.invitacion inv where inv.codigo = v_codigo) then
      return v_codigo;
    end if;
  end loop;
  raise exception 'CODIGO_NO_DISPONIBLE' using errcode = 'P0001';
end;
$$;
revoke all on function privado.nuevo_codigo_invitacion() from public, anon, authenticated;

-- RN-AU-05: invitan el jefe (cualquier sede, también admins de sede) y el admin de sede
-- (socios y entrenadores de sus sedes). Los entrenadores no invitan.
-- RN-AU-06: con email, la invitación es individual (un uso).
create function public.crear_invitacion(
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

  return query select v_id, v_codigo;
end;
$$;

-- -----------------------------------------------------------------------------
-- 9. Permisos de ejecución de las RPC públicas: solo usuarios con sesión.
-- -----------------------------------------------------------------------------
revoke all on function
  public.admin_plataforma_crear_cadena(text, text, uuid),
  public.admin_plataforma_cambiar_estado_cadena(uuid, public.estado_gimnasio),
  public.crear_sede(uuid, text, text, text),
  public.cerrar_sede(uuid),
  public.alta_admin_sede(uuid, uuid),
  public.baja_admin_sede(uuid, uuid),
  public.alta_entrenador_en_sede(uuid, uuid),
  public.quitar_entrenador_de_sede(uuid, uuid),
  public.alta_jefe_admin(uuid, uuid),
  public.baja_jefe_admin(uuid, uuid),
  public.agregar_sede_habitual(uuid),
  public.quitar_sede_habitual(uuid),
  public.socios_visibles_entrenador(uuid),
  public.crear_invitacion(uuid, public.rol_membresia, uuid, integer, timestamptz, text)
from public, anon;
grant execute on function
  public.admin_plataforma_crear_cadena(text, text, uuid),
  public.admin_plataforma_cambiar_estado_cadena(uuid, public.estado_gimnasio),
  public.crear_sede(uuid, text, text, text),
  public.cerrar_sede(uuid),
  public.alta_admin_sede(uuid, uuid),
  public.baja_admin_sede(uuid, uuid),
  public.alta_entrenador_en_sede(uuid, uuid),
  public.quitar_entrenador_de_sede(uuid, uuid),
  public.alta_jefe_admin(uuid, uuid),
  public.baja_jefe_admin(uuid, uuid),
  public.agregar_sede_habitual(uuid),
  public.quitar_sede_habitual(uuid),
  public.socios_visibles_entrenador(uuid),
  public.crear_invitacion(uuid, public.rol_membresia, uuid, integer, timestamptz, text)
to authenticated;

-- -----------------------------------------------------------------------------
-- 10. Hook de claims del JWT (D2): agrega `cadenas: [{id, roles[]}]` SOLO para la UI.
--     Las políticas nunca leen estos claims. Si algo falla, devuelve el evento intacto.
-- -----------------------------------------------------------------------------
create function public.custom_access_token_hook(event jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_cadenas jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('id', c.gimnasio_id, 'roles', c.roles) order by c.gimnasio_id), '[]'::jsonb)
    into v_cadenas
    from (
      select m.gimnasio_id, jsonb_agg(m.rol order by m.rol) as roles
        from public.membresia m
       where m.usuario_id = (event ->> 'user_id')::uuid
         and m.estado = 'activa'
       group by m.gimnasio_id
    ) c;

  return jsonb_set(event, '{claims,cadenas}', v_cadenas, true);
exception when others then
  return event;
end;
$$;
revoke all on function public.custom_access_token_hook(jsonb) from public, anon, authenticated;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
