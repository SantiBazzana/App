-- =============================================================================
-- C-07 invitaciones-canje-alta (CRÍTICO, aprobado por el usuario el 2026-12-01)
--
--   D1  Canje en una RPC de la base (no Edge Function), en una sola transacción.
--   D2  Errores devueltos (no lanzados) para que el intento fallido quede registrado.
--   D3  Bloqueo de la fila de la invitación: el último uso lo gana un solo canje.
--   D4  Membresía nueva o reactivada, sede con origen 'invitacion' (socio) o 'asignada' (staff).
--   D5  Límite de 10 canjes fallidos cada 15 minutos por usuario.
--   D6  Canje automático de invitaciones individuales por email verificado.
--   D9  Código de mostrador: socio, usos ilimitados, 15 minutos renovables, se cierra a mano.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Datos
-- -----------------------------------------------------------------------------
alter type public.origen_sede add value if not exists 'invitacion';

-- Usos ilimitados (código de mostrador): usos_max null. Una invitación atada a un email
-- sigue siendo de un uso.
alter table public.invitacion alter column usos_max drop not null;
alter table public.invitacion
  add constraint invitacion_email_un_uso check (email is null or usos_max is not null);

-- Intentos de canje (D5). Nadie la lee ni la escribe directo: solo las RPC (security definer).
create table public.intento_canje (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.perfil (id) on delete cascade,
  exitoso boolean not null,
  creado_en timestamptz not null default now()
);
create index intento_canje_usuario_idx on public.intento_canje (usuario_id, creado_en);
revoke all on public.intento_canje from anon, authenticated;
alter table public.intento_canje enable row level security;
alter table public.intento_canje force row level security;

-- -----------------------------------------------------------------------------
-- 2. Aplicar una invitación ya validada y bloqueada (D4). Devuelve el resultado.
-- -----------------------------------------------------------------------------
create function privado.aplicar_invitacion(p_inv public.invitacion, p_usuario uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_membresia public.membresia;
begin
  select * into v_membresia from public.membresia m
   where m.usuario_id = p_usuario and m.gimnasio_id = p_inv.gimnasio_id and m.rol = p_inv.rol;

  if found and v_membresia.estado = 'activa' then
    return 'YA_ERA_MIEMBRO';
  end if;
  if p_inv.vence_en <= now() then
    return 'INVITACION_VENCIDA';
  end if;
  if p_inv.usos_max is not null and p_inv.usos >= p_inv.usos_max then
    return 'INVITACION_AGOTADA';
  end if;

  if found then
    update public.membresia set estado = 'activa', baja_en = null where id = v_membresia.id;
  else
    insert into public.membresia (usuario_id, gimnasio_id, rol, creada_por)
    values (p_usuario, p_inv.gimnasio_id, p_inv.rol, p_inv.creada_por)
    returning * into v_membresia;
  end if;

  if p_inv.sede_id is not null then
    insert into public.membresia_sede (membresia_id, sede_id, origen)
    values (v_membresia.id, p_inv.sede_id,
            case when p_inv.rol = 'socio' then 'invitacion'::public.origen_sede else 'asignada'::public.origen_sede end)
    on conflict (membresia_id, sede_id) do update set baja_en = null;
  end if;

  update public.invitacion set usos = usos + 1 where id = p_inv.id;
  return 'OK';
end;
$$;
revoke all on function privado.aplicar_invitacion(public.invitacion, uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Canje por código (D1, D2, D3, D5)
-- -----------------------------------------------------------------------------
create function public.canjear_invitacion(p_codigo text, p_slug text)
returns table (resultado text, gimnasio_id uuid, rol public.rol_membresia)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_codigo text := upper(regexp_replace(coalesce(p_codigo, ''), '[[:space:]-]', '', 'g'));
  v_inv public.invitacion;
  v_slug text;
  v_estado public.estado_gimnasio;
  v_email text;
  v_verificado boolean;
  v_resultado text;
begin
  -- Límite de intentos fallidos (D5); limpia los registros de más de un día.
  delete from public.intento_canje ic where ic.usuario_id = v_uid and ic.creado_en < now() - interval '1 day';
  if (select count(*) from public.intento_canje ic
       where ic.usuario_id = v_uid and not ic.exitoso and ic.creado_en > now() - interval '15 minutes') >= 10 then
    raise exception 'DEMASIADOS_INTENTOS' using errcode = 'P0001';
  end if;

  -- Bloquea la fila: dos canjes simultáneos del último uso se serializan (D3).
  select * into v_inv from public.invitacion i where i.codigo = v_codigo for update;
  if found then
    select g.slug, g.estado into v_slug, v_estado from public.gimnasio g where g.id = v_inv.gimnasio_id;
    select u.email, u.email_confirmed_at is not null into v_email, v_verificado from auth.users u where u.id = v_uid;
  end if;

  -- Inexistente, revocada, de otra cadena o atada al email de otra cuenta: el mismo resultado (D2).
  if not found
     or v_inv.revocada_en is not null
     or v_slug is distinct from p_slug
     or (v_inv.email is not null and (not v_verificado or lower(v_email) <> v_inv.email)) then
    v_resultado := 'INVITACION_INEXISTENTE';
  elsif v_estado <> 'activo' then
    v_resultado := 'CADENA_SUSPENDIDA';
  else
    v_resultado := privado.aplicar_invitacion(v_inv, v_uid);
  end if;

  insert into public.intento_canje (usuario_id, exitoso)
  values (v_uid, v_resultado in ('OK', 'YA_ERA_MIEMBRO', 'CADENA_SUSPENDIDA'));

  if v_resultado in ('OK', 'YA_ERA_MIEMBRO') then
    return query select v_resultado, v_inv.gimnasio_id, v_inv.rol;
  else
    return query select v_resultado, null::uuid, null::public.rol_membresia;
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. Canje automático por email verificado (D6). Devuelve cuántas canjeó.
-- -----------------------------------------------------------------------------
create function public.canjear_invitaciones_por_email(p_slug text) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_email text;
  v_inv public.invitacion;
  v_cantidad integer := 0;
begin
  select lower(u.email) into v_email from auth.users u where u.id = v_uid and u.email_confirmed_at is not null;
  if v_email is null then
    return 0;
  end if;

  for v_inv in
    select i.* from public.invitacion i
      join public.gimnasio g on g.id = i.gimnasio_id
     where g.slug = p_slug and g.estado = 'activo'
       and i.email = v_email and i.revocada_en is null and i.vence_en > now()
       and (i.usos_max is null or i.usos < i.usos_max)
     order by i.creado_en
       for update of i skip locked
  loop
    if privado.aplicar_invitacion(v_inv, v_uid) = 'OK' then
      v_cantidad := v_cantidad + 1;
    end if;
  end loop;
  return v_cantidad;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Código de mostrador (D9)
-- -----------------------------------------------------------------------------
create function public.abrir_codigo_mostrador(p_sede uuid)
returns table (id uuid, codigo text, vence_en timestamptz)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_gimnasio uuid := privado.gimnasio_de_sede(p_sede);
  v_codigo text;
begin
  perform privado.exigir_cadena_activa(v_gimnasio);
  perform privado.exigir(
    privado.es_superadmin()
      or privado.alcanza_sede(p_sede, array['jefe_admin', 'admin_sede']::public.rol_membresia[]),
    'SIN_PERMISO');
  perform privado.exigir(
    exists (select 1 from public.sede s where s.id = p_sede and s.estado = 'activa'), 'SEDE_CERRADA');

  v_codigo := privado.nuevo_codigo_invitacion();
  return query
    insert into public.invitacion (gimnasio_id, sede_id, codigo, rol, usos_max, vence_en, creada_por)
    values (v_gimnasio, p_sede, v_codigo, 'socio', null, now() + interval '15 minutes', v_uid)
    returning invitacion.id, invitacion.codigo, invitacion.vence_en;
end;
$$;

create function public.renovar_codigo_mostrador(p_id uuid) returns timestamptz
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_vence timestamptz;
begin
  update public.invitacion i set vence_en = now() + interval '15 minutes'
   where i.id = p_id and i.usos_max is null and i.revocada_en is null
     and (i.creada_por = v_uid or privado.es_superadmin())
  returning i.vence_en into v_vence;
  perform privado.exigir(v_vence is not null, 'CODIGO_NO_ENCONTRADO');
  return v_vence;
end;
$$;

create function public.cerrar_codigo_mostrador(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
begin
  update public.invitacion i set revocada_en = now()
   where i.id = p_id and i.usos_max is null and i.revocada_en is null
     and (i.creada_por = v_uid or privado.es_superadmin());
  -- Cerrar dos veces no es un error: la app puede llamarlo al salir aunque ya esté cerrado.
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. Permisos: solo usuarios con sesión
-- -----------------------------------------------------------------------------
revoke all on function
  public.canjear_invitacion(text, text),
  public.canjear_invitaciones_por_email(text),
  public.abrir_codigo_mostrador(uuid),
  public.renovar_codigo_mostrador(uuid),
  public.cerrar_codigo_mostrador(uuid)
from public, anon;
grant execute on function
  public.canjear_invitacion(text, text),
  public.canjear_invitaciones_por_email(text),
  public.abrir_codigo_mostrador(uuid),
  public.renovar_codigo_mostrador(uuid),
  public.cerrar_codigo_mostrador(uuid)
to authenticated;
