-- =============================================================================
-- C-06 consentimientos-privacidad-legal (CRÍTICO, aprobado por el usuario el 2026-12-01)
--
--   D1  consentimiento por persona y cadena; historial que solo crece (sin escritura directa).
--   D2  otorgar y retirar por RPC, con IP y dispositivo del pedido.
--   D3  tiene_consentimiento real y por cadena: el entrenador ve al socio solo con su
--       consentimiento vigente y deja de verlo en la consulta siguiente al retiro.
-- =============================================================================

create type public.tipo_consentimiento as enum (
  'terminos', 'privacidad', 'registro_nutricional', 'fotos_ia',
  'compartir_entrenador', 'compartir_profesional', 'autorizacion_tutor'
);

create table public.consentimiento (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfil (id) on delete cascade,
  gimnasio_id uuid not null references public.gimnasio (id),
  tipo public.tipo_consentimiento not null,
  version_texto text not null check (length(trim(version_texto)) between 1 and 40),
  otorgado_en timestamptz not null default now(),
  retirado_en timestamptz,
  ip text check (ip is null or length(ip) <= 100),
  user_agent text check (user_agent is null or length(user_agent) <= 500),
  check (retirado_en is null or retirado_en >= otorgado_en)
);
-- Un solo consentimiento vigente por persona, cadena y tipo.
create unique index consentimiento_vigente_uq on public.consentimiento (usuario_id, gimnasio_id, tipo)
  where retirado_en is null;
create index consentimiento_gimnasio_idx on public.consentimiento (gimnasio_id);

-- Historial inmutable (D1): ni la propia persona ni el staff escriben directo.
revoke all on public.consentimiento from anon, authenticated;
grant select on public.consentimiento to authenticated;
alter table public.consentimiento enable row level security;
alter table public.consentimiento force row level security;

create policy consentimiento_select on public.consentimiento for select to authenticated
  using (usuario_id = (select auth.uid()) or (select privado.es_superadmin()));

-- Defensa extra: aun desde funciones de la base, solo se puede completar retirado_en una vez.
create function privado.consentimiento_solo_retiro() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.retirado_en is not null
     or new.retirado_en is null
     or (new.id, new.usuario_id, new.gimnasio_id, new.tipo, new.version_texto, new.otorgado_en, new.ip, new.user_agent)
        is distinct from
        (old.id, old.usuario_id, old.gimnasio_id, old.tipo, old.version_texto, old.otorgado_en, old.ip, old.user_agent) then
    raise exception 'CONSENTIMIENTO_INMUTABLE' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger consentimiento_inmutable before update on public.consentimiento
  for each row execute function privado.consentimiento_solo_retiro();

-- -----------------------------------------------------------------------------
-- D3: tiene_consentimiento real, por cadena (reemplaza el stub de C-02)
-- -----------------------------------------------------------------------------
create function privado.tiene_consentimiento(p_usuario uuid, p_gimnasio uuid, p_tipo public.tipo_consentimiento)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.consentimiento c
     where c.usuario_id = p_usuario and c.gimnasio_id = p_gimnasio and c.tipo = p_tipo and c.retirado_en is null
  );
$$;
revoke all on function privado.tiene_consentimiento(uuid, uuid, public.tipo_consentimiento) from public, anon;
grant execute on function privado.tiene_consentimiento(uuid, uuid, public.tipo_consentimiento) to authenticated;

create or replace function privado.es_entrenador_de(p_socio uuid, p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select privado.tiene_consentimiento(p_socio, p_gimnasio, 'compartir_entrenador')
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

drop function privado.tiene_consentimiento(uuid, text);

-- -----------------------------------------------------------------------------
-- D2: otorgar y retirar
-- -----------------------------------------------------------------------------
-- IP y dispositivo del pedido (encabezados que entrega PostgREST). Fuera de un pedido HTTP, null.
create function privado.dato_del_pedido(p_encabezado text) returns text
language sql stable set search_path = '' as $$
  select nullif(left(trim(split_part(
    coalesce(nullif(current_setting('request.headers', true), '')::json ->> p_encabezado, ''), ',', 1)), 500), '');
$$;

create function public.otorgar_consentimiento(p_gimnasio uuid, p_tipo public.tipo_consentimiento, p_version text)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_vigente public.consentimiento;
  v_nacimiento date;
  v_tutor timestamptz;
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio), 'NO_ES_MIEMBRO');
  perform privado.exigir_cadena_activa(p_gimnasio);
  perform privado.exigir(p_tipo <> 'autorizacion_tutor', 'TIPO_NO_PERMITIDO');
  perform privado.exigir(p_version is not null and length(trim(p_version)) between 1 and 40, 'VERSION_INVALIDA');

  -- RN-AU-04: un menor necesita la autorización del tutor para el registro nutricional.
  if p_tipo = 'registro_nutricional' then
    select pc.fecha_nacimiento, pc.tutor_autorizado_en into v_nacimiento, v_tutor
      from public.perfil_cadena pc where pc.usuario_id = v_uid and pc.gimnasio_id = p_gimnasio;
    perform privado.exigir(
      v_nacimiento is null or v_tutor is not null or extract(year from age(current_date, v_nacimiento)) >= 18,
      'REQUIERE_AUTORIZACION_TUTOR');
  end if;

  select * into v_vigente from public.consentimiento c
   where c.usuario_id = v_uid and c.gimnasio_id = p_gimnasio and c.tipo = p_tipo and c.retirado_en is null
     for update;
  if found and v_vigente.version_texto = p_version then
    return; -- ya vigente con esta versión
  end if;
  if found then
    update public.consentimiento set retirado_en = now() where id = v_vigente.id; -- versión nueva reemplaza a la anterior
  end if;

  insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto, ip, user_agent)
  values (v_uid, p_gimnasio, p_tipo, trim(p_version),
          privado.dato_del_pedido('x-forwarded-for'), privado.dato_del_pedido('user-agent'));
end;
$$;

-- Retirar siempre se puede (también con la cadena suspendida): es un derecho del titular.
create function public.retirar_consentimiento(p_gimnasio uuid, p_tipo public.tipo_consentimiento)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
begin
  perform privado.exigir(p_tipo not in ('terminos', 'privacidad', 'autorizacion_tutor'), 'NO_SE_PUEDE_RETIRAR');
  update public.consentimiento c set retirado_en = now()
   where c.usuario_id = v_uid and c.gimnasio_id = p_gimnasio and c.tipo = p_tipo and c.retirado_en is null;
end;
$$;

revoke all on function
  public.otorgar_consentimiento(uuid, public.tipo_consentimiento, text),
  public.retirar_consentimiento(uuid, public.tipo_consentimiento),
  privado.dato_del_pedido(text),
  privado.consentimiento_solo_retiro()
from public, anon;
grant execute on function
  public.otorgar_consentimiento(uuid, public.tipo_consentimiento, text),
  public.retirar_consentimiento(uuid, public.tipo_consentimiento)
to authenticated;
