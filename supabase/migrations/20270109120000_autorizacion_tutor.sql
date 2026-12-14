-- =============================================================================
-- C-52 autorizacion-tutor (CRÍTICO, aprobado por el usuario el 2026-12-14), design D1-D8
--
-- Un menor pide la autorización de su tutor por email o en la recepción. Las tres tablas no tienen
-- ningún permiso para anon ni authenticated: todo pasa por funciones.
-- El pedido por email y la respuesta del tutor son solo del servidor: si el socio pudiera crear el
-- pedido, elegiría el token y se autorizaría solo.
-- =============================================================================

create type public.vinculo_tutor as enum ('madre', 'padre', 'tutor');
create type public.via_autorizacion as enum ('email', 'recepcion');

create table public.pedido_autorizacion_tutor (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfil (id) on delete cascade,
  gimnasio_id uuid not null references public.gimnasio (id),
  via public.via_autorizacion not null,
  email text check (email is null or length(email) <= 254),
  -- SHA-256 en hexadecimal del token del enlace (email) o del código (recepción): nunca en claro.
  token_hash text check (token_hash ~ '^[0-9a-f]{64}$'),
  codigo_hash text check (codigo_hash ~ '^[0-9a-f]{64}$'),
  creado_en timestamptz not null default clock_timestamp(),
  vence_en timestamptz not null,
  usado_en timestamptz,
  autorizado boolean,
  anulado_en timestamptz,
  envio_fallido boolean not null default false,
  check ((via = 'email' and token_hash is not null and codigo_hash is null)
      or (via = 'recepcion' and codigo_hash is not null and token_hash is null))
);
create unique index pedido_tutor_token_uq on public.pedido_autorizacion_tutor (token_hash);
create index pedido_tutor_codigo_idx on public.pedido_autorizacion_tutor (codigo_hash) where codigo_hash is not null;
create index pedido_tutor_socio_idx on public.pedido_autorizacion_tutor (usuario_id, gimnasio_id, creado_en);
create index pedido_tutor_gimnasio_idx on public.pedido_autorizacion_tutor (gimnasio_id);

create table public.autorizacion_tutor (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfil (id) on delete cascade,
  gimnasio_id uuid not null references public.gimnasio (id),
  via public.via_autorizacion not null,
  tutor_nombre text not null check (length(trim(tutor_nombre)) between 3 and 120),
  vinculo public.vinculo_tutor not null,
  validada_por uuid references public.perfil (id) on delete set null,
  sede_id uuid references public.sede (id),
  otorgada_en timestamptz not null default clock_timestamp(),
  revocada_en timestamptz,
  revocacion_token_hash text check (revocacion_token_hash ~ '^[0-9a-f]{64}$')
);
create unique index autorizacion_tutor_vigente_uq on public.autorizacion_tutor (usuario_id, gimnasio_id)
  where revocada_en is null;
create unique index autorizacion_tutor_revocacion_uq on public.autorizacion_tutor (revocacion_token_hash);
create index autorizacion_tutor_gimnasio_idx on public.autorizacion_tutor (gimnasio_id);
create index autorizacion_tutor_validada_idx on public.autorizacion_tutor (validada_por);
create index autorizacion_tutor_sede_idx on public.autorizacion_tutor (sede_id);

-- Intentos de cargar un código en la recepción (D4), para frenar a quien prueba códigos.
create table public.intento_codigo_tutor (
  id bigint generated always as identity primary key,
  staff_id uuid not null references public.perfil (id) on delete cascade,
  gimnasio_id uuid not null references public.gimnasio (id),
  exitoso boolean not null,
  creado_en timestamptz not null default clock_timestamp()
);
create index intento_codigo_tutor_idx on public.intento_codigo_tutor (staff_id, creado_en);
create index intento_codigo_tutor_gimnasio_idx on public.intento_codigo_tutor (gimnasio_id);

revoke all on public.pedido_autorizacion_tutor, public.autorizacion_tutor, public.intento_codigo_tutor from anon, authenticated;
alter table public.pedido_autorizacion_tutor enable row level security;
alter table public.pedido_autorizacion_tutor force row level security;
alter table public.autorizacion_tutor enable row level security;
alter table public.autorizacion_tutor force row level security;
alter table public.intento_codigo_tutor enable row level security;
alter table public.intento_codigo_tutor force row level security;

-- -----------------------------------------------------------------------------
-- Fecha de nacimiento fija (D2). Vale para lo que hace el propio usuario; soporte puede corregirla.
-- -----------------------------------------------------------------------------
create function privado.fecha_nacimiento_fija() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') and new.fecha_nacimiento is distinct from old.fecha_nacimiento then
    if old.fecha_nacimiento is not null then
      raise exception 'FECHA_NACIMIENTO_FIJA' using errcode = 'P0001';
    end if;
    if new.fecha_nacimiento > current_date or new.fecha_nacimiento < date '1900-01-01' then
      raise exception 'FECHA_NACIMIENTO_INVALIDA' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function privado.fecha_nacimiento_fija() from public, anon, authenticated;
create trigger perfil_cadena_fecha_fija before update of fecha_nacimiento on public.perfil_cadena
  for each row execute function privado.fecha_nacimiento_fija();

-- Igual que en C-06, y además sin fecha de nacimiento no se activa el registro nutricional.
create or replace function public.otorgar_consentimiento(p_gimnasio uuid, p_tipo public.tipo_consentimiento, p_version text)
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
    perform privado.exigir(v_nacimiento is not null, 'FALTA_FECHA_NACIMIENTO');
    perform privado.exigir(
      v_tutor is not null or extract(year from age(current_date, v_nacimiento)) >= 18,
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

-- -----------------------------------------------------------------------------
-- Ayudas
-- -----------------------------------------------------------------------------
create function privado.sha256_hex(p_texto text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(p_texto, 'sha256'), 'hex');
$$;

create function privado.enmascarar_email(p_email text) returns text
language sql immutable set search_path = '' as $$
  select left(split_part(p_email, '@', 1), 2) || '•••@' || split_part(p_email, '@', 2);
$$;

-- Sin mayúsculas, espacios ni +etiqueta: para reconocer el email de la propia cuenta.
create function privado.email_base(p_email text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(lower(trim(p_email)), '\+[^@]*@', '@');
$$;

-- El socio que puede pedir: socio activo, cadena activa, menor de 18 y sin autorización.
create function privado.exigir_menor_sin_autorizacion(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_nacimiento date;
  v_tutor timestamptz;
begin
  perform privado.exigir(exists (
    select 1 from public.membresia m
     where m.usuario_id = p_usuario and m.gimnasio_id = p_gimnasio and m.rol = 'socio' and m.estado = 'activa'),
    'NO_ES_MIEMBRO');
  perform privado.exigir(privado.gimnasio_activo(p_gimnasio), 'CADENA_SUSPENDIDA');
  -- Bloquea la fila: dos pedidos simultáneos no se saltean el límite.
  select pc.fecha_nacimiento, pc.tutor_autorizado_en into v_nacimiento, v_tutor
    from public.perfil_cadena pc where pc.usuario_id = p_usuario and pc.gimnasio_id = p_gimnasio
     for update;
  perform privado.exigir(v_nacimiento is not null, 'FALTA_FECHA_NACIMIENTO');
  perform privado.exigir(extract(year from age(current_date, v_nacimiento)) < 18, 'NO_ES_MENOR');
  perform privado.exigir(v_tutor is null, 'YA_AUTORIZADO');
end;
$$;

create function privado.autorizar_tutor(
  p_usuario uuid, p_gimnasio uuid, p_via public.via_autorizacion, p_nombre text, p_vinculo public.vinculo_tutor,
  p_version text, p_ip text, p_user_agent text, p_validada_por uuid, p_sede uuid, p_revocacion_hash text
) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.autorizacion_tutor set revocada_en = now()
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio and revocada_en is null;
  insert into public.autorizacion_tutor (usuario_id, gimnasio_id, via, tutor_nombre, vinculo, validada_por, sede_id, revocacion_token_hash)
  values (p_usuario, p_gimnasio, p_via, trim(p_nombre), p_vinculo, p_validada_por, p_sede, p_revocacion_hash);
  update public.consentimiento set retirado_en = now()
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio and tipo = 'autorizacion_tutor' and retirado_en is null;
  insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto, ip, user_agent)
  values (p_usuario, p_gimnasio, 'autorizacion_tutor', trim(p_version), left(p_ip, 100), left(p_user_agent, 500));
  update public.perfil_cadena set tutor_autorizado_en = now()
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  -- Un pedido pendiente por la otra vía ya no hace falta.
  update public.pedido_autorizacion_tutor set anulado_en = now()
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio and usado_en is null and anulado_en is null;
end;
$$;

-- D5: corta la autorización y lo que dependía de ella. No borra comidas.
create function privado.revocar_tutor(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.autorizacion_tutor set revocada_en = now()
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio and revocada_en is null;
  update public.consentimiento set retirado_en = now()
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio and retirado_en is null
     and tipo in ('autorizacion_tutor', 'registro_nutricional', 'fotos_ia');
  update public.perfil_cadena set tutor_autorizado_en = null
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
end;
$$;

revoke all on function privado.sha256_hex(text), privado.enmascarar_email(text), privado.email_base(text),
  privado.exigir_menor_sin_autorizacion(uuid, uuid),
  privado.autorizar_tutor(uuid, uuid, public.via_autorizacion, text, public.vinculo_tutor, text, text, text, uuid, uuid, text),
  privado.revocar_tutor(uuid, uuid)
from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Pedido por email (solo servidor)
-- -----------------------------------------------------------------------------
create function public.pedir_autorizacion_tutor_email(p_usuario uuid, p_gimnasio uuid, p_email text, p_token_hash text)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_propio text;
  v_vence timestamptz := now() + interval '72 hours';
begin
  perform privado.exigir_menor_sin_autorizacion(p_usuario, p_gimnasio);
  select u.email into v_propio from auth.users u where u.id = p_usuario;
  perform privado.exigir(privado.email_base(v_email) is distinct from privado.email_base(v_propio), 'EMAIL_PROPIO');
  perform privado.exigir(v_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' and length(v_email) <= 254, 'EMAIL_INVALIDO');
  perform privado.exigir(coalesce(p_token_hash, '') ~ '^[0-9a-f]{64}$', 'TOKEN_INVALIDO');
  perform privado.exigir(
    (select count(*) from public.pedido_autorizacion_tutor p
      where p.usuario_id = p_usuario and p.gimnasio_id = p_gimnasio and p.via = 'email'
        and not p.envio_fallido and p.creado_en > now() - interval '24 hours') < 3,
    'DEMASIADOS_ENVIOS');

  update public.pedido_autorizacion_tutor set anulado_en = now()
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio and via = 'email' and usado_en is null and anulado_en is null;
  insert into public.pedido_autorizacion_tutor (usuario_id, gimnasio_id, via, email, token_hash, vence_en)
  values (p_usuario, p_gimnasio, 'email', v_email, p_token_hash, v_vence);

  return jsonb_build_object(
    'nombre', (select pc.nombre from public.perfil_cadena pc where pc.usuario_id = p_usuario and pc.gimnasio_id = p_gimnasio),
    'venceEn', v_vence);
end;
$$;

-- El mail no salió: el enlace no queda vivo ni cuenta para el límite.
create function public.anular_pedido_tutor(p_token_hash text) returns void
language sql volatile security definer set search_path = '' as $$
  update public.pedido_autorizacion_tutor set anulado_en = now(), envio_fallido = true
   where token_hash = p_token_hash and usado_en is null;
$$;

-- El pedido de un enlace vivo (o nada: inexistente, vencido, usado y anulado se ven igual).
create function privado.pedido_vivo(p_token_hash text) returns public.pedido_autorizacion_tutor
language sql stable security definer set search_path = '' as $$
  select p.* from public.pedido_autorizacion_tutor p
   where p.token_hash = p_token_hash and p.usado_en is null and p.anulado_en is null and p.vence_en > now()
     and privado.gimnasio_activo(p.gimnasio_id)
     and exists (select 1 from public.membresia m
                  where m.usuario_id = p.usuario_id and m.gimnasio_id = p.gimnasio_id and m.rol = 'socio' and m.estado = 'activa');
$$;
revoke all on function privado.pedido_vivo(text) from public, anon, authenticated;

create function public.ver_pedido_tutor(p_token_hash text)
returns table (nombre text, inicial_apellido text, gimnasio_id uuid)
language sql stable security definer set search_path = '' as $$
  select pc.nombre, upper(left(pc.apellido, 1)), pc.gimnasio_id
    from privado.pedido_vivo(p_token_hash) p
    join public.perfil_cadena pc on pc.usuario_id = p.usuario_id and pc.gimnasio_id = p.gimnasio_id;
$$;

create function public.responder_pedido_tutor(
  p_token_hash text, p_autoriza boolean, p_nombre text, p_vinculo text, p_declara boolean,
  p_version text, p_revocacion_hash text, p_ip text, p_user_agent text
) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_p public.pedido_autorizacion_tutor;
  v_nombre text;
begin
  -- Bloquea la fila: dos respuestas simultáneas se serializan.
  perform 1 from public.pedido_autorizacion_tutor where token_hash = p_token_hash for update;
  v_p := privado.pedido_vivo(p_token_hash);
  if v_p.id is null then
    return jsonb_build_object('resultado', 'ENLACE_INVALIDO');
  end if;

  if not coalesce(p_autoriza, false) then
    update public.pedido_autorizacion_tutor set usado_en = now(), autorizado = false where id = v_p.id;
    return jsonb_build_object('resultado', 'RECHAZADO');
  end if;
  if not coalesce(p_declara, false) then
    return jsonb_build_object('resultado', 'FALTA_DECLARACION');
  end if;
  if length(trim(coalesce(p_nombre, ''))) not between 3 and 120
     or coalesce(p_vinculo, '') not in ('madre', 'padre', 'tutor')
     or length(trim(coalesce(p_version, ''))) not between 1 and 40
     or coalesce(p_revocacion_hash, '') !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('resultado', 'DATOS_INVALIDOS');
  end if;

  update public.pedido_autorizacion_tutor set usado_en = now(), autorizado = true where id = v_p.id;
  perform privado.autorizar_tutor(v_p.usuario_id, v_p.gimnasio_id, 'email', p_nombre, p_vinculo::public.vinculo_tutor,
                                  p_version, p_ip, p_user_agent, null, null, p_revocacion_hash);
  select pc.nombre into v_nombre from public.perfil_cadena pc
   where pc.usuario_id = v_p.usuario_id and pc.gimnasio_id = v_p.gimnasio_id;
  return jsonb_build_object('resultado', 'AUTORIZADO', 'nombre', v_nombre, 'gimnasioId', v_p.gimnasio_id, 'email', v_p.email);
end;
$$;

create function public.ver_autorizacion_tutor(p_revocacion_hash text)
returns table (nombre text, gimnasio_id uuid)
language sql stable security definer set search_path = '' as $$
  select pc.nombre, a.gimnasio_id
    from public.autorizacion_tutor a
    join public.perfil_cadena pc on pc.usuario_id = a.usuario_id and pc.gimnasio_id = a.gimnasio_id
   where a.revocacion_token_hash = p_revocacion_hash and a.revocada_en is null;
$$;

create function public.revocar_por_tutor(p_revocacion_hash text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_a public.autorizacion_tutor;
begin
  select * into v_a from public.autorizacion_tutor a
   where a.revocacion_token_hash = p_revocacion_hash and a.revocada_en is null for update;
  if not found then
    return false;
  end if;
  perform privado.revocar_tutor(v_a.usuario_id, v_a.gimnasio_id);
  return true;
end;
$$;

-- -----------------------------------------------------------------------------
-- El socio: estado de su pedido y código de recepción
-- -----------------------------------------------------------------------------
create function public.mi_autorizacion_tutor(p_gimnasio uuid)
returns table (estado text, email_enmascarado text, vence_en timestamptz, envios_restantes integer)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_p public.pedido_autorizacion_tutor;
  v_estado text := 'sin_pedido';
begin
  select * into v_p from public.pedido_autorizacion_tutor p
   where p.usuario_id = v_uid and p.gimnasio_id = p_gimnasio and p.via = 'email' and not p.envio_fallido
   order by p.creado_en desc limit 1;
  if exists (select 1 from public.autorizacion_tutor a
              where a.usuario_id = v_uid and a.gimnasio_id = p_gimnasio and a.revocada_en is null) then
    v_estado := 'autorizada';
  elsif v_p.id is not null and v_p.autorizado is false then
    v_estado := 'rechazada';
  elsif v_p.id is not null and v_p.usado_en is null and v_p.anulado_en is null then
    v_estado := case when v_p.vence_en > now() then 'pendiente' else 'vencida' end;
  end if;

  return query select
    v_estado,
    case when v_estado = 'pendiente' then privado.enmascarar_email(v_p.email) end,
    case when v_estado = 'pendiente' then v_p.vence_en end,
    greatest(3 - (select count(*)::int from public.pedido_autorizacion_tutor p
                   where p.usuario_id = v_uid and p.gimnasio_id = p_gimnasio and p.via = 'email'
                     and not p.envio_fallido and p.creado_en > now() - interval '24 hours'), 0);
end;
$$;

create function public.pedir_codigo_tutor(p_gimnasio uuid)
returns table (codigo text, vence_en timestamptz)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  -- Mismo alfabeto que las invitaciones: sin letras ni números que se confundan.
  v_alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_codigo text;
  v_vence timestamptz := now() + interval '30 minutes';
begin
  perform privado.exigir_menor_sin_autorizacion(v_uid, p_gimnasio);
  delete from public.pedido_autorizacion_tutor p
   where p.usuario_id = v_uid and p.gimnasio_id = p_gimnasio and p.via = 'recepcion' and p.usado_en is null;
  loop
    v_bytes := extensions.gen_random_bytes(8);
    v_codigo := '';
    for i in 0..7 loop
      v_codigo := v_codigo || substr(v_alfabeto, (get_byte(v_bytes, i) % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.pedido_autorizacion_tutor p
                           where p.codigo_hash = privado.sha256_hex(v_codigo) and p.usado_en is null and p.vence_en > now());
  end loop;
  insert into public.pedido_autorizacion_tutor (usuario_id, gimnasio_id, via, codigo_hash, vence_en)
  values (v_uid, p_gimnasio, 'recepcion', privado.sha256_hex(v_codigo), v_vence);
  return query select v_codigo, v_vence;
end;
$$;

-- -----------------------------------------------------------------------------
-- Recepción y ficha del socio (D6): Jefe de Administradores o admin de una sede del socio.
-- -----------------------------------------------------------------------------
-- La sede del socio desde la que quien llama puede actuar; null si no puede.
create function privado.sede_para_autorizar(p_gimnasio uuid, p_socio uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select ms.sede_id
    from public.membresia m
    join public.membresia_sede ms on ms.membresia_id = m.id and ms.baja_en is null
   where m.usuario_id = p_socio and m.gimnasio_id = p_gimnasio and m.rol = 'socio' and m.estado = 'activa'
     and privado.alcanza_sede(ms.sede_id, array['admin_sede', 'jefe_admin']::public.rol_membresia[])
   order by ms.sede_id
   limit 1;
$$;

create function privado.es_admin_de(p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select privado.es_miembro(p_gimnasio, array['jefe_admin']::public.rol_membresia[])
      or exists (select 1 from public.sede s
                  where s.gimnasio_id = p_gimnasio
                    and privado.alcanza_sede(s.id, array['admin_sede']::public.rol_membresia[]));
$$;
revoke all on function privado.sede_para_autorizar(uuid, uuid), privado.es_admin_de(uuid) from public, anon, authenticated;

-- El pedido de un código cargado en la recepción. Cuenta los intentos y frena a los 10 fallidos en 15 minutos.
-- `resultado` es OK, SIN_PERMISO, DEMASIADOS_INTENTOS o CODIGO_INVALIDO (el mismo para todo lo demás).
create function privado.buscar_codigo_tutor(p_gimnasio uuid, p_codigo text,
  out resultado text, out pedido uuid, out socio uuid, out sede uuid)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_codigo text := upper(regexp_replace(coalesce(p_codigo, ''), '[[:space:]-]', '', 'g'));
begin
  if not privado.es_admin_de(p_gimnasio) or not privado.gimnasio_activo(p_gimnasio) then
    resultado := 'SIN_PERMISO';
    return;
  end if;
  delete from public.intento_codigo_tutor i where i.staff_id = v_uid and i.creado_en < now() - interval '1 day';
  if (select count(*) from public.intento_codigo_tutor i
       where i.staff_id = v_uid and not i.exitoso and i.creado_en > now() - interval '15 minutes') >= 10 then
    resultado := 'DEMASIADOS_INTENTOS';
    return;
  end if;

  select p.id, p.usuario_id into pedido, socio from public.pedido_autorizacion_tutor p
   where p.gimnasio_id = p_gimnasio and p.via = 'recepcion' and p.codigo_hash = privado.sha256_hex(v_codigo)
     and p.usado_en is null and p.anulado_en is null and p.vence_en > now()
     for update;
  if socio is not null then
    sede := privado.sede_para_autorizar(p_gimnasio, socio);
  end if;
  resultado := case when sede is null then 'CODIGO_INVALIDO' else 'OK' end;
  insert into public.intento_codigo_tutor (staff_id, gimnasio_id, exitoso) values (v_uid, p_gimnasio, resultado = 'OK');
end;
$$;
revoke all on function privado.buscar_codigo_tutor(uuid, text) from public, anon, authenticated;

create function public.ver_codigo_tutor(p_gimnasio uuid, p_codigo text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v record;
begin
  select * into v from privado.buscar_codigo_tutor(p_gimnasio, p_codigo);
  if v.resultado <> 'OK' then
    return jsonb_build_object('resultado', v.resultado);
  end if;
  return (
    select jsonb_build_object(
             'resultado', 'OK', 'nombre', pc.nombre, 'apellido', pc.apellido, 'fechaNacimiento', pc.fecha_nacimiento,
             'sedes', coalesce((select jsonb_agg(s.nombre order by s.nombre)
                                  from public.membresia m
                                  join public.membresia_sede ms on ms.membresia_id = m.id and ms.baja_en is null
                                  join public.sede s on s.id = ms.sede_id
                                 where m.usuario_id = v.socio and m.gimnasio_id = p_gimnasio), '[]'::jsonb))
      from public.perfil_cadena pc where pc.usuario_id = v.socio and pc.gimnasio_id = p_gimnasio);
end;
$$;

create function public.confirmar_codigo_tutor(
  p_gimnasio uuid, p_codigo text, p_nombre text, p_vinculo text, p_declara boolean, p_version text
) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v record;
begin
  select * into v from privado.buscar_codigo_tutor(p_gimnasio, p_codigo);
  if v.resultado <> 'OK' then
    return jsonb_build_object('resultado', v.resultado);
  end if;
  if not coalesce(p_declara, false) then
    return jsonb_build_object('resultado', 'FALTA_DECLARACION');
  end if;
  if length(trim(coalesce(p_nombre, ''))) not between 3 and 120
     or coalesce(p_vinculo, '') not in ('madre', 'padre', 'tutor')
     or length(trim(coalesce(p_version, ''))) not between 1 and 40 then
    return jsonb_build_object('resultado', 'DATOS_INVALIDOS');
  end if;
  update public.pedido_autorizacion_tutor set usado_en = now(), autorizado = true where id = v.pedido;
  perform privado.autorizar_tutor(v.socio, p_gimnasio, 'recepcion', p_nombre, p_vinculo::public.vinculo_tutor, p_version,
                                  privado.dato_del_pedido('x-forwarded-for'), privado.dato_del_pedido('user-agent'),
                                  (select auth.uid()), v.sede, null);
  return jsonb_build_object('resultado', 'OK');
end;
$$;

create function public.autorizacion_tutor_de_socio(p_gimnasio uuid, p_socio uuid)
returns table (tutor_nombre text, vinculo public.vinculo_tutor, via public.via_autorizacion, sede text,
               otorgada_en timestamptz, vigente boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.usuario_actual();
  perform privado.exigir(privado.sede_para_autorizar(p_gimnasio, p_socio) is not null, 'SIN_PERMISO');
  return query
    select a.tutor_nombre, a.vinculo, a.via, s.nombre, a.otorgada_en, a.revocada_en is null
      from public.autorizacion_tutor a left join public.sede s on s.id = a.sede_id
     where a.gimnasio_id = p_gimnasio and a.usuario_id = p_socio
     order by a.otorgada_en desc limit 1;
end;
$$;

-- Para la lista de Socios: a quiénes de su alcance se les puede ver y revocar la autorización.
create function public.socios_autorizados_por_tutor(p_gimnasio uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select distinct a.usuario_id from public.autorizacion_tutor a
   where a.gimnasio_id = p_gimnasio and a.revocada_en is null
     and privado.sede_para_autorizar(p_gimnasio, a.usuario_id) is not null;
$$;

create function public.revocar_autorizacion_tutor(p_gimnasio uuid, p_socio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.usuario_actual();
  perform privado.exigir(privado.sede_para_autorizar(p_gimnasio, p_socio) is not null, 'SIN_PERMISO');
  perform privado.exigir(exists (select 1 from public.autorizacion_tutor a
    where a.gimnasio_id = p_gimnasio and a.usuario_id = p_socio and a.revocada_en is null), 'SIN_AUTORIZACION');
  perform privado.revocar_tutor(p_socio, p_gimnasio);
end;
$$;

revoke all on function
  public.pedir_autorizacion_tutor_email(uuid, uuid, text, text), public.anular_pedido_tutor(text),
  public.ver_pedido_tutor(text), public.responder_pedido_tutor(text, boolean, text, text, boolean, text, text, text, text),
  public.ver_autorizacion_tutor(text), public.revocar_por_tutor(text)
from public, anon, authenticated;
grant execute on function
  public.pedir_autorizacion_tutor_email(uuid, uuid, text, text), public.anular_pedido_tutor(text),
  public.ver_pedido_tutor(text), public.responder_pedido_tutor(text, boolean, text, text, boolean, text, text, text, text),
  public.ver_autorizacion_tutor(text), public.revocar_por_tutor(text)
to service_role;

revoke all on function
  public.mi_autorizacion_tutor(uuid), public.pedir_codigo_tutor(uuid), public.ver_codigo_tutor(uuid, text),
  public.confirmar_codigo_tutor(uuid, text, text, text, boolean, text),
  public.autorizacion_tutor_de_socio(uuid, uuid), public.revocar_autorizacion_tutor(uuid, uuid),
  public.socios_autorizados_por_tutor(uuid)
from public, anon;
grant execute on function
  public.mi_autorizacion_tutor(uuid), public.pedir_codigo_tutor(uuid), public.ver_codigo_tutor(uuid, text),
  public.confirmar_codigo_tutor(uuid, text, text, text, boolean, text),
  public.autorizacion_tutor_de_socio(uuid, uuid), public.revocar_autorizacion_tutor(uuid, uuid),
  public.socios_autorizados_por_tutor(uuid)
to authenticated;

-- -----------------------------------------------------------------------------
-- Retención (D3): a los 30 días de vencido, el pedido pierde el email del tutor.
-- -----------------------------------------------------------------------------
create function privado.limpiar_pedidos_tutor() returns void
language sql volatile security definer set search_path = '' as $$
  update public.pedido_autorizacion_tutor set email = null
   where email is not null and vence_en < now() - interval '30 days';
$$;
revoke all on function privado.limpiar_pedidos_tutor() from public, anon, authenticated;
select cron.schedule('limpiar-pedidos-tutor', '30 4 * * *', 'select privado.limpiar_pedidos_tutor()');

-- -----------------------------------------------------------------------------
-- Datos del titular: se exportan (sin hashes ni el email completo) y se borran.
-- -----------------------------------------------------------------------------
create or replace function public.exportar_datos_titular(p_usuario uuid, p_gimnasio uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_tablas constant text[][] := array[
    ['perfil_cadena', 'select * from public.perfil_cadena where usuario_id = $1 and gimnasio_id = $2'],
    ['membresias', 'select * from public.membresia where usuario_id = $1 and gimnasio_id = $2 order by alta_en'],
    ['consentimientos', 'select * from public.consentimiento where usuario_id = $1 and gimnasio_id = $2 order by otorgado_en'],
    ['entrenamientos', 'select * from public.entrenamiento where usuario_id = $1 and gimnasio_id = $2 order by inicio'],
    ['ejercicios_de_entrenamiento',
     'select ee.* from public.ejercicio_de_entrenamiento ee join public.entrenamiento e on e.id = ee.entrenamiento_id
       where e.usuario_id = $1 and e.gimnasio_id = $2 order by e.inicio, ee.orden'],
    ['series',
     'select s.* from public.serie_registrada s join public.ejercicio_de_entrenamiento ee on ee.id = s.ejercicio_entrenamiento_id
       join public.entrenamiento e on e.id = ee.entrenamiento_id
       where e.usuario_id = $1 and e.gimnasio_id = $2 order by e.inicio, ee.orden, s.numero'],
    ['comentarios',
     'select c.* from public.comentario c join public.entrenamiento e on e.id = c.entrenamiento_id
       where e.usuario_id = $1 and e.gimnasio_id = $2 order by c.creado_en'],
    ['records', 'select * from public.record_personal where usuario_id = $1 and gimnasio_id = $2 order by logrado_en'],
    ['rutinas', 'select * from public.rutina where usuario_id = $1 and gimnasio_id = $2 order by creado_en'],
    ['ejercicios_de_rutina',
     'select er.* from public.ejercicio_de_rutina er join public.rutina r on r.id = er.rutina_id
       where r.usuario_id = $1 and r.gimnasio_id = $2'],
    ['carpetas_rutina', 'select * from public.carpeta_rutina where usuario_id = $1 and gimnasio_id = $2'],
    ['ejercicios', 'select * from public.ejercicio where usuario_id = $1 and gimnasio_id = $2'],
    ['asignaciones_rutina', 'select * from public.asignacion_rutina where socio_id = $1 and gimnasio_id = $2'],
    ['metas_nutricionales', 'select * from public.meta_nutricional where usuario_id = $1 and gimnasio_id = $2 order by vigente_desde'],
    ['comidas', 'select * from public.registro_comida where usuario_id = $1 and gimnasio_id = $2 order by fecha_local, momento'],
    ['items_comida',
     'select i.* from public.item_registro_comida i join public.registro_comida r on r.id = i.registro_id
       where r.usuario_id = $1 and r.gimnasio_id = $2 order by r.fecha_local, r.momento, i.creado_en'],
    ['registros_agua', 'select * from public.registro_agua where usuario_id = $1 and gimnasio_id = $2 order by fecha_local'],
    ['alimentos', 'select * from public.alimento where usuario_id = $1 and gimnasio_id = $2'],
    ['porciones_alimento',
     'select p.* from public.porcion_alimento p join public.alimento a on a.id = p.alimento_id
       where a.usuario_id = $1 and a.gimnasio_id = $2'],
    ['recetas', 'select * from public.receta where usuario_id = $1 and gimnasio_id = $2'],
    ['ingredientes_receta',
     'select ir.* from public.ingrediente_receta ir join public.receta r on r.id = ir.receta_id
       where r.usuario_id = $1 and r.gimnasio_id = $2'],
    ['comidas_guardadas', 'select * from public.comida_guardada where usuario_id = $1 and gimnasio_id = $2'],
    ['favoritos_nutricion', 'select * from public.favorito_nutricion where usuario_id = $1 and gimnasio_id = $2'],
    ['participaciones_desafio',
     'select p.*, d.titulo as desafio from public.participacion_desafio p join public.desafio d on d.id = p.desafio_id
       where p.usuario_id = $1 and p.gimnasio_id = $2 order by p.creado_en'],
    ['logros', 'select * from public.logro_usuario where usuario_id = $1 and gimnasio_id = $2 order by obtenido_en'],
    ['preferencias_notificacion', 'select * from public.preferencia_notificacion where usuario_id = $1 and gimnasio_id = $2'],
    ['dispositivos_push', 'select id, usuario_id, gimnasio_id, plataforma, creado_en, ultimo_uso from public.dispositivo_push where usuario_id = $1 and gimnasio_id = $2'],
    ['notificaciones', 'select * from public.notificacion where usuario_id = $1 and gimnasio_id = $2 order by creada_en'],
    ['fotos_comida', 'select * from public.foto_comida where usuario_id = $1 and gimnasio_id = $2 order by creado_en'],
    ['analisis_ia', 'select * from public.analisis_ia where usuario_id = $1 and gimnasio_id = $2 order by creado_en'],
    ['pedidos_autorizacion_tutor',
     'select id, via, privado.enmascarar_email(email) as email, creado_en, vence_en, usado_en, autorizado
        from public.pedido_autorizacion_tutor where usuario_id = $1 and gimnasio_id = $2 order by creado_en'],
    ['autorizaciones_tutor',
     'select id, via, tutor_nombre, vinculo, otorgada_en, revocada_en
        from public.autorizacion_tutor where usuario_id = $1 and gimnasio_id = $2 order by otorgada_en']
  ];
  v_resultado jsonb;
begin
  v_resultado := jsonb_build_object(
    'version', 1,
    'exportado_en', now(),
    'cadena', (select jsonb_build_object('id', g.id, 'nombre', g.nombre) from public.gimnasio g where g.id = p_gimnasio));
  for i in 1 .. array_length(v_tablas, 1) loop
    v_resultado := v_resultado || jsonb_build_object(v_tablas[i][1], privado.filas_json(v_tablas[i][2], p_usuario, p_gimnasio));
  end loop;
  return v_resultado;
end;
$$;

create or replace function public.borrar_datos_titular(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir(not (public.resumen_borrado_titular(p_usuario, p_gimnasio) ->> 'personal')::boolean,
                         'ROL_DE_PERSONAL');
  perform set_config('app.borrando_titular', 'on', true);

  -- Fotos de comida (sus análisis se van con ellas); los archivos los borra la Edge Function antes.
  delete from public.foto_comida where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from privado.consumo_ia where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  -- Nutrición (los ítems se van con su comida).
  delete from public.registro_comida where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.registro_agua where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.meta_nutricional where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.comida_guardada where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.favorito_nutricion where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  -- Recetas antes que alimentos (los ingredientes apuntan a los alimentos). Nadie más puede usarlos.
  delete from public.receta where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.alimento where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  -- Entrenamiento (ejercicios, series, récords y comentarios se van con el entrenamiento).
  delete from public.participacion_desafio where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.logro_usuario where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.record_personal where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.entrenamiento where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.asignacion_rutina where socio_id = p_usuario and gimnasio_id = p_gimnasio;
  -- Una rutina ajena copiada de una suya queda, sin el vínculo al original.
  update public.rutina set origen_rutina_id = null
   where origen_rutina_id in (select id from public.rutina where usuario_id = p_usuario and gimnasio_id = p_gimnasio)
     and usuario_id is distinct from p_usuario;
  delete from public.rutina where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.carpeta_rutina where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.ejercicio where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  -- Identidad en la cadena (las sedes se van con la membresía).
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
