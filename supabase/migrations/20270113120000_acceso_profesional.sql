-- =============================================================================
-- C-33 invitar-profesional-externo (CRÍTICO, aprobado por el usuario el 2026-12-15), design D1-D14
--
-- El socio invita por email a un profesional con alcance, historial y vigencia explícitos. El
-- profesional entra con un código por email (la identidad la crea el servidor) y lee por RPC
-- `security definer` con la respuesta ya filtrada: las tablas personales siguen siendo solo del
-- titular (D1). Cada solicitud vuelve a verificar acceso, consentimientos, tutor y membresías (D6).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tablas (D4)
-- -----------------------------------------------------------------------------
create table public.invitacion_profesional (
  id uuid primary key default gen_random_uuid(),
  socio_id uuid not null references public.perfil (id) on delete cascade,
  gimnasio_id uuid not null references public.gimnasio (id),
  email text not null check (email = lower(email) and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  -- SHA-256 en hexadecimal del token: nunca en claro.
  token_hash text not null check (token_hash ~ '^[0-9a-f]{64}$'),
  secciones text[] not null check (
    cardinality(secciones) >= 1
    and secciones <@ array['comidas', 'fotos', 'peso', 'entrenamientos', 'medidas', 'fotos_progreso']
    and (not ('fotos' = any (secciones)) or 'comidas' = any (secciones))),
  historial_desde date not null check (historial_desde >= date '2000-01-01'),
  puede_editar_metas boolean not null default false,
  dias integer not null check (dias in (30, 90, 180)),
  vence_en timestamptz not null,
  enviada_en timestamptz,
  aceptada_en timestamptz,
  revocada_en timestamptz,
  creada_en timestamptz not null default clock_timestamp()
);
create unique index invitacion_profesional_token_uq on public.invitacion_profesional (token_hash);
create unique index invitacion_profesional_pendiente_uq on public.invitacion_profesional (socio_id, gimnasio_id, email)
  where aceptada_en is null and revocada_en is null;
create index invitacion_profesional_gimnasio_idx on public.invitacion_profesional (gimnasio_id);
create index invitacion_profesional_email_idx on public.invitacion_profesional (email);

create table public.acceso_profesional (
  id uuid primary key default gen_random_uuid(),
  socio_id uuid not null references public.perfil (id) on delete cascade,
  gimnasio_id uuid not null references public.gimnasio (id),
  profesional_id uuid not null references public.perfil (id) on delete cascade,
  invitacion_id uuid references public.invitacion_profesional (id) on delete set null,
  secciones text[] not null check (
    cardinality(secciones) >= 1
    and secciones <@ array['comidas', 'fotos', 'peso', 'entrenamientos', 'medidas', 'fotos_progreso']
    and (not ('fotos' = any (secciones)) or 'comidas' = any (secciones))),
  historial_desde date not null check (historial_desde >= date '2000-01-01'),
  puede_editar_metas boolean not null default false,
  -- RN-NU-08: momento en que este profesional habilitó "bajar grasa" a un menor. Solo lo escribe la RPC.
  deficit_habilitado_en timestamptz,
  vence_en timestamptz not null,
  revocado_en timestamptz,
  accesos integer not null default 0 check (accesos >= 0),
  ultimo_acceso_en timestamptz,
  creado_en timestamptz not null default clock_timestamp(),
  check (deficit_habilitado_en is null or puede_editar_metas)
);
create unique index acceso_profesional_vigente_uq on public.acceso_profesional (socio_id, gimnasio_id, profesional_id)
  where revocado_en is null;
create index acceso_profesional_profesional_idx on public.acceso_profesional (profesional_id, gimnasio_id);
create index acceso_profesional_gimnasio_idx on public.acceso_profesional (gimnasio_id);
create index acceso_profesional_invitacion_idx on public.acceso_profesional (invitacion_id) where invitacion_id is not null;

revoke all on public.invitacion_profesional, public.acceso_profesional from anon, authenticated;
alter table public.invitacion_profesional enable row level security;
alter table public.invitacion_profesional force row level security;
alter table public.acceso_profesional enable row level security;
alter table public.acceso_profesional force row level security;
-- Solo lectura del socio y sin el hash: invitar, aceptar y cortar van por función. Ni el gimnasio ni el
-- superadmin ni el profesional leen estas tablas (el profesional pasa por las RPC de abajo).
grant select (id, socio_id, gimnasio_id, email, secciones, historial_desde, puede_editar_metas, dias, vence_en,
              enviada_en, aceptada_en, revocada_en, creada_en)
  on public.invitacion_profesional to authenticated;
grant select on public.acceso_profesional to authenticated;
create policy invitacion_profesional_propia on public.invitacion_profesional for select to authenticated
  using (socio_id = (select auth.uid()));
create policy acceso_profesional_propio on public.acceso_profesional for select to authenticated
  using (socio_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- 2. Auxiliares (D6)
-- -----------------------------------------------------------------------------
create function privado.sha256_hex_profesional(p text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(p, 'sha256'), 'hex')
$$;

create function privado.email_de(p_usuario uuid) returns text
language sql stable security definer set search_path = '' as $$
  select lower(u.email) from auth.users u where u.id = p_usuario and u.email_confirmed_at is not null
$$;

create function privado.es_menor(p_usuario uuid, p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select extract(year from age(current_date, pc.fecha_nacimiento)) < 18
                     from public.perfil_cadena pc
                    where pc.usuario_id = p_usuario and pc.gimnasio_id = p_gimnasio and pc.fecha_nacimiento is not null), false)
$$;

-- Un acceso sirve solo si, en este momento, se cumple todo lo que lo habilita (design D6).
create function privado.acceso_valido(a public.acceso_profesional) returns boolean
language sql stable security definer set search_path = '' as $$
  select a.revocado_en is null and a.vence_en > now()
     and privado.tiene_consentimiento(a.socio_id, a.gimnasio_id, 'compartir_profesional')
     and not privado.enlace_bloqueado_por_edad(a.socio_id, a.gimnasio_id)
     and exists (select 1 from public.membresia m
                  where m.usuario_id = a.socio_id and m.gimnasio_id = a.gimnasio_id and m.rol = 'socio' and m.estado = 'activa')
     and exists (select 1 from public.membresia m
                  where m.usuario_id = a.profesional_id and m.gimnasio_id = a.gimnasio_id and m.rol = 'profesional' and m.estado = 'activa')
     and exists (select 1 from public.gimnasio g where g.id = a.gimnasio_id and g.estado <> 'baja')
$$;

-- El acceso del profesional logueado, o null si no es suyo, no existe o no sirve.
create function privado.acceso_del_profesional(p_acceso uuid) returns public.acceso_profesional
language plpgsql stable security definer set search_path = '' as $$
declare
  a public.acceso_profesional;
begin
  select * into a from public.acceso_profesional x where x.id = p_acceso and x.profesional_id = (select auth.uid());
  if found and privado.acceso_valido(a) then
    return a;
  end if;
  return null;
end;
$$;

create function privado.validar_secciones_profesional(p_socio uuid, p_gimnasio uuid, p_secciones text[]) returns text[]
language plpgsql stable security definer set search_path = '' as $$
declare
  v_s text[];
begin
  select coalesce(array_agg(distinct s order by s), '{}') into v_s from unnest(p_secciones) s;
  perform privado.exigir(
    cardinality(v_s) >= 1
    and v_s <@ array['comidas', 'fotos', 'peso', 'entrenamientos', 'medidas', 'fotos_progreso']
    and (not ('fotos' = any (v_s)) or 'comidas' = any (v_s))
    -- Un menor nunca comparte fotos de progreso (C-34: solo mayores de 18).
    and (not ('fotos_progreso' = any (v_s)) or not privado.es_menor(p_socio, p_gimnasio)), 'SECCIONES_INVALIDAS');
  perform privado.exigir(
    not (v_s && array['medidas', 'fotos_progreso']) or privado.tiene_consentimiento(p_socio, p_gimnasio, 'medidas_corporales'),
    'SIN_CONSENTIMIENTO');
  return v_s;
end;
$$;

create function privado.deficit_habilitado(p_usuario uuid, p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.acceso_profesional a
                  where a.socio_id = p_usuario and a.gimnasio_id = p_gimnasio
                    and a.puede_editar_metas and a.deficit_habilitado_en is not null
                    and privado.acceso_valido(a))
$$;

create function privado.revocar_accesos_profesionales(p_usuario uuid, p_gimnasio uuid) returns void
language sql volatile security definer set search_path = '' as $$
  update public.acceso_profesional set revocado_en = now(), deficit_habilitado_en = null
   where socio_id = p_usuario and gimnasio_id = p_gimnasio and revocado_en is null;
  update public.invitacion_profesional set revocada_en = now()
   where socio_id = p_usuario and gimnasio_id = p_gimnasio and aceptada_en is null and revocada_en is null;
$$;

revoke all on function privado.sha256_hex_profesional(text), privado.email_de(uuid), privado.es_menor(uuid, uuid),
  privado.acceso_valido(public.acceso_profesional), privado.acceso_del_profesional(uuid),
  privado.validar_secciones_profesional(uuid, uuid, text[]), privado.deficit_habilitado(uuid, uuid),
  privado.revocar_accesos_profesionales(uuid, uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Invitar, reenviar, cancelar (D2, D3, D10, D11, D12)
-- -----------------------------------------------------------------------------
create function public.invitar_profesional(
  p_gimnasio uuid, p_email text, p_secciones text[], p_historial_desde date, p_puede_editar_metas boolean, p_dias integer
) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_email text := lower(trim(p_email));
  v_secciones text[];
  v_token text;
  v_vence timestamptz := now() + interval '7 days';
  v_id uuid;
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[]), 'NO_ES_MIEMBRO');
  perform privado.exigir(privado.gimnasio_activo(p_gimnasio), 'CADENA_SUSPENDIDA');
  perform privado.exigir(privado.tiene_consentimiento(v_uid, p_gimnasio, 'compartir_profesional'), 'SIN_CONSENTIMIENTO');
  perform privado.exigir(
    exists (select 1 from public.perfil_cadena pc
             where pc.usuario_id = v_uid and pc.gimnasio_id = p_gimnasio and pc.fecha_nacimiento is not null),
    'FALTA_FECHA_NACIMIENTO');
  perform privado.exigir(not privado.enlace_bloqueado_por_edad(v_uid, p_gimnasio), 'REQUIERE_AUTORIZACION_TUTOR');

  perform privado.exigir(v_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' and length(v_email) <= 254, 'EMAIL_INVALIDO');
  perform privado.exigir(v_email is distinct from privado.email_de(v_uid), 'EMAIL_PROPIO');
  perform privado.exigir(p_dias in (30, 90, 180), 'DURACION_INVALIDA');
  perform privado.exigir(p_historial_desde is not null and p_historial_desde >= date '2000-01-01'
                         and p_historial_desde <= privado.dia_cadena(p_gimnasio), 'HISTORIAL_INVALIDO');
  v_secciones := privado.validar_secciones_profesional(v_uid, p_gimnasio, p_secciones);

  -- Dos pedidos simultáneos no se saltean el tope.
  perform pg_advisory_xact_lock(hashtextextended(concat_ws('|', 'profesional', v_uid, p_gimnasio), 0));
  update public.invitacion_profesional set revocada_en = now()
   where socio_id = v_uid and gimnasio_id = p_gimnasio and aceptada_en is null and revocada_en is null and vence_en <= now();
  perform privado.exigir(
    (select count(*) from public.invitacion_profesional i
      where i.socio_id = v_uid and i.creada_en > now() - interval '1 day') < 10, 'DEMASIADAS_INVITACIONES');
  perform privado.exigir(
    not exists (select 1 from public.acceso_profesional a
                  where a.socio_id = v_uid and a.gimnasio_id = p_gimnasio and a.revocado_en is null and a.vence_en > now()
                    and privado.email_de(a.profesional_id) = v_email), 'PROFESIONAL_YA_TIENE_ACCESO');
  perform privado.exigir(
    not exists (select 1 from public.invitacion_profesional i
                 where i.socio_id = v_uid and i.gimnasio_id = p_gimnasio and i.email = v_email
                   and i.aceptada_en is null and i.revocada_en is null), 'INVITACION_PENDIENTE');
  perform privado.exigir(
    (select count(*) from public.acceso_profesional a
      where a.socio_id = v_uid and a.gimnasio_id = p_gimnasio and a.revocado_en is null and a.vence_en > now())
    + (select count(*) from public.invitacion_profesional i
        where i.socio_id = v_uid and i.gimnasio_id = p_gimnasio and i.aceptada_en is null and i.revocada_en is null) < 3,
    'DEMASIADOS_PROFESIONALES');

  -- 32 bytes en base64url, sin relleno.
  v_token := rtrim(translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'), '=');
  insert into public.invitacion_profesional (socio_id, gimnasio_id, email, token_hash, secciones, historial_desde,
                                             puede_editar_metas, dias, vence_en)
  values (v_uid, p_gimnasio, v_email, privado.sha256_hex_profesional(v_token), v_secciones, p_historial_desde,
          coalesce(p_puede_editar_metas, false), p_dias, v_vence)
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'token', v_token, 'venceEn', v_vence, 'email', v_email);
end;
$$;

create function public.reenviar_invitacion_profesional(p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_i public.invitacion_profesional;
  v_token text;
  v_vence timestamptz := now() + interval '7 days';
begin
  select * into v_i from public.invitacion_profesional i
   where i.id = p_id and i.socio_id = v_uid and i.aceptada_en is null and i.revocada_en is null for update;
  perform privado.exigir(found, 'INVITACION_INEXISTENTE');
  perform privado.exigir(privado.gimnasio_activo(v_i.gimnasio_id), 'CADENA_SUSPENDIDA');
  perform privado.exigir(privado.tiene_consentimiento(v_uid, v_i.gimnasio_id, 'compartir_profesional'), 'SIN_CONSENTIMIENTO');
  v_token := rtrim(translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'), '=');
  update public.invitacion_profesional
     set token_hash = privado.sha256_hex_profesional(v_token), vence_en = v_vence, enviada_en = null
   where id = p_id;
  return jsonb_build_object('id', p_id, 'token', v_token, 'venceEn', v_vence, 'email', v_i.email);
end;
$$;

create function public.cancelar_invitacion_profesional(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.invitacion_profesional set revocada_en = coalesce(revocada_en, now())
   where id = p_id and socio_id = privado.usuario_actual() and aceptada_en is null;
  perform privado.exigir(found, 'INVITACION_INEXISTENTE');
end;
$$;

create function public.marcar_invitacion_enviada(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.invitacion_profesional set enviada_en = now()
   where id = p_id and socio_id = privado.usuario_actual() and aceptada_en is null and revocada_en is null;
  perform privado.exigir(found, 'INVITACION_INEXISTENTE');
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. Aceptar (D3): solo quien controla el email invitado
-- -----------------------------------------------------------------------------
create function public.aceptar_invitacion_profesional(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_email text := privado.email_de(v_uid);
  v_i public.invitacion_profesional;
  v_acceso uuid;
begin
  select * into v_i from public.invitacion_profesional i
   where i.token_hash = privado.sha256_hex_profesional(coalesce(p_token, ''))
     and i.aceptada_en is null and i.revocada_en is null and i.vence_en > now()
     and v_email is not null and i.email = v_email
     for update;
  -- Inexistente, vencida, usada, cancelada o de otro email: el mismo mensaje.
  perform privado.exigir(found, 'INVITACION_NO_DISPONIBLE');
  perform privado.exigir(
    v_uid <> v_i.socio_id
    and privado.tiene_consentimiento(v_i.socio_id, v_i.gimnasio_id, 'compartir_profesional')
    and not privado.enlace_bloqueado_por_edad(v_i.socio_id, v_i.gimnasio_id)
    and exists (select 1 from public.membresia m
                 where m.usuario_id = v_i.socio_id and m.gimnasio_id = v_i.gimnasio_id and m.rol = 'socio' and m.estado = 'activa')
    and exists (select 1 from public.gimnasio g where g.id = v_i.gimnasio_id and g.estado <> 'baja'),
    'INVITACION_NO_DISPONIBLE');

  -- Membresía `profesional` en la cadena, sin sedes. Se reactiva si estaba de baja.
  insert into public.membresia (usuario_id, gimnasio_id, rol, estado, creada_por)
  values (v_uid, v_i.gimnasio_id, 'profesional', 'activa', v_i.socio_id)
  on conflict (usuario_id, gimnasio_id, rol)
  do update set estado = 'activa', baja_en = null, alta_en = now() where public.membresia.estado = 'baja';

  -- Un acceso viejo del mismo profesional (vencido) se reemplaza por el nuevo.
  update public.acceso_profesional set revocado_en = now(), deficit_habilitado_en = null
   where socio_id = v_i.socio_id and gimnasio_id = v_i.gimnasio_id and profesional_id = v_uid and revocado_en is null;
  insert into public.acceso_profesional (socio_id, gimnasio_id, profesional_id, invitacion_id, secciones, historial_desde,
                                         puede_editar_metas, vence_en)
  values (v_i.socio_id, v_i.gimnasio_id, v_uid, v_i.id, v_i.secciones, v_i.historial_desde,
          v_i.puede_editar_metas, now() + make_interval(days => v_i.dias))
  returning id into v_acceso;
  update public.invitacion_profesional set aceptada_en = now() where id = v_i.id;
  return jsonb_build_object('accesoId', v_acceso, 'gimnasioId', v_i.gimnasio_id);
end;
$$;

-- Lo que se le muestra a quien abre el enlace, antes de aceptar. Solo el email invitado la ve, no la gasta
-- y no devuelve el token, el email ni nada de lo registrado: solo quién invita y qué se le comparte.
create function public.ver_invitacion_profesional(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_build_object(
             'resultado', 'OK',
             'cadena', (select g.nombre from public.gimnasio g where g.id = i.gimnasio_id),
             'nombre', (select nullif(concat_ws(' ', pc.nombre, pc.apellido), '') from public.perfil_cadena pc
                          where pc.usuario_id = i.socio_id and pc.gimnasio_id = i.gimnasio_id),
             'secciones', to_jsonb(i.secciones), 'historialDesde', i.historial_desde,
             'puedeEditarMetas', i.puede_editar_metas, 'dias', i.dias, 'venceEn', i.vence_en)
      from public.invitacion_profesional i
     where i.token_hash = privado.sha256_hex_profesional(coalesce(p_token, ''))
       and i.aceptada_en is null and i.revocada_en is null and i.vence_en > now()
       and privado.email_de(privado.usuario_actual()) = i.email
  ), jsonb_build_object('resultado', 'NO_DISPONIBLE'))
$$;

-- -----------------------------------------------------------------------------
-- 5. Renovar, cambiar y revocar (D5): revocar vale siempre
-- -----------------------------------------------------------------------------
create function public.renovar_acceso_profesional(p_id uuid, p_dias integer) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  a public.acceso_profesional;
begin
  select * into a from public.acceso_profesional x where x.id = p_id and x.socio_id = v_uid for update;
  perform privado.exigir(found, 'ACCESO_INEXISTENTE');
  perform privado.exigir(a.revocado_en is null, 'ACCESO_REVOCADO');
  perform privado.exigir(p_dias in (30, 90, 180), 'DURACION_INVALIDA');
  perform privado.exigir(privado.gimnasio_activo(a.gimnasio_id), 'CADENA_SUSPENDIDA');
  perform privado.exigir(privado.tiene_consentimiento(v_uid, a.gimnasio_id, 'compartir_profesional'), 'SIN_CONSENTIMIENTO');
  update public.acceso_profesional set vence_en = now() + make_interval(days => p_dias) where id = p_id;
end;
$$;

create function public.actualizar_acceso_profesional(p_id uuid, p_secciones text[], p_puede_editar_metas boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  a public.acceso_profesional;
  v_secciones text[];
begin
  select * into a from public.acceso_profesional x where x.id = p_id and x.socio_id = v_uid for update;
  perform privado.exigir(found, 'ACCESO_INEXISTENTE');
  perform privado.exigir(a.revocado_en is null, 'ACCESO_REVOCADO');
  perform privado.exigir(privado.gimnasio_activo(a.gimnasio_id), 'CADENA_SUSPENDIDA');
  v_secciones := privado.validar_secciones_profesional(v_uid, a.gimnasio_id, p_secciones);
  update public.acceso_profesional
     set secciones = v_secciones,
         puede_editar_metas = coalesce(p_puede_editar_metas, false),
         -- Sin permiso de edición no queda ninguna habilitación del déficit.
         deficit_habilitado_en = case when coalesce(p_puede_editar_metas, false) then deficit_habilitado_en end
   where id = p_id;
end;
$$;

-- Vale aunque la cadena esté suspendida o el consentimiento retirado: cortar siempre se puede.
create function public.revocar_acceso_profesional(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.acceso_profesional set revocado_en = coalesce(revocado_en, now()), deficit_habilitado_en = null
   where id = p_id and socio_id = privado.usuario_actual();
  perform privado.exigir(found, 'ACCESO_INEXISTENTE');
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. Lo que ve el socio
-- -----------------------------------------------------------------------------
create function public.mis_profesionales(p_gimnasio uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'invitaciones', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', i.id, 'email', i.email, 'secciones', to_jsonb(i.secciones), 'historialDesde', i.historial_desde,
               'puedeEditarMetas', i.puede_editar_metas, 'dias', i.dias, 'venceEn', i.vence_en, 'enviadaEn', i.enviada_en,
               'vencida', i.vence_en <= now()) order by i.creada_en desc)
        from public.invitacion_profesional i
       where i.socio_id = (select auth.uid()) and i.gimnasio_id = p_gimnasio
         and i.aceptada_en is null and i.revocada_en is null), '[]'::jsonb),
    'accesos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', a.id, 'email', privado.email_de(a.profesional_id), 'secciones', to_jsonb(a.secciones),
               'historialDesde', a.historial_desde, 'puedeEditarMetas', a.puede_editar_metas,
               'deficitHabilitado', a.deficit_habilitado_en is not null, 'venceEn', a.vence_en, 'revocadoEn', a.revocado_en,
               'aperturas', a.accesos, 'ultimoAccesoEn', a.ultimo_acceso_en, 'creadoEn', a.creado_en,
               'estado', case when a.revocado_en is not null then 'revocado' when a.vence_en <= now() then 'vencido' else 'vigente' end)
             order by a.creado_en desc)
        from public.acceso_profesional a
       where a.socio_id = (select auth.uid()) and a.gimnasio_id = p_gimnasio), '[]'::jsonb));
$$;

-- La app lo usa para avisar a un menor que ya no puede seguir con "bajar grasa" (Q1).
create function public.deficit_menor_habilitado(p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select privado.deficit_habilitado((select auth.uid()), p_gimnasio)
$$;

-- -----------------------------------------------------------------------------
-- 7. Lo que ve el profesional (D1, D9)
-- -----------------------------------------------------------------------------
create function public.mis_socios_profesional() returns jsonb
language sql volatile security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'accesoId', a.id, 'gimnasioId', a.gimnasio_id,
           'cadena', (select g.nombre from public.gimnasio g where g.id = a.gimnasio_id),
           'nombre', (select concat_ws(' ', pc.nombre, pc.apellido) from public.perfil_cadena pc
                       where pc.usuario_id = a.socio_id and pc.gimnasio_id = a.gimnasio_id),
           'secciones', to_jsonb(a.secciones), 'venceEn', a.vence_en, 'revocadoEn', a.revocado_en,
           'puedeEditarMetas', a.puede_editar_metas, 'esMenor', privado.es_menor(a.socio_id, a.gimnasio_id),
           'vigente', privado.acceso_valido(a)) order by privado.acceso_valido(a) desc, a.creado_en desc), '[]'::jsonb)
    from public.acceso_profesional a
   where a.profesional_id = (select auth.uid())
$$;

create function public.leer_diario_profesional(p_acceso uuid, p_desde date, p_hasta date) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  a public.acceso_profesional;
  v_desde date;
  v_hasta date;
  v_zona text;
  v_nutricion boolean;
  v_cuerpo boolean;
  v_menor boolean;
  v_r jsonb;
begin
  perform privado.exigir(p_desde is not null and p_hasta is not null and p_hasta >= p_desde and p_hasta - p_desde <= 365,
                         'RANGO_INVALIDO');
  a := privado.acceso_del_profesional(p_acceso);
  if a.id is null then
    return jsonb_build_object('resultado', 'NO_DISPONIBLE');
  end if;
  update public.acceso_profesional set accesos = accesos + 1, ultimo_acceso_en = now() where id = a.id;

  select g.zona_horaria into v_zona from public.gimnasio g where g.id = a.gimnasio_id;
  v_desde := greatest(p_desde, a.historial_desde);
  v_hasta := least(p_hasta, privado.dia_cadena(a.gimnasio_id));
  v_menor := privado.es_menor(a.socio_id, a.gimnasio_id);
  v_nutricion := privado.tiene_consentimiento(a.socio_id, a.gimnasio_id, 'registro_nutricional');
  v_cuerpo := privado.tiene_consentimiento(a.socio_id, a.gimnasio_id, 'medidas_corporales');

  v_r := jsonb_build_object(
    'resultado', 'OK',
    'accesoId', a.id, 'gimnasioId', a.gimnasio_id,
    'cadena', (select g.nombre from public.gimnasio g where g.id = a.gimnasio_id),
    'nombre', (select concat_ws(' ', pc.nombre, pc.apellido) from public.perfil_cadena pc
                where pc.usuario_id = a.socio_id and pc.gimnasio_id = a.gimnasio_id),
    'desde', v_desde, 'hasta', v_hasta, 'venceEn', a.vence_en, 'secciones', to_jsonb(a.secciones),
    'puedeEditarMetas', a.puede_editar_metas, 'esMenor', v_menor,
    'deficitHabilitado', a.deficit_habilitado_en is not null,
    'cadenaActiva', privado.gimnasio_activo(a.gimnasio_id));

  if v_nutricion and 'comidas' = any (a.secciones) then
    v_r := v_r || jsonb_build_object(
      'comidas', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'fecha', r.fecha_local, 'momento', r.momento, 'momentoNombre', r.momento_nombre,
                 'items', (select coalesce(jsonb_agg(jsonb_build_object(
                             'nombre', i.nombre, 'gramos', i.gramos, 'kcal', i.kcal, 'proteinasG', i.proteinas_g,
                             'carbohidratosG', i.carbohidratos_g, 'grasasG', i.grasas_g) order by i.creado_en, i.id), '[]'::jsonb)
                             from public.item_registro_comida i where i.registro_id = r.id))
               order by r.fecha_local desc, r.momento, r.creado_en), '[]'::jsonb)
          from public.registro_comida r
         where r.usuario_id = a.socio_id and r.gimnasio_id = a.gimnasio_id and r.borrado_en is null
           and r.fecha_local between v_desde and v_hasta),
      'agua', (
        select coalesce(jsonb_agg(jsonb_build_object('fecha', w.fecha_local, 'ml', w.ml) order by w.fecha_local desc), '[]'::jsonb)
          from (select fecha_local, sum(ml) as ml from public.registro_agua
                 where usuario_id = a.socio_id and gimnasio_id = a.gimnasio_id and fecha_local between v_desde and v_hasta
                 group by fecha_local) w),
      'metas', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'vigenteDesde', m.vigente_desde, 'tipoDia', m.tipo_dia, 'kcal', m.kcal, 'proteinasG', m.proteinas_g,
                 'carbohidratosG', m.carbohidratos_g, 'grasasG', m.grasas_g, 'aguaMl', m.agua_ml,
                 'objetivo', m.objetivo, 'origen', m.origen) order by m.vigente_desde), '[]'::jsonb)
          from public.meta_nutricional m
         where m.usuario_id = a.socio_id and m.gimnasio_id = a.gimnasio_id and m.vigente_desde <= v_hasta),
      'diasConEntreno', (
        select coalesce(jsonb_agg(distinct (e.inicio at time zone v_zona)::date), '[]'::jsonb)
          from public.entrenamiento e
         where e.usuario_id = a.socio_id and e.gimnasio_id = a.gimnasio_id and e.borrado_en is null
           and e.fin is not null and (e.inicio at time zone v_zona)::date between v_desde and v_hasta));

    if 'fotos' = any (a.secciones) then
      v_r := v_r || jsonb_build_object('fotos', (
        select coalesce(jsonb_agg(jsonb_build_object('fecha', r.fecha_local, 'momento', r.momento, 'ruta', f.storage_path)
                 order by r.fecha_local desc, r.momento), '[]'::jsonb)
          from public.foto_comida f join public.registro_comida r on r.id = f.registro_id
         where f.usuario_id = a.socio_id and f.gimnasio_id = a.gimnasio_id and f.descartada_en is null
           and r.borrado_en is null and r.fecha_local between v_desde and v_hasta));
    end if;
  end if;

  if 'peso' = any (a.secciones) then
    v_r := v_r || jsonb_build_object('peso', (
      select coalesce(jsonb_agg(jsonb_build_object('fecha', p.fecha, 'kg', p.kg) order by p.fecha), '[]'::jsonb)
        from (select distinct on ((e.inicio at time zone v_zona)::date)
                     (e.inicio at time zone v_zona)::date as fecha, e.peso_corporal_kg as kg
                from public.entrenamiento e
               where e.usuario_id = a.socio_id and e.gimnasio_id = a.gimnasio_id and e.borrado_en is null
                 and e.fin is not null and e.peso_corporal_kg is not null
                 and (e.inicio at time zone v_zona)::date between v_desde and v_hasta
               order by (e.inicio at time zone v_zona)::date, e.inicio desc) p));
  end if;

  if 'entrenamientos' = any (a.secciones) then
    v_r := v_r || jsonb_build_object('entrenamientos', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'fecha', (e.inicio at time zone v_zona)::date, 'titulo', e.titulo,
               'duracionS', e.duracion_s, 'volumenKg', e.volumen_kg,
               'ejercicios', (
                 select coalesce(jsonb_agg(jsonb_build_object(
                          'nombre', j.nombre, 'tipo', j.tipo,
                          'series', (select coalesce(jsonb_agg(jsonb_build_object(
                                       'tipoSerie', s.tipo_serie, 'pesoKg', s.peso_kg, 'reps', s.reps,
                                       'duracionS', s.duracion_s, 'distanciaM', s.distancia_m) order by s.numero, s.id), '[]'::jsonb)
                                       from public.serie_registrada s
                                      where s.ejercicio_entrenamiento_id = d.id and s.completada
                                        and s.borrada_en is null and s.tipo_serie <> 'calentamiento'))
                        order by d.orden), '[]'::jsonb)
                   from public.ejercicio_de_entrenamiento d join public.ejercicio j on j.id = d.ejercicio_id
                  where d.entrenamiento_id = e.id))
             order by e.inicio desc), '[]'::jsonb)
        from public.entrenamiento e
       where e.usuario_id = a.socio_id and e.gimnasio_id = a.gimnasio_id and e.borrado_en is null
         and e.fin is not null and (e.inicio at time zone v_zona)::date between v_desde and v_hasta));
  end if;

  -- Medidas y fotos de progreso: RN-CO-06. Sin notas. Las fotos de un menor no existen (C-34).
  if v_cuerpo and 'medidas' = any (a.secciones) then
    v_r := v_r || jsonb_build_object('medidas', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'fecha', m.fecha, 'pesoKg', m.peso_kg, 'grasaPct', m.grasa_pct, 'cinturaCm', m.cintura_cm,
               'caderaCm', m.cadera_cm, 'brazoCm', m.brazo_cm, 'piernaCm', m.pierna_cm,
               'zonas', (select coalesce(jsonb_agg(jsonb_build_object('nombre', z.nombre, 'tipo', z.tipo, 'valor', v.valor)
                                         order by z.orden, z.nombre), '[]'::jsonb)
                           from public.valor_zona_medida v join public.zona_medida z on z.id = v.zona_id
                          where v.medida_id = m.id)) order by m.fecha desc), '[]'::jsonb)
        from public.medida_corporal m
       where m.usuario_id = a.socio_id and m.gimnasio_id = a.gimnasio_id and m.fecha between v_desde and v_hasta));
  end if;
  if v_cuerpo and 'fotos_progreso' = any (a.secciones) and not v_menor then
    v_r := v_r || jsonb_build_object('fotosProgreso', (
      select coalesce(jsonb_agg(jsonb_build_object('fecha', f.fecha, 'pose', f.pose, 'ruta', f.storage_path)
               order by f.fecha desc, f.pose), '[]'::jsonb)
        from public.foto_progreso f
       where f.usuario_id = a.socio_id and f.gimnasio_id = a.gimnasio_id and f.confirmada_en is not null
         and f.fecha between v_desde and v_hasta));
  end if;
  return v_r;
end;
$$;

-- -----------------------------------------------------------------------------
-- 8. Metas y déficit por el profesional (D7, D8)
-- -----------------------------------------------------------------------------
create function public.guardar_meta_profesional(p_acceso uuid, p_config jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  a public.acceso_profesional;
  v_metas jsonb := p_config -> 'metas';
  v_tipos text[];
  v_fecha date;
begin
  a := privado.acceso_del_profesional(p_acceso);
  perform privado.exigir(a.id is not null, 'ACCESO_NO_DISPONIBLE');
  perform privado.exigir(a.puede_editar_metas, 'SIN_PERMISO_METAS');
  perform privado.exigir(privado.gimnasio_activo(a.gimnasio_id), 'CADENA_SUSPENDIDA');
  perform privado.exigir(privado.tiene_consentimiento(a.socio_id, a.gimnasio_id, 'registro_nutricional'), 'SIN_CONSENTIMIENTO');
  perform privado.exigir(jsonb_typeof(v_metas) = 'array', 'DATOS_INVALIDOS');
  select array_agg(m ->> 'tipoDia' order by m ->> 'tipoDia') into v_tipos from jsonb_array_elements(v_metas) as m;
  perform privado.exigir(v_tipos = array['todos'] or v_tipos = array['descanso', 'entreno'], 'DATOS_INVALIDOS');

  v_fecha := privado.dia_cadena(a.gimnasio_id);
  delete from public.meta_nutricional
   where usuario_id = a.socio_id and gimnasio_id = a.gimnasio_id and vigente_desde = v_fecha;
  insert into public.meta_nutricional (usuario_id, gimnasio_id, vigente_desde, tipo_dia, kcal, proteinas_g, carbohidratos_g,
                                       grasas_g, agua_ml, objetivo, origen, editada_por)
  select a.socio_id, a.gimnasio_id, v_fecha, (m ->> 'tipoDia')::public.tipo_dia, (m ->> 'kcal')::integer,
         (m ->> 'proteinasG')::numeric, (m ->> 'carbohidratosG')::numeric, (m ->> 'grasasG')::numeric,
         (m ->> 'aguaMl')::integer, (p_config ->> 'objetivo')::public.objetivo_nutricional, 'profesional', v_uid
    from jsonb_array_elements(v_metas) as m;
end;
$$;

create function public.habilitar_deficit_menor(p_acceso uuid, p_habilitado boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  a public.acceso_profesional;
begin
  a := privado.acceso_del_profesional(p_acceso);
  perform privado.exigir(a.id is not null, 'ACCESO_NO_DISPONIBLE');
  perform privado.exigir(a.puede_editar_metas, 'SIN_PERMISO_METAS');
  perform privado.exigir(privado.gimnasio_activo(a.gimnasio_id), 'CADENA_SUSPENDIDA');
  perform privado.exigir(privado.es_menor(a.socio_id, a.gimnasio_id), 'NO_ES_MENOR');
  update public.acceso_profesional
     set deficit_habilitado_en = case when coalesce(p_habilitado, false) then coalesce(deficit_habilitado_en, now()) end
   where id = a.id;
end;
$$;

-- RN-NU-08: "bajar grasa" para menores solo con un profesional que lo habilitó y mientras su acceso valga.
create or replace function privado.validar_meta_nutricional() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_nacimiento date;
begin
  if tg_op = 'UPDATE' then
    new.editada_por := coalesce((select auth.uid()), new.editada_por);
  end if;

  if new.objetivo = 'bajar_grasa'
     and (tg_op = 'INSERT'
          or (old.objetivo, old.usuario_id, old.gimnasio_id) is distinct from ('bajar_grasa', new.usuario_id, new.gimnasio_id)) then
    select pc.fecha_nacimiento into v_nacimiento
      from public.perfil_cadena pc
     where pc.usuario_id = new.usuario_id and pc.gimnasio_id = new.gimnasio_id;
    perform privado.exigir(v_nacimiento is not null, 'FALTA_FECHA_NACIMIENTO');
    perform privado.exigir(extract(year from age(current_date, v_nacimiento)) >= 18
                           or privado.deficit_habilitado(new.usuario_id, new.gimnasio_id), 'OBJETIVO_NO_PERMITIDO_MENOR');
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 9. Cortes (D6): baja del socio
-- -----------------------------------------------------------------------------
create function privado.revocar_accesos_por_baja() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  if new.rol = 'socio' then
    perform privado.revocar_accesos_profesionales(new.usuario_id, new.gimnasio_id);
  end if;
  return null;
end;
$$;
revoke all on function privado.revocar_accesos_por_baja() from public, anon, authenticated;
create trigger membresia_baja_corta_accesos_profesionales after update of estado on public.membresia
  for each row when (new.estado = 'baja') execute function privado.revocar_accesos_por_baja();

-- Permisos de ejecución (la identidad la crea el servidor; el resto lo llama una persona con sesión)
revoke all on function
  public.invitar_profesional(uuid, text, text[], date, boolean, integer),
  public.reenviar_invitacion_profesional(uuid), public.cancelar_invitacion_profesional(uuid),
  public.marcar_invitacion_enviada(uuid), public.aceptar_invitacion_profesional(text), public.ver_invitacion_profesional(text),
  public.renovar_acceso_profesional(uuid, integer), public.actualizar_acceso_profesional(uuid, text[], boolean),
  public.revocar_acceso_profesional(uuid), public.mis_profesionales(uuid), public.deficit_menor_habilitado(uuid),
  public.mis_socios_profesional(), public.leer_diario_profesional(uuid, date, date),
  public.guardar_meta_profesional(uuid, jsonb), public.habilitar_deficit_menor(uuid, boolean)
  from public, anon;
grant execute on function
  public.invitar_profesional(uuid, text, text[], date, boolean, integer),
  public.reenviar_invitacion_profesional(uuid), public.cancelar_invitacion_profesional(uuid),
  public.marcar_invitacion_enviada(uuid), public.aceptar_invitacion_profesional(text), public.ver_invitacion_profesional(text),
  public.renovar_acceso_profesional(uuid, integer), public.actualizar_acceso_profesional(uuid, text[], boolean),
  public.revocar_acceso_profesional(uuid), public.mis_profesionales(uuid), public.deficit_menor_habilitado(uuid),
  public.mis_socios_profesional(), public.leer_diario_profesional(uuid, date, date),
  public.guardar_meta_profesional(uuid, jsonb), public.habilitar_deficit_menor(uuid, boolean)
  to authenticated;

-- -----------------------------------------------------------------------------
-- 10. Cortes por consentimiento y tutor, y datos del titular (D6)
-- -----------------------------------------------------------------------------
create or replace function public.retirar_consentimiento(p_gimnasio uuid, p_tipo public.tipo_consentimiento)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
begin
  perform privado.exigir(p_tipo not in ('terminos', 'privacidad', 'autorizacion_tutor'), 'NO_SE_PUEDE_RETIRAR');
  update public.consentimiento c set retirado_en = now()
   where c.usuario_id = v_uid and c.gimnasio_id = p_gimnasio and c.tipo = p_tipo and c.retirado_en is null;
  if p_tipo = 'compartir_profesional' then
    perform privado.revocar_enlaces(v_uid, p_gimnasio);
    perform privado.revocar_accesos_profesionales(v_uid, p_gimnasio);
  end if;
end;
$$;

create or replace function privado.revocar_tutor(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.autorizacion_tutor set revocada_en = now()
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio and revocada_en is null;
  update public.consentimiento set retirado_en = now()
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio and retirado_en is null
     and tipo in ('autorizacion_tutor', 'registro_nutricional', 'fotos_ia', 'medidas_corporales');
  perform privado.revocar_enlaces(p_usuario, p_gimnasio);
  perform privado.revocar_accesos_profesionales(p_usuario, p_gimnasio);
  update public.perfil_cadena set tutor_autorizado_en = null
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
end;
$$;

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
        from public.autorizacion_tutor where usuario_id = $1 and gimnasio_id = $2 order by otorgada_en'],
    ['medidas_corporales', 'select * from public.medida_corporal where usuario_id = $1 and gimnasio_id = $2 order by fecha'],
    ['zonas_medida', 'select * from public.zona_medida where usuario_id = $1 and gimnasio_id = $2 order by orden'],
    ['valores_zona_medida',
     'select v.* from public.valor_zona_medida v join public.medida_corporal m on m.id = v.medida_id
       where m.usuario_id = $1 and m.gimnasio_id = $2 order by m.fecha'],
    ['fotos_progreso', 'select * from public.foto_progreso where usuario_id = $1 and gimnasio_id = $2 order by fecha, creada_en'],
    ['accesos_profesional',
     'select id, profesional_id, secciones, historial_desde, puede_editar_metas, deficit_habilitado_en, vence_en, revocado_en,
             accesos, ultimo_acceso_en, creado_en from public.acceso_profesional where socio_id = $1 and gimnasio_id = $2 order by creado_en'],
    ['invitaciones_profesional',
     'select id, email, secciones, historial_desde, puede_editar_metas, dias, vence_en, enviada_en, aceptada_en, revocada_en, creada_en
        from public.invitacion_profesional where socio_id = $1 and gimnasio_id = $2 order by creada_en'],
    ['enlaces_compartidos',
     'select id, desde, hasta, secciones, creado_en, vence_en, revocado_en, accesos, ultimo_acceso_en
        from public.enlace_compartido where usuario_id = $1 and gimnasio_id = $2 order by creado_en']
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

create or replace function public.resumen_borrado_titular(p_usuario uuid, p_gimnasio uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'personal',
      exists (select 1 from public.membresia m where m.usuario_id = p_usuario and m.gimnasio_id = p_gimnasio and m.rol not in ('socio', 'profesional'))
      or exists (select 1 from public.perfil p where p.id = p_usuario and p.es_superadmin),
    'tieneDatos',
      exists (select 1 from public.membresia m where m.usuario_id = p_usuario and m.gimnasio_id = p_gimnasio)
      or exists (select 1 from public.perfil_cadena pc where pc.usuario_id = p_usuario and pc.gimnasio_id = p_gimnasio)
      or exists (select 1 from public.entrenamiento e where e.usuario_id = p_usuario and e.gimnasio_id = p_gimnasio)
      or exists (select 1 from public.registro_comida r where r.usuario_id = p_usuario and r.gimnasio_id = p_gimnasio)
      or exists (select 1 from public.foto_comida fc where fc.usuario_id = p_usuario and fc.gimnasio_id = p_gimnasio)
      or exists (select 1 from public.medida_corporal mc where mc.usuario_id = p_usuario and mc.gimnasio_id = p_gimnasio)
      or exists (select 1 from public.foto_progreso fp where fp.usuario_id = p_usuario and fp.gimnasio_id = p_gimnasio),
    'otrasCadenas',
      (select count(distinct m.gimnasio_id) from public.membresia m where m.usuario_id = p_usuario and m.gimnasio_id <> p_gimnasio),
    'fotos',
      coalesce((select jsonb_agg(e.foto_path order by e.inicio) from public.entrenamiento e
                 where e.usuario_id = p_usuario and e.gimnasio_id = p_gimnasio and e.foto_path is not null), '[]'::jsonb),
    'fotosComida',
      coalesce((select jsonb_agg(fc.storage_path order by fc.creado_en) from public.foto_comida fc
                 where fc.usuario_id = p_usuario and fc.gimnasio_id = p_gimnasio), '[]'::jsonb),
    'fotosProgreso',
      coalesce((select jsonb_agg(fp.storage_path order by fp.creada_en) from public.foto_progreso fp
                 where fp.usuario_id = p_usuario and fp.gimnasio_id = p_gimnasio), '[]'::jsonb));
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

  -- Medidas y fotos de progreso (los valores se van con la medición; los archivos los borra la Edge Function antes).
  delete from public.foto_progreso where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.medida_corporal where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.zona_medida where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  -- Identidad en la cadena (las sedes se van con la membresía).
  delete from public.enlace_compartido where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  -- Profesionales (C-33): los accesos e invitaciones del socio, y los accesos que esta persona tenía como profesional.
  -- Las metas que cargó un profesional quedan, sin la referencia a su persona.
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
