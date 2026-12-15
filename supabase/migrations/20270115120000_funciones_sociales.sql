-- C-46 funciones-sociales: specs perfil-social, seguimiento-social y publicaciones-sociales, y las
-- deltas de consentimientos, autorizacion-del-tutor, datos-del-titular y aislamiento (design D1 a D8).
-- Las cuatro tablas no tienen políticas ni grants: nadie las lee directamente, todo pasa por RPC.

-- -----------------------------------------------------------------------------
-- 1. Tablas (D1)
-- -----------------------------------------------------------------------------
create table public.perfil_social (
  usuario_id uuid not null references public.perfil (id),
  gimnasio_id uuid not null references public.gimnasio (id),
  -- Identificador opaco: es lo único que sale hacia otros socios (nunca el usuario_id).
  id uuid not null default gen_random_uuid() unique,
  alias text not null check (alias = btrim(alias) and length(alias) between 3 and 20 and alias ~ '^[[:alnum:] _.-]+$'),
  alias_normalizado text generated always as (privado.normalizar(alias)) stored,
  creado_en timestamptz not null default now(),
  primary key (usuario_id, gimnasio_id),
  constraint perfil_social_alias_uk unique (gimnasio_id, alias_normalizado)
);

create table public.seguimiento_social (
  gimnasio_id uuid not null,
  seguidor_id uuid not null,
  seguido_id uuid not null,
  creado_en timestamptz not null default now(),
  primary key (gimnasio_id, seguidor_id, seguido_id),
  check (seguidor_id <> seguido_id),
  foreign key (seguidor_id, gimnasio_id) references public.perfil_social (usuario_id, gimnasio_id) on delete cascade,
  foreign key (seguido_id, gimnasio_id) references public.perfil_social (usuario_id, gimnasio_id) on delete cascade
);
create index seguimiento_social_seguidor_idx on public.seguimiento_social (seguidor_id, gimnasio_id);
create index seguimiento_social_seguido_idx on public.seguimiento_social (seguido_id, gimnasio_id);

create table public.bloqueo_social (
  gimnasio_id uuid not null,
  bloqueador_id uuid not null,
  bloqueado_id uuid not null,
  creado_en timestamptz not null default now(),
  primary key (gimnasio_id, bloqueador_id, bloqueado_id),
  check (bloqueador_id <> bloqueado_id),
  foreign key (bloqueador_id, gimnasio_id) references public.perfil_social (usuario_id, gimnasio_id) on delete cascade,
  foreign key (bloqueado_id, gimnasio_id) references public.perfil_social (usuario_id, gimnasio_id) on delete cascade
);
create index bloqueo_social_bloqueador_idx on public.bloqueo_social (bloqueador_id, gimnasio_id);
create index bloqueo_social_bloqueado_idx on public.bloqueo_social (bloqueado_id, gimnasio_id);

create table public.publicacion_social (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null,
  gimnasio_id uuid not null,
  tipo text not null check (tipo in ('logro', 'entrenamiento')),
  logro text references public.logro (clave),
  entrenamiento_id uuid references public.entrenamiento (id) on delete set null,
  -- Vista fija armada por el servidor (D5): nunca texto escrito por personas.
  datos jsonb not null check (jsonb_typeof(datos) = 'object'),
  creado_en timestamptz not null default now(),
  foreign key (usuario_id, gimnasio_id) references public.perfil_social (usuario_id, gimnasio_id) on delete cascade,
  check ((tipo = 'logro') = (logro is not null))
);
create unique index publicacion_social_logro_uq on public.publicacion_social (usuario_id, gimnasio_id, logro)
  where logro is not null;
create unique index publicacion_social_entrenamiento_uq on public.publicacion_social (usuario_id, entrenamiento_id)
  where entrenamiento_id is not null;
create index publicacion_social_feed_idx on public.publicacion_social (gimnasio_id, usuario_id, creado_en desc);
create index publicacion_social_logro_idx on public.publicacion_social (logro);
create index publicacion_social_entrenamiento_idx on public.publicacion_social (entrenamiento_id);

alter table public.perfil_social enable row level security;
alter table public.perfil_social force row level security;
alter table public.seguimiento_social enable row level security;
alter table public.seguimiento_social force row level security;
alter table public.bloqueo_social enable row level security;
alter table public.bloqueo_social force row level security;
alter table public.publicacion_social enable row level security;
alter table public.publicacion_social force row level security;
revoke all on public.perfil_social, public.seguimiento_social, public.bloqueo_social, public.publicacion_social
  from anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. Quién se ve (D2): un solo lugar
-- -----------------------------------------------------------------------------
-- privado.es_menor ya existe (C-33). La fecha de nacimiento es obligatoria para activar.
create function privado.tutor_vigente_o_mayor(p_usuario uuid, p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not privado.es_menor(p_usuario, p_gimnasio)
      or exists (select 1 from public.perfil_cadena pc
                  where pc.usuario_id = p_usuario and pc.gimnasio_id = p_gimnasio and pc.tutor_autorizado_en is not null);
$$;

create function privado.social_visible(p_gimnasio uuid, p_usuario uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfil_social ps where ps.gimnasio_id = p_gimnasio and ps.usuario_id = p_usuario)
     and privado.tiene_consentimiento(p_usuario, p_gimnasio, 'perfil_social')
     and exists (select 1 from public.membresia m
                  where m.gimnasio_id = p_gimnasio and m.usuario_id = p_usuario and m.rol = 'socio' and m.estado = 'activa')
     and privado.tutor_vigente_o_mayor(p_usuario, p_gimnasio);
$$;

create function privado.social_bloqueo(p_gimnasio uuid, p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.bloqueo_social b
                  where b.gimnasio_id = p_gimnasio
                    and ((b.bloqueador_id = p_a and b.bloqueado_id = p_b) or (b.bloqueador_id = p_b and b.bloqueado_id = p_a)));
$$;

-- El que llama tiene que ser parte de lo social de esa cadena.
create function privado.exigir_social(p_gimnasio uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := privado.usuario_actual();
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio) and privado.social_visible(p_gimnasio, v_uid), 'SIN_PERFIL_SOCIAL');
  return v_uid;
end;
$$;

-- El usuario detrás de un perfil ajeno. Inexistente, oculto o bloqueado dan el mismo error (D7).
create function privado.social_otro(p_gimnasio uuid, p_yo uuid, p_perfil uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_otro uuid;
begin
  select ps.usuario_id into v_otro from public.perfil_social ps where ps.id = p_perfil and ps.gimnasio_id = p_gimnasio;
  perform privado.exigir(
    v_otro is not null and privado.social_visible(p_gimnasio, v_otro) and not privado.social_bloqueo(p_gimnasio, p_yo, v_otro),
    'NO_DISPONIBLE');
  return v_otro;
end;
$$;

create function privado.alias_social_valido(p_alias text) returns text
language plpgsql immutable set search_path = '' as $$
declare v_alias text := btrim(coalesce(p_alias, ''));
begin
  perform privado.exigir(length(v_alias) between 3 and 20 and v_alias ~ '^[[:alnum:] _.-]+$', 'DATOS_INVALIDOS');
  return v_alias;
end;
$$;

create function privado.seguidores_de(p_gimnasio uuid, p_usuario uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.seguimiento_social s
   where s.gimnasio_id = p_gimnasio and s.seguido_id = p_usuario and privado.social_visible(p_gimnasio, s.seguidor_id);
$$;
create function privado.seguidos_de(p_gimnasio uuid, p_usuario uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.seguimiento_social s
   where s.gimnasio_id = p_gimnasio and s.seguidor_id = p_usuario and privado.social_visible(p_gimnasio, s.seguido_id);
$$;

revoke all on function privado.tutor_vigente_o_mayor(uuid, uuid),
  privado.social_visible(uuid, uuid), privado.social_bloqueo(uuid, uuid, uuid), privado.exigir_social(uuid),
  privado.social_otro(uuid, uuid, uuid), privado.alias_social_valido(text), privado.seguidores_de(uuid, uuid),
  privado.seguidos_de(uuid, uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Perfil propio: activar y alias (D3)
-- -----------------------------------------------------------------------------
create function public.activar_perfil_social(p_gimnasio uuid, p_alias text, p_version text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_alias text;
  v_id uuid;
begin
  perform privado.exigir(exists (select 1 from public.membresia m
    where m.gimnasio_id = p_gimnasio and m.usuario_id = v_uid and m.rol = 'socio' and m.estado = 'activa'), 'NO_ES_MIEMBRO');
  perform privado.exigir_cadena_activa(p_gimnasio);
  perform privado.exigir(p_version is not null and length(btrim(p_version)) between 1 and 40, 'VERSION_INVALIDA');
  v_alias := privado.alias_social_valido(p_alias);
  perform privado.exigir(exists (select 1 from public.perfil_cadena pc
    where pc.usuario_id = v_uid and pc.gimnasio_id = p_gimnasio and pc.fecha_nacimiento is not null), 'FALTA_FECHA_NACIMIENTO');
  perform privado.exigir(privado.tutor_vigente_o_mayor(v_uid, p_gimnasio), 'REQUIERE_AUTORIZACION_TUTOR');

  begin
    insert into public.perfil_social (usuario_id, gimnasio_id, alias) values (v_uid, p_gimnasio, v_alias)
    on conflict (usuario_id, gimnasio_id) do update set alias = excluded.alias
    returning id into v_id;
  exception when unique_violation then
    perform privado.exigir(false, 'ALIAS_EN_USO');
  end;

  update public.consentimiento set retirado_en = now()
   where usuario_id = v_uid and gimnasio_id = p_gimnasio and tipo = 'perfil_social' and retirado_en is null
     and version_texto <> btrim(p_version);
  insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto, ip, user_agent)
  select v_uid, p_gimnasio, 'perfil_social', btrim(p_version),
         privado.dato_del_pedido('x-forwarded-for'), privado.dato_del_pedido('user-agent')
   where not privado.tiene_consentimiento(v_uid, p_gimnasio, 'perfil_social');
  return v_id;
end;
$$;

create function public.cambiar_alias_social(p_gimnasio uuid, p_alias text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.exigir_social(p_gimnasio);
  v_alias text;
begin
  perform privado.exigir_cadena_activa(p_gimnasio);
  v_alias := privado.alias_social_valido(p_alias);
  begin
    update public.perfil_social set alias = v_alias where usuario_id = v_uid and gimnasio_id = p_gimnasio;
  exception when unique_violation then
    perform privado.exigir(false, 'ALIAS_EN_USO');
  end;
end;
$$;

create function public.mi_perfil_social(p_gimnasio uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', ps.id, 'alias', ps.alias,
    'seguidores', privado.seguidores_de(p_gimnasio, ps.usuario_id),
    'seguidos', privado.seguidos_de(p_gimnasio, ps.usuario_id),
    'bloqueados', (select count(*)::integer from public.bloqueo_social b
                    where b.gimnasio_id = p_gimnasio and b.bloqueador_id = ps.usuario_id))
    from public.perfil_social ps
   where ps.gimnasio_id = p_gimnasio and ps.usuario_id = privado.usuario_actual()
     and privado.social_visible(p_gimnasio, ps.usuario_id);
$$;

-- -----------------------------------------------------------------------------
-- 4. Búsqueda, seguimiento y bloqueo (D7)
-- -----------------------------------------------------------------------------
create function public.buscar_perfiles_sociales(p_gimnasio uuid, p_texto text)
returns table (id uuid, alias text, lo_sigo boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := privado.exigir_social(p_gimnasio);
  v_texto text := privado.normalizar(coalesce(p_texto, ''));
  v_patron text;
begin
  perform privado.exigir(length(v_texto) between 3 and 20, 'DATOS_INVALIDOS');
  v_patron := replace(replace(replace(v_texto, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return query
    select ps.id, ps.alias,
           exists (select 1 from public.seguimiento_social s
                    where s.gimnasio_id = p_gimnasio and s.seguidor_id = v_uid and s.seguido_id = ps.usuario_id)
      from public.perfil_social ps
     where ps.gimnasio_id = p_gimnasio and ps.usuario_id <> v_uid and ps.alias_normalizado like v_patron
       and privado.social_visible(p_gimnasio, ps.usuario_id)
       and not privado.social_bloqueo(p_gimnasio, v_uid, ps.usuario_id)
     order by ps.alias_normalizado
     limit 20;
end;
$$;

create function public.ver_perfil_social(p_gimnasio uuid, p_perfil uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := privado.exigir_social(p_gimnasio);
  v_otro uuid := privado.social_otro(p_gimnasio, v_uid, p_perfil);
begin
  return (select jsonb_build_object(
    'id', ps.id, 'alias', ps.alias,
    'seguidores', privado.seguidores_de(p_gimnasio, v_otro),
    'seguidos', privado.seguidos_de(p_gimnasio, v_otro),
    'loSigo', exists (select 1 from public.seguimiento_social s
                       where s.gimnasio_id = p_gimnasio and s.seguidor_id = v_uid and s.seguido_id = v_otro),
    'esMio', v_otro = v_uid)
    from public.perfil_social ps where ps.id = p_perfil);
end;
$$;

create function public.seguir_social(p_gimnasio uuid, p_perfil uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.exigir_social(p_gimnasio);
  v_otro uuid;
begin
  perform privado.exigir_cadena_activa(p_gimnasio);
  v_otro := privado.social_otro(p_gimnasio, v_uid, p_perfil);
  perform privado.exigir(v_otro <> v_uid, 'DATOS_INVALIDOS');
  insert into public.seguimiento_social (gimnasio_id, seguidor_id, seguido_id)
  values (p_gimnasio, v_uid, v_otro) on conflict do nothing;
end;
$$;

create function public.dejar_de_seguir_social(p_gimnasio uuid, p_perfil uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := privado.exigir_social(p_gimnasio);
begin
  delete from public.seguimiento_social s using public.perfil_social ps
   where ps.id = p_perfil and ps.gimnasio_id = p_gimnasio
     and s.gimnasio_id = p_gimnasio and s.seguidor_id = v_uid and s.seguido_id = ps.usuario_id;
end;
$$;

create function public.quitar_seguidor_social(p_gimnasio uuid, p_perfil uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := privado.exigir_social(p_gimnasio);
begin
  delete from public.seguimiento_social s using public.perfil_social ps
   where ps.id = p_perfil and ps.gimnasio_id = p_gimnasio
     and s.gimnasio_id = p_gimnasio and s.seguido_id = v_uid and s.seguidor_id = ps.usuario_id;
end;
$$;

create function public.listar_seguimiento_social(p_gimnasio uuid, p_lado text)
returns table (id uuid, alias text)
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := privado.exigir_social(p_gimnasio);
begin
  perform privado.exigir(p_lado in ('seguidores', 'seguidos'), 'DATOS_INVALIDOS');
  return query
    select ps.id, ps.alias
      from public.seguimiento_social s
      join public.perfil_social ps
        on ps.gimnasio_id = s.gimnasio_id
       and ps.usuario_id = case when p_lado = 'seguidores' then s.seguidor_id else s.seguido_id end
     where s.gimnasio_id = p_gimnasio
       and case when p_lado = 'seguidores' then s.seguido_id else s.seguidor_id end = v_uid
       and privado.social_visible(p_gimnasio, ps.usuario_id)
     order by ps.alias_normalizado;
end;
$$;

create function public.bloquear_social(p_gimnasio uuid, p_perfil uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.exigir_social(p_gimnasio);
  v_otro uuid;
begin
  select ps.usuario_id into v_otro from public.perfil_social ps where ps.id = p_perfil and ps.gimnasio_id = p_gimnasio;
  perform privado.exigir(v_otro is not null and v_otro <> v_uid and privado.social_visible(p_gimnasio, v_otro), 'NO_DISPONIBLE');
  insert into public.bloqueo_social (gimnasio_id, bloqueador_id, bloqueado_id)
  values (p_gimnasio, v_uid, v_otro) on conflict do nothing;
  delete from public.seguimiento_social s
   where s.gimnasio_id = p_gimnasio
     and ((s.seguidor_id = v_uid and s.seguido_id = v_otro) or (s.seguidor_id = v_otro and s.seguido_id = v_uid));
end;
$$;

create function public.desbloquear_social(p_gimnasio uuid, p_perfil uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := privado.exigir_social(p_gimnasio);
begin
  delete from public.bloqueo_social b using public.perfil_social ps
   where ps.id = p_perfil and ps.gimnasio_id = p_gimnasio
     and b.gimnasio_id = p_gimnasio and b.bloqueador_id = v_uid and b.bloqueado_id = ps.usuario_id;
end;
$$;

create function public.listar_bloqueados_social(p_gimnasio uuid)
returns table (id uuid, alias text)
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := privado.exigir_social(p_gimnasio);
begin
  return query
    select ps.id, ps.alias from public.bloqueo_social b
      join public.perfil_social ps on ps.gimnasio_id = b.gimnasio_id and ps.usuario_id = b.bloqueado_id
     where b.gimnasio_id = p_gimnasio and b.bloqueador_id = v_uid
     order by ps.alias_normalizado;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Publicaciones (D5) y feed (D6)
-- -----------------------------------------------------------------------------
-- La vista fija, armada solo con datos propios del socio en esa cadena. Campos cerrados.
create function privado.datos_publicacion(p_gimnasio uuid, p_usuario uuid, p_tipo text, p_referencia text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_datos jsonb;
begin
  perform privado.exigir(p_tipo in ('logro', 'entrenamiento'), 'DATOS_INVALIDOS');
  if p_tipo = 'logro' then
    select jsonb_build_object('clave', l.logro, 'ganadoEl', (l.obtenido_en at time zone g.zona_horaria)::date)
      into v_datos
      from public.logro_usuario l join public.gimnasio g on g.id = l.gimnasio_id
     where l.usuario_id = p_usuario and l.gimnasio_id = p_gimnasio and l.logro = p_referencia;
  else
    perform privado.exigir(p_referencia ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$',
                           'DATOS_INVALIDOS');
    select jsonb_build_object(
             'fecha', (e.inicio at time zone coalesce(s.zona_horaria, g.zona_horaria))::date,
             'duracionS', e.duracion_s,
             'ejercicios', (select count(*)::integer from public.ejercicio_de_entrenamiento ee where ee.entrenamiento_id = e.id),
             'series', e.series_total,
             'volumenKg', e.volumen_kg,
             'records', (select count(*)::integer from public.record_personal r where r.entrenamiento_id = e.id))
      into v_datos
      from public.entrenamiento e
      join public.gimnasio g on g.id = e.gimnasio_id
      left join public.sede s on s.id = e.sede_id
     where e.id = p_referencia::uuid and e.usuario_id = p_usuario and e.gimnasio_id = p_gimnasio
       and e.borrado_en is null and e.fin is not null;
  end if;
  perform privado.exigir(v_datos is not null, 'NO_ENCONTRADO');
  return v_datos;
end;
$$;

create function privado.publicacion_existente(p_gimnasio uuid, p_usuario uuid, p_tipo text, p_referencia text) returns uuid
language sql stable security definer set search_path = '' as $$
  select p.id from public.publicacion_social p
   where p.gimnasio_id = p_gimnasio and p.usuario_id = p_usuario and p.tipo = p_tipo
     and case when p_tipo = 'logro' then p.logro = p_referencia else p.entrenamiento_id::text = lower(p_referencia) end;
$$;
revoke all on function privado.datos_publicacion(uuid, uuid, text, text),
  privado.publicacion_existente(uuid, uuid, text, text) from public, anon, authenticated;

create function public.vista_previa_publicacion(p_gimnasio uuid, p_tipo text, p_referencia text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := privado.exigir_social(p_gimnasio);
  v_datos jsonb := privado.datos_publicacion(p_gimnasio, v_uid, p_tipo, p_referencia);
begin
  return jsonb_build_object(
    'tipo', p_tipo, 'datos', v_datos,
    'publicacionId', privado.publicacion_existente(p_gimnasio, v_uid, p_tipo, p_referencia));
end;
$$;

create function public.publicar_social(p_gimnasio uuid, p_tipo text, p_referencia text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.exigir_social(p_gimnasio);
  v_datos jsonb;
  v_id uuid;
begin
  perform privado.exigir_cadena_activa(p_gimnasio);
  v_datos := privado.datos_publicacion(p_gimnasio, v_uid, p_tipo, p_referencia);
  v_id := privado.publicacion_existente(p_gimnasio, v_uid, p_tipo, p_referencia);
  if v_id is not null then
    return v_id;
  end if;
  insert into public.publicacion_social (usuario_id, gimnasio_id, tipo, logro, entrenamiento_id, datos)
  values (v_uid, p_gimnasio, p_tipo,
          case when p_tipo = 'logro' then p_referencia end,
          case when p_tipo = 'entrenamiento' then p_referencia::uuid end, v_datos)
  returning id into v_id;
  return v_id;
end;
$$;

create function public.borrar_publicacion_social(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := privado.usuario_actual();
begin
  delete from public.publicacion_social where id = p_id and usuario_id = v_uid;
  perform privado.exigir(found, 'NO_ENCONTRADO');
end;
$$;

create function public.feed_social(p_gimnasio uuid, p_antes timestamptz default null, p_antes_id uuid default null)
returns table (id uuid, perfil_id uuid, alias text, mia boolean, tipo text, datos jsonb, creado_en timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := privado.exigir_social(p_gimnasio);
begin
  return query
    select p.id, ps.id, ps.alias, p.usuario_id = v_uid, p.tipo, p.datos, p.creado_en
      from public.publicacion_social p
      join public.perfil_social ps on ps.usuario_id = p.usuario_id and ps.gimnasio_id = p.gimnasio_id
     where p.gimnasio_id = p_gimnasio
       and (p.usuario_id = v_uid or (
             exists (select 1 from public.seguimiento_social s
                      where s.gimnasio_id = p_gimnasio and s.seguidor_id = v_uid and s.seguido_id = p.usuario_id)
             and privado.social_visible(p_gimnasio, p.usuario_id)
             and not privado.social_bloqueo(p_gimnasio, v_uid, p.usuario_id)))
       and (p_antes is null or (p.creado_en, p.id) < (p_antes, coalesce(p_antes_id, '00000000-0000-0000-0000-000000000000')))
     order by p.creado_en desc, p.id desc
     limit 20;
end;
$$;

revoke all on function public.activar_perfil_social(uuid, text, text), public.cambiar_alias_social(uuid, text),
  public.mi_perfil_social(uuid), public.buscar_perfiles_sociales(uuid, text), public.ver_perfil_social(uuid, uuid),
  public.seguir_social(uuid, uuid), public.dejar_de_seguir_social(uuid, uuid), public.quitar_seguidor_social(uuid, uuid),
  public.listar_seguimiento_social(uuid, text), public.bloquear_social(uuid, uuid), public.desbloquear_social(uuid, uuid),
  public.listar_bloqueados_social(uuid), public.vista_previa_publicacion(uuid, text, text),
  public.publicar_social(uuid, text, text), public.borrar_publicacion_social(uuid),
  public.feed_social(uuid, timestamptz, uuid) from public, anon;
grant execute on function public.activar_perfil_social(uuid, text, text), public.cambiar_alias_social(uuid, text),
  public.mi_perfil_social(uuid), public.buscar_perfiles_sociales(uuid, text), public.ver_perfil_social(uuid, uuid),
  public.seguir_social(uuid, uuid), public.dejar_de_seguir_social(uuid, uuid), public.quitar_seguidor_social(uuid, uuid),
  public.listar_seguimiento_social(uuid, text), public.bloquear_social(uuid, uuid), public.desbloquear_social(uuid, uuid),
  public.listar_bloqueados_social(uuid), public.vista_previa_publicacion(uuid, text, text),
  public.publicar_social(uuid, text, text), public.borrar_publicacion_social(uuid),
  public.feed_social(uuid, timestamptz, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 6. Consentimiento, tutor, export y borrado (D3, D4). Redefinen la última versión de cada función.
-- -----------------------------------------------------------------------------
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

  -- C-46 (D3): el perfil social se activa con activar_perfil_social; por acá solo se renueva la versión.
  perform privado.exigir(p_tipo <> 'perfil_social'
    or exists (select 1 from public.perfil_social ps where ps.usuario_id = v_uid and ps.gimnasio_id = p_gimnasio),
    'SIN_PERFIL_SOCIAL');

  -- RN-AU-04: un menor necesita la autorización del tutor para el registro nutricional y las medidas.
  if p_tipo in ('registro_nutricional', 'medidas_corporales') then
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

create or replace function public.retirar_consentimiento(p_gimnasio uuid, p_tipo public.tipo_consentimiento)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
begin
  perform privado.exigir(p_tipo not in ('terminos', 'privacidad', 'autorizacion_tutor'), 'NO_SE_PUEDE_RETIRAR');
  update public.consentimiento c set retirado_en = now()
   where c.usuario_id = v_uid and c.gimnasio_id = p_gimnasio and c.tipo = p_tipo and c.retirado_en is null;
  -- C-46 (D4): sin consentimiento no queda nada social en la cadena.
  if p_tipo = 'perfil_social' then
    delete from public.perfil_social where usuario_id = v_uid and gimnasio_id = p_gimnasio;
  end if;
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
  -- C-46 (D4): solo mientras sea menor.
  if privado.es_menor(p_usuario, p_gimnasio) then
    update public.consentimiento set retirado_en = now()
     where usuario_id = p_usuario and gimnasio_id = p_gimnasio and retirado_en is null and tipo = 'perfil_social';
    delete from public.perfil_social where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  end if;
  update public.perfil_cadena set tutor_autorizado_en = null
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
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

  -- Social (C-46): seguimientos, bloqueos y publicaciones se van con el perfil, en los dos sentidos.
  delete from public.perfil_social where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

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
    ['perfil_social',
     'select id, alias, creado_en, (select count(*) from public.seguimiento_social s
          where s.gimnasio_id = ps.gimnasio_id and s.seguido_id = ps.usuario_id) as seguidores
        from public.perfil_social ps where ps.usuario_id = $1 and ps.gimnasio_id = $2'],
    ['publicaciones_sociales',
     'select tipo, datos, creado_en from public.publicacion_social where usuario_id = $1 and gimnasio_id = $2 order by creado_en'],
    ['siguiendo',
     'select ps.alias, s.creado_en from public.seguimiento_social s join public.perfil_social ps
        on ps.usuario_id = s.seguido_id and ps.gimnasio_id = s.gimnasio_id
       where s.seguidor_id = $1 and s.gimnasio_id = $2 order by s.creado_en'],
    ['bloqueados',
     'select ps.alias, b.creado_en from public.bloqueo_social b join public.perfil_social ps
        on ps.usuario_id = b.bloqueado_id and ps.gimnasio_id = b.gimnasio_id
       where b.bloqueador_id = $1 and b.gimnasio_id = $2 order by b.creado_en'],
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
