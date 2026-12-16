-- =============================================================================
-- C-55 nutricionista-de-cadena-dietas, parte 1 (CRÍTICO, aprobado por el usuario el 2026-12-16)
--
--   D1  `nutricionista` es personal de la cadena, con sedes, como el entrenador.
--   D2  consentimiento propio `compartir_nutricionista`.
--   D3  vínculo: el socio elige a uno; termina por decisión suya o cuando deja de cumplirse lo que lo habilita.
--   D4  una sola puerta: privado.nutricionista_de revisa todo en cada pedido.
--   D5  sin políticas para el personal del gimnasio: el nutricionista entra solo por RPC.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Rol de personal
-- -----------------------------------------------------------------------------
create or replace function privado.validar_membresia_sede() returns trigger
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
  if v_rol in ('admin_sede', 'entrenador', 'nutricionista') and new.origen <> 'asignada' then
    raise exception 'ORIGEN_INVALIDO' using errcode = 'P0001';
  end if;
  if v_rol = 'socio' and new.origen = 'asignada' then
    raise exception 'ORIGEN_INVALIDO' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create function public.alta_nutricionista_en_sede(p_usuario uuid, p_sede uuid) returns void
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
  perform privado.alta_staff_en_sede(p_usuario, p_sede, 'nutricionista');
end;
$$;

create function public.quitar_nutricionista_de_sede(p_usuario uuid, p_sede uuid) returns void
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
  perform privado.quitar_staff_de_sede(p_usuario, p_sede, 'nutricionista');
end;
$$;

create or replace function public.equipo_de_mi_alcance(p_gimnasio uuid)
returns table (membresia_id uuid, usuario_id uuid, nombre text, apellido text, email text,
               rol public.rol_membresia, sedes jsonb, con_contrasena boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_todo boolean;
begin
  perform privado.usuario_actual();
  perform privado.exigir(privado.gestiona_cadena(p_gimnasio), 'SIN_PERMISO');
  v_todo := privado.es_superadmin() or privado.es_miembro(p_gimnasio, array['jefe_admin']::public.rol_membresia[]);
  return query
    select m.id, m.usuario_id,
           coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'),
           coalesce(pc.apellido, u.raw_user_meta_data ->> 'apellido'),
           u.email::text, m.rol,
           coalesce((
             select jsonb_agg(jsonb_build_object('id', s.id, 'nombre', s.nombre) order by s.nombre)
               from public.membresia_sede ms join public.sede s on s.id = ms.sede_id
              where ms.membresia_id = m.id and ms.baja_en is null), '[]'::jsonb),
           -- Falta crear la contraseña: cuenta creada por el panel o la plataforma que nunca ingresó.
           not coalesce((u.raw_app_meta_data ->> 'creado_por_plataforma')::boolean, false) or u.last_sign_in_at is not null
      from public.membresia m
      join public.perfil p on p.id = m.usuario_id and p.borrado_en is null
      join auth.users u on u.id = m.usuario_id
      left join public.perfil_cadena pc on pc.usuario_id = m.usuario_id and pc.gimnasio_id = m.gimnasio_id
     where m.gimnasio_id = p_gimnasio
       and m.estado = 'activa'
       and m.rol in ('jefe_admin', 'admin_sede', 'entrenador', 'nutricionista')
       and (v_todo or (m.rol <> 'jefe_admin' and privado.admin_alcanza_membresia(m.id)))
     order by 6, 4, 3;
end;
$$;

create or replace function public.sumar_al_equipo(p_gimnasio uuid, p_email text, p_rol public.rol_membresia, p_sede uuid)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_usuario uuid;
begin
  perform privado.usuario_actual();
  perform privado.exigir_cadena_activa(p_gimnasio);
  perform privado.exigir(privado.gimnasio_de_sede(p_sede) = p_gimnasio, 'SEDE_DE_OTRA_CADENA');
  perform privado.exigir(p_rol in ('entrenador', 'nutricionista', 'admin_sede'), 'ROL_INVALIDO');
  perform privado.exigir(
    privado.es_superadmin()
      or privado.es_miembro(p_gimnasio, array['jefe_admin']::public.rol_membresia[])
      or (p_rol in ('entrenador', 'nutricionista')
          and privado.alcanza_sede(p_sede, array['admin_sede']::public.rol_membresia[])),
    'SIN_PERMISO');
  perform privado.exigir(v_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$', 'EMAIL_INVALIDO');

  select u.id into v_usuario from auth.users u where lower(u.email) = v_email;
  perform privado.exigir(v_usuario is not null, 'CUENTA_INEXISTENTE');
  perform privado.alta_staff_en_sede(v_usuario, p_sede, p_rol);
  return v_usuario;
end;
$$;

create or replace function public.sedes_de_mi_alcance(p_gimnasio uuid)
returns table (id uuid, nombre text, direccion text, zona_horaria text, estado public.estado_sede,
               socios_activos integer, equipo integer, editable boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_todo boolean;
begin
  perform privado.usuario_actual();
  perform privado.exigir(privado.gestiona_cadena(p_gimnasio), 'SIN_PERMISO');
  v_todo := privado.es_superadmin() or privado.es_miembro(p_gimnasio, array['jefe_admin']::public.rol_membresia[]);
  return query
    select s.id, s.nombre, s.direccion, s.zona_horaria, s.estado,
           (select count(distinct m.usuario_id)::int from public.membresia_sede ms join public.membresia m on m.id = ms.membresia_id
             where ms.sede_id = s.id and ms.baja_en is null and m.rol = 'socio' and m.estado = 'activa'),
           (select count(distinct m.usuario_id)::int from public.membresia_sede ms join public.membresia m on m.id = ms.membresia_id
             where ms.sede_id = s.id and ms.baja_en is null and m.rol in ('admin_sede', 'entrenador', 'nutricionista') and m.estado = 'activa'),
           s.estado = 'activa'
      from public.sede s
     where s.gimnasio_id = p_gimnasio
       and (v_todo or privado.alcanza_sede(s.id, array['admin_sede']::public.rol_membresia[]))
     order by s.estado, s.nombre;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Vínculo (D3)
-- -----------------------------------------------------------------------------
create table public.vinculo_nutricionista (
  id uuid primary key default gen_random_uuid(),
  socio_id uuid not null references public.perfil (id) on delete cascade,
  gimnasio_id uuid not null references public.gimnasio (id),
  nutricionista_id uuid not null references public.perfil (id) on delete cascade,
  creado_en timestamptz not null default now(),
  terminado_en timestamptz,
  motivo_fin text check (motivo_fin in ('cambio', 'consentimiento', 'tutor', 'baja_socio', 'baja_nutricionista')),
  aperturas integer not null default 0,
  ultimo_acceso_en timestamptz,
  check (socio_id <> nutricionista_id),
  check ((terminado_en is null) = (motivo_fin is null))
);
create unique index vinculo_nutricionista_vigente_uq on public.vinculo_nutricionista (socio_id, gimnasio_id)
  where terminado_en is null;
create index vinculo_nutricionista_profesional_idx on public.vinculo_nutricionista (nutricionista_id, gimnasio_id)
  where terminado_en is null;
create index vinculo_nutricionista_gimnasio_idx on public.vinculo_nutricionista (gimnasio_id);

alter table public.vinculo_nutricionista enable row level security;
alter table public.vinculo_nutricionista force row level security;
revoke all on public.vinculo_nutricionista from anon, authenticated;
grant select on public.vinculo_nutricionista to authenticated;
create policy vinculo_nutricionista_socio on public.vinculo_nutricionista for select to authenticated
  using (socio_id = (select auth.uid()));

-- ¿Trabaja esa persona como nutricionista en alguna sede del socio?
create function privado.atiende_a(p_nutricionista uuid, p_socio uuid, p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_nutricionista <> p_socio and exists (
    select 1
      from public.membresia mn
      join public.membresia_sede sn on sn.membresia_id = mn.id and sn.baja_en is null
      join public.membresia_sede ss on ss.sede_id = sn.sede_id and ss.baja_en is null
      join public.membresia ms on ms.id = ss.membresia_id
      join public.perfil p on p.id = mn.usuario_id and p.borrado_en is null
     where mn.usuario_id = p_nutricionista and mn.gimnasio_id = p_gimnasio
       and mn.rol = 'nutricionista' and mn.estado = 'activa'
       and ms.usuario_id = p_socio and ms.gimnasio_id = p_gimnasio
       and ms.rol = 'socio' and ms.estado = 'activa')
$$;

-- D4: el nutricionista que hoy puede ver a ese socio, o null.
create function privado.nutricionista_de(p_socio uuid, p_gimnasio uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select v.nutricionista_id
    from public.vinculo_nutricionista v
   where v.socio_id = p_socio and v.gimnasio_id = p_gimnasio and v.terminado_en is null
     and privado.gimnasio_activo(p_gimnasio)
     and privado.tiene_consentimiento(p_socio, p_gimnasio, 'compartir_nutricionista')
     and privado.tiene_consentimiento(p_socio, p_gimnasio, 'registro_nutricional')
     and privado.tutor_vigente_o_mayor(p_socio, p_gimnasio)
     and privado.atiende_a(v.nutricionista_id, p_socio, p_gimnasio)
$$;

create function privado.terminar_vinculo_nutricionista(p_socio uuid, p_gimnasio uuid, p_motivo text) returns void
language sql volatile security definer set search_path = '' as $$
  update public.vinculo_nutricionista set terminado_en = now(), motivo_fin = p_motivo
   where socio_id = p_socio and gimnasio_id = p_gimnasio and terminado_en is null
$$;

create function privado.cortar_vinculos_por_baja() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  if new.rol = 'socio' then
    perform privado.terminar_vinculo_nutricionista(new.usuario_id, new.gimnasio_id, 'baja_socio');
  elsif new.rol = 'nutricionista' then
    update public.vinculo_nutricionista set terminado_en = now(), motivo_fin = 'baja_nutricionista'
     where nutricionista_id = new.usuario_id and gimnasio_id = new.gimnasio_id and terminado_en is null;
  end if;
  return null;
end;
$$;
create trigger membresia_baja_corta_vinculos_nutricionista after update of estado on public.membresia
  for each row when (new.estado = 'baja') execute function privado.cortar_vinculos_por_baja();

-- -----------------------------------------------------------------------------
-- 3. Lo que hace el socio
-- -----------------------------------------------------------------------------
create function public.nutricionistas_disponibles(p_gimnasio uuid)
returns table (usuario_id uuid, nombre text, apellido text, sedes text[])
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[]), 'NO_ES_MIEMBRO');
  return query
    select m.usuario_id,
           coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'),
           coalesce(pc.apellido, u.raw_user_meta_data ->> 'apellido'),
           (select array_agg(s.nombre order by s.nombre)
              from public.membresia_sede ms join public.sede s on s.id = ms.sede_id
             where ms.membresia_id = m.id and ms.baja_en is null)
      from public.membresia m
      join auth.users u on u.id = m.usuario_id
      left join public.perfil_cadena pc on pc.usuario_id = m.usuario_id and pc.gimnasio_id = m.gimnasio_id
     where m.gimnasio_id = p_gimnasio and m.rol = 'nutricionista' and m.estado = 'activa'
       and privado.atiende_a(m.usuario_id, v_uid, p_gimnasio)
     order by 2, 3, 1;
end;
$$;

create function public.elegir_nutricionista(p_gimnasio uuid, p_nutricionista uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[]), 'NO_ES_MIEMBRO');
  perform privado.exigir_cadena_activa(p_gimnasio);
  perform privado.exigir(privado.atiende_a(p_nutricionista, v_uid, p_gimnasio), 'NUTRICIONISTA_NO_DISPONIBLE');
  perform privado.exigir(
    privado.tiene_consentimiento(v_uid, p_gimnasio, 'registro_nutricional')
      and privado.tiene_consentimiento(v_uid, p_gimnasio, 'compartir_nutricionista'),
    'SIN_CONSENTIMIENTO');
  perform privado.exigir(privado.tutor_vigente_o_mayor(v_uid, p_gimnasio), 'REQUIERE_AUTORIZACION_TUTOR');
  -- Dos toques a la vez: el índice único de vigentes es la última barrera.
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || p_gimnasio::text, 55));
  if exists (select 1 from public.vinculo_nutricionista v
              where v.socio_id = v_uid and v.gimnasio_id = p_gimnasio and v.terminado_en is null
                and v.nutricionista_id = p_nutricionista) then
    return;
  end if;
  perform privado.terminar_vinculo_nutricionista(v_uid, p_gimnasio, 'cambio');
  insert into public.vinculo_nutricionista (socio_id, gimnasio_id, nutricionista_id)
  values (v_uid, p_gimnasio, p_nutricionista);
end;
$$;

create function public.mi_nutricionista(p_gimnasio uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[]), 'NO_ES_MIEMBRO');
  return jsonb_build_object(
    'disponibles', (select count(*) from public.nutricionistas_disponibles(p_gimnasio)),
    'vinculo', (
      select jsonb_build_object(
               'nutricionistaId', v.nutricionista_id,
               'nombre', coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'),
               'apellido', coalesce(pc.apellido, u.raw_user_meta_data ->> 'apellido'),
               'sedes', coalesce((select jsonb_agg(s.nombre order by s.nombre)
                                    from public.membresia m
                                    join public.membresia_sede ms on ms.membresia_id = m.id and ms.baja_en is null
                                    join public.sede s on s.id = ms.sede_id
                                   where m.usuario_id = v.nutricionista_id and m.gimnasio_id = p_gimnasio
                                     and m.rol = 'nutricionista'), '[]'::jsonb),
               'desde', v.creado_en,
               'ultimoAcceso', v.ultimo_acceso_en,
               'atiende', privado.atiende_a(v.nutricionista_id, v_uid, p_gimnasio))
        from public.vinculo_nutricionista v
        join auth.users u on u.id = v.nutricionista_id
        left join public.perfil_cadena pc on pc.usuario_id = v.nutricionista_id and pc.gimnasio_id = v.gimnasio_id
       where v.socio_id = v_uid and v.gimnasio_id = p_gimnasio and v.terminado_en is null));
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. Consentimiento y tutor (reemplazan las versiones de C-46; lo nuevo está marcado C-55)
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
  if p_tipo in ('registro_nutricional', 'medidas_corporales', 'compartir_nutricionista') then  -- C-55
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
  -- C-55: sin cualquiera de los dos, el nutricionista de la cadena deja de ver.
  if p_tipo in ('compartir_nutricionista', 'registro_nutricional') then
    perform privado.terminar_vinculo_nutricionista(v_uid, p_gimnasio, 'consentimiento');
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
     and tipo in ('autorizacion_tutor', 'registro_nutricional', 'fotos_ia', 'medidas_corporales', 'compartir_nutricionista');
  perform privado.terminar_vinculo_nutricionista(p_usuario, p_gimnasio, 'tutor');  -- C-55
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

-- -----------------------------------------------------------------------------
-- 5. Permisos de ejecución
-- -----------------------------------------------------------------------------
revoke all on function
  privado.atiende_a(uuid, uuid, uuid), privado.nutricionista_de(uuid, uuid),
  privado.terminar_vinculo_nutricionista(uuid, uuid, text), privado.cortar_vinculos_por_baja()
  from public, anon, authenticated;
revoke all on function
  public.alta_nutricionista_en_sede(uuid, uuid), public.quitar_nutricionista_de_sede(uuid, uuid),
  public.nutricionistas_disponibles(uuid), public.elegir_nutricionista(uuid, uuid), public.mi_nutricionista(uuid)
  from public, anon;
grant execute on function
  public.alta_nutricionista_en_sede(uuid, uuid), public.quitar_nutricionista_de_sede(uuid, uuid),
  public.nutricionistas_disponibles(uuid), public.elegir_nutricionista(uuid, uuid), public.mi_nutricionista(uuid)
  to authenticated;
