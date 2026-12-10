-- C-36: Socios, Equipo y Sedes en el panel del gimnasio (design.md, D2–D8).
-- Abre al Jefe de Administradores y a los admins de sede lo que en C-08 era solo del superadmin
-- (alta masiva, lotes, reenvío, revocación) sin duplicar la lógica: las RPC admin_plataforma_*
-- pasan a ser envoltorios de las genéricas. Ningún dato de alimentación sale de acá (RN-GI-04).

-- -----------------------------------------------------------------------------
-- 1. Helpers de permisos
-- -----------------------------------------------------------------------------
-- ¿Quien llama puede invitar socios en esa cadena (y, si se indica, en esa sede)?
-- Superadmin, Jefe de la cadena, o admin de sede de esa sede. Sin sede: admin de alguna sede de la cadena.
create function privado.puede_invitar_socios(p_gimnasio uuid, p_sede uuid default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select privado.es_superadmin()
      or privado.es_miembro(p_gimnasio, array['jefe_admin']::public.rol_membresia[])
      or (p_sede is null and exists (
            select 1 from public.sede s
             where s.gimnasio_id = p_gimnasio
               and privado.alcanza_sede(s.id, array['admin_sede']::public.rol_membresia[])))
      or (p_sede is not null and exists (
            select 1 from public.sede s
             where s.id = p_sede and s.gimnasio_id = p_gimnasio
               and privado.alcanza_sede(s.id, array['admin_sede']::public.rol_membresia[])));
$$;

-- La misma regla que la política invitacion_select, para las RPC security definer.
create function privado.puede_gestionar_invitacion(p_invitacion uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.invitacion i
     where i.id = p_invitacion
       and (privado.es_superadmin()
            or privado.es_miembro(i.gimnasio_id, array['jefe_admin']::public.rol_membresia[])
            or (i.sede_id is not null and privado.alcanza_sede(i.sede_id, array['admin_sede']::public.rol_membresia[]))));
$$;

-- ¿Quien llama es staff de gestión (superadmin, jefe o admin de alguna sede) de la cadena?
create function privado.gestiona_cadena(p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select privado.puede_invitar_socios(p_gimnasio, null);
$$;

revoke all on function privado.puede_invitar_socios(uuid, uuid), privado.puede_gestionar_invitacion(uuid),
  privado.gestiona_cadena(uuid) from public, anon;
grant execute on function privado.puede_invitar_socios(uuid, uuid), privado.puede_gestionar_invitacion(uuid),
  privado.gestiona_cadena(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Socios del alcance (D2) y baja (D3)
-- -----------------------------------------------------------------------------
-- Una sede "cuenta" para un socio si está abierta o si se cerró con su baja (así el admin
-- de esa sede lo sigue viendo en baja).
create function public.socios_de_mi_alcance(
  p_gimnasio uuid, p_busqueda text default null, p_sede uuid default null, p_estado text default null,
  p_limite integer default 50, p_desde integer default 0
)
returns table (membresia_id uuid, usuario_id uuid, nombre text, apellido text, email text,
               estado public.estado_membresia, alta_en timestamptz, baja_en timestamptz, sedes jsonb, total bigint)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_todo boolean;
  v_busqueda text := nullif(privado.normalizar(coalesce(p_busqueda, '')), '');
begin
  perform privado.usuario_actual();
  perform privado.exigir(privado.gestiona_cadena(p_gimnasio), 'SIN_PERMISO');
  v_todo := privado.es_superadmin() or privado.es_miembro(p_gimnasio, array['jefe_admin']::public.rol_membresia[]);

  return query
    with socios as (
      select m.id, m.usuario_id, m.estado, m.alta_en, m.baja_en,
             coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre') as nombre,
             coalesce(pc.apellido, u.raw_user_meta_data ->> 'apellido') as apellido,
             u.email::text as email,
             coalesce((
               select jsonb_agg(jsonb_build_object('id', s.id, 'nombre', s.nombre) order by s.nombre)
                 from public.membresia_sede ms join public.sede s on s.id = ms.sede_id
                where ms.membresia_id = m.id
                  and (ms.baja_en is null or ms.baja_en = m.baja_en)), '[]'::jsonb) as sedes
        from public.membresia m
        join public.perfil p on p.id = m.usuario_id and p.borrado_en is null
        join auth.users u on u.id = m.usuario_id
        left join public.perfil_cadena pc on pc.usuario_id = m.usuario_id and pc.gimnasio_id = m.gimnasio_id
       where m.gimnasio_id = p_gimnasio
         and m.rol = 'socio'
         and (nullif(p_estado, '') is null or m.estado::text = p_estado)
         and (v_todo or exists (
               select 1 from public.membresia_sede ms
                where ms.membresia_id = m.id
                  and (ms.baja_en is null or ms.baja_en = m.baja_en)
                  and privado.alcanza_sede(ms.sede_id, array['admin_sede']::public.rol_membresia[])))
         and (p_sede is null or exists (
               select 1 from public.membresia_sede ms
                where ms.membresia_id = m.id and ms.sede_id = p_sede
                  and (ms.baja_en is null or ms.baja_en = m.baja_en)))
    )
    select s.id, s.usuario_id, s.nombre, s.apellido, s.email, s.estado, s.alta_en, s.baja_en, s.sedes,
           count(*) over ()
      from socios s
     where v_busqueda is null
        or privado.normalizar(concat_ws(' ', s.nombre, s.apellido, s.email)) like '%' || v_busqueda || '%'
     order by s.apellido, s.nombre, s.email
     limit least(greatest(coalesce(p_limite, 50), 1), 200)
    offset greatest(coalesce(p_desde, 0), 0);
end;
$$;

-- Baja: no borra datos (RN-TE-02). Se reactiva canjeando una invitación nueva.
create function public.dar_de_baja_socio(p_membresia uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_m public.membresia%rowtype;
  v_ahora timestamptz := now();
begin
  select * into v_m from public.membresia m where m.id = p_membresia for update;
  perform privado.exigir(found, 'MEMBRESIA_INEXISTENTE');
  perform privado.exigir_cadena_activa(v_m.gimnasio_id);
  perform privado.exigir(
    privado.es_superadmin()
      or privado.es_miembro(v_m.gimnasio_id, array['jefe_admin']::public.rol_membresia[])
      -- Admin de una sede del socio (abierta, o cerrada con su baja: así ve el error claro).
      or exists (select 1 from public.membresia_sede ms
                  where ms.membresia_id = v_m.id
                    and (ms.baja_en is null or ms.baja_en = v_m.baja_en)
                    and privado.alcanza_sede(ms.sede_id, array['admin_sede']::public.rol_membresia[])),
    'SIN_PERMISO');
  perform privado.exigir(v_m.usuario_id <> v_uid, 'NO_PODES_DARTE_DE_BAJA');
  perform privado.exigir(v_m.rol = 'socio', 'NO_ES_SOCIO');
  perform privado.exigir(v_m.estado = 'activa', 'YA_ESTA_DE_BAJA');

  update public.membresia set estado = 'baja', baja_en = v_ahora where id = v_m.id;
  update public.membresia_sede set baja_en = v_ahora where membresia_id = v_m.id and baja_en is null;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Alta masiva, lotes, envíos y revocación para el staff (D4)
-- -----------------------------------------------------------------------------
create policy lote_alta_select_staff on public.lote_alta for select to authenticated
  using (privado.es_miembro(gimnasio_id, array['jefe_admin']::public.rol_membresia[])
         or creado_por = (select auth.uid()));

create function public.revisar_alta_masiva(p_gimnasio uuid, p_emails text[])
returns table (email text, motivo text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.usuario_actual();
  perform privado.exigir(privado.puede_invitar_socios(p_gimnasio, null), 'SIN_PERMISO');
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
-- Para el admin de sede, una fila de una sede fuera de su alcance es SEDE_FUERA_DE_ALCANCE.
create function public.alta_masiva(
  p_gimnasio uuid, p_nombre_archivo text, p_filas jsonb, p_filas_con_error integer
) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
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
  perform privado.exigir(privado.puede_invitar_socios(p_gimnasio, null), 'SIN_PERMISO');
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
    elsif not privado.puede_invitar_socios(p_gimnasio, v_sede) then
      v_motivo := 'SEDE_FUERA_DE_ALCANCE';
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
  perform privado.registrar_si_superadmin('alta_masiva', p_gimnasio, jsonb_build_object(
    'loteId', v_lote, 'invitadas', v_invitadas, 'salteadas', jsonb_array_length(v_salteadas),
    'filasConError', greatest(coalesce(p_filas_con_error, 0), 0)));

  return jsonb_build_object('loteId', v_lote, 'invitadas', v_invitadas, 'salteadas', v_salteadas);
end;
$$;

-- Resultado de un envío: sin error, suma un envío; con error, lo guarda (el último envío no cambia).
create function public.registrar_envios(p_ids uuid[], p_error text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.usuario_actual();
  perform privado.exigir(
    not exists (select 1 from unnest(p_ids) x where not privado.puede_gestionar_invitacion(x)), 'SIN_PERMISO');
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

-- Deja listas para (re)enviar las que corresponda y devuelve sus ids: individuales, sin canjear,
-- no revocadas y sin un mail en los últimos 10 minutos. Las vencidas se renuevan por 30 días.
create function public.preparar_reenvio(p_ids uuid[]) returns table (id uuid)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ids uuid[];
  v_gimnasio uuid;
begin
  perform privado.usuario_actual();
  perform privado.exigir(
    not exists (select 1 from unnest(p_ids) x where not privado.puede_gestionar_invitacion(x)), 'SIN_PERMISO');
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
  perform privado.registrar_si_superadmin('reenviar_invitaciones', v_gimnasio,
    jsonb_build_object('cantidad', cardinality(v_ids)));
  return query select unnest(v_ids);
end;
$$;

-- Personas de un lote con su estado. El admin de sede ve solo las filas de sus sedes.
create function public.invitaciones_del_lote(p_lote uuid)
returns table (id uuid, nombre text, email text, sede_id uuid, sede text, codigo text, estado text,
               enviada_en timestamptz, envios integer, error_envio text, vence_en timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_gimnasio uuid;
begin
  perform privado.usuario_actual();
  select l.gimnasio_id into v_gimnasio from public.lote_alta l where l.id = p_lote;
  perform privado.exigir(v_gimnasio is not null and privado.gestiona_cadena(v_gimnasio), 'SIN_PERMISO');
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
       and privado.puede_gestionar_invitacion(i.id)
     order by i.nombre_invitado, i.email;
end;
$$;

-- Lotes de una cadena (más nuevo primero). El Jefe y el superadmin ven todos; el admin, los que creó.
create function public.lotes_de_alta(p_gimnasio uuid)
returns table (id uuid, nombre_archivo text, invitadas integer, salteadas integer, filas_con_error integer,
               sumadas integer, creado_en timestamptz, creado_por text)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_todo boolean;
begin
  perform privado.exigir(privado.gestiona_cadena(p_gimnasio), 'SIN_PERMISO');
  v_todo := privado.es_superadmin() or privado.es_miembro(p_gimnasio, array['jefe_admin']::public.rol_membresia[]);
  return query
    select l.id, l.nombre_archivo, l.invitadas, l.salteadas, l.filas_con_error,
           (select count(*)::int from public.invitacion i
             where i.lote_id = l.id and i.usos >= coalesce(i.usos_max, 2147483647)),
           l.creado_en, u.email::text
      from public.lote_alta l
      left join auth.users u on u.id = l.creado_por
     where l.gimnasio_id = p_gimnasio
       and (v_todo or l.creado_por = v_uid)
     order by l.creado_en desc, l.id;
end;
$$;

create function public.revocar_invitacion(p_invitacion uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_gimnasio uuid;
begin
  perform privado.usuario_actual();
  perform privado.exigir(privado.puede_gestionar_invitacion(p_invitacion), 'SIN_PERMISO');
  update public.invitacion set revocada_en = coalesce(revocada_en, now())
   where id = p_invitacion returning gimnasio_id into v_gimnasio;
  perform privado.registrar_si_superadmin('revocar_invitacion', v_gimnasio, jsonb_build_object('invitacionId', p_invitacion));
end;
$$;

-- Las RPC de plataforma (C-08) pasan a ser envoltorios: superadmin primero, misma lógica.
create or replace function public.admin_plataforma_revisar_alta_masiva(p_gimnasio uuid, p_emails text[])
returns table (email text, motivo text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  return query select * from public.revisar_alta_masiva(p_gimnasio, p_emails);
end;
$$;

create or replace function public.admin_plataforma_alta_masiva(
  p_gimnasio uuid, p_nombre_archivo text, p_filas jsonb, p_filas_con_error integer
) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  return public.alta_masiva(p_gimnasio, p_nombre_archivo, p_filas, p_filas_con_error);
end;
$$;

create or replace function public.admin_plataforma_registrar_envios(p_ids uuid[], p_error text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  perform public.registrar_envios(p_ids, p_error);
end;
$$;

create or replace function public.admin_plataforma_preparar_reenvio(p_ids uuid[]) returns table (id uuid)
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  return query select * from public.preparar_reenvio(p_ids);
end;
$$;

create or replace function public.admin_plataforma_invitaciones_lote(p_lote uuid)
returns table (id uuid, nombre text, email text, sede_id uuid, sede text, codigo text, estado text,
               enviada_en timestamptz, envios integer, error_envio text, vence_en timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  return query select * from public.invitaciones_del_lote(p_lote);
end;
$$;

create or replace function public.admin_plataforma_lotes(p_gimnasio uuid)
returns table (id uuid, nombre_archivo text, invitadas integer, salteadas integer, filas_con_error integer,
               sumadas integer, creado_en timestamptz, creado_por text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  return query select * from public.lotes_de_alta(p_gimnasio);
end;
$$;

create or replace function public.admin_plataforma_revocar_invitacion(p_invitacion uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  perform privado.exigir(exists (select 1 from public.invitacion i where i.id = p_invitacion), 'INVITACION_INEXISTENTE');
  perform public.revocar_invitacion(p_invitacion);
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. crear_invitacion con el nombre de la persona (D5)
-- -----------------------------------------------------------------------------
drop function public.crear_invitacion(uuid, public.rol_membresia, uuid, integer, timestamptz, text);
create function public.crear_invitacion(
  p_gimnasio uuid,
  p_rol public.rol_membresia,
  p_sede uuid,
  p_usos_max integer,
  p_vence_en timestamptz,
  p_email text,
  p_nombre text default null
)
returns table (id uuid, codigo text)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_email text := nullif(lower(trim(p_email)), '');
  v_nombre text := nullif(trim(p_nombre), '');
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
  perform privado.exigir(v_nombre is null or (v_email is not null and length(v_nombre) <= 120), 'NOMBRE_INVALIDO');

  v_codigo := privado.nuevo_codigo_invitacion();
  insert into public.invitacion (gimnasio_id, sede_id, codigo, email, rol, usos_max, vence_en, creada_por, nombre_invitado)
  values (p_gimnasio, p_sede, v_codigo, v_email, p_rol, p_usos_max, p_vence_en, (select auth.uid()), v_nombre)
  returning invitacion.id into v_id;

  perform privado.registrar_si_superadmin('crear_invitacion', p_gimnasio, jsonb_build_object(
    'invitacionId', v_id, 'rol', p_rol, 'sedeId', p_sede, 'usosMax', p_usos_max, 'individual', v_email is not null));
  return query select v_id, v_codigo;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Equipo (D7) y sedes (D8)
-- -----------------------------------------------------------------------------
-- Una fila por membresía de staff activa. El Jefe ve todo el equipo; el admin, el de sus sedes.
create function public.equipo_de_mi_alcance(p_gimnasio uuid)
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
       and m.rol in ('jefe_admin', 'admin_sede', 'entrenador')
       and (v_todo or (m.rol <> 'jefe_admin' and privado.admin_alcanza_membresia(m.id)))
     order by 6, 4, 3;
end;
$$;

-- Suma a una cuenta existente como entrenador o admin de sede. Sin cuenta, CUENTA_INEXISTENTE
-- sin crear nada: la Server Action crea la cuenta en el servidor y vuelve a llamar.
create function public.sumar_al_equipo(p_gimnasio uuid, p_email text, p_rol public.rol_membresia, p_sede uuid)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_usuario uuid;
begin
  perform privado.usuario_actual();
  perform privado.exigir_cadena_activa(p_gimnasio);
  perform privado.exigir(privado.gimnasio_de_sede(p_sede) = p_gimnasio, 'SEDE_DE_OTRA_CADENA');
  perform privado.exigir(p_rol in ('entrenador', 'admin_sede'), 'ROL_INVALIDO');
  perform privado.exigir(
    privado.es_superadmin()
      or privado.es_miembro(p_gimnasio, array['jefe_admin']::public.rol_membresia[])
      or (p_rol = 'entrenador' and privado.alcanza_sede(p_sede, array['admin_sede']::public.rol_membresia[])),
    'SIN_PERMISO');
  perform privado.exigir(v_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$', 'EMAIL_INVALIDO');

  select u.id into v_usuario from auth.users u where lower(u.email) = v_email;
  perform privado.exigir(v_usuario is not null, 'CUENTA_INEXISTENTE');
  perform privado.alta_staff_en_sede(v_usuario, p_sede, p_rol);
  return v_usuario;
end;
$$;

-- Sedes con cuántos socios activos y cuántas personas del equipo tiene cada una.
-- El Jefe ve todas (y edita las activas); el admin, solo las suyas.
create function public.sedes_de_mi_alcance(p_gimnasio uuid)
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
             where ms.sede_id = s.id and ms.baja_en is null and m.rol in ('admin_sede', 'entrenador') and m.estado = 'activa'),
           s.estado = 'activa'
      from public.sede s
     where s.gimnasio_id = p_gimnasio
       and (v_todo or privado.alcanza_sede(s.id, array['admin_sede']::public.rol_membresia[]))
     order by s.estado, s.nombre;
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. Permisos de ejecución: solo usuarios con sesión (cada RPC valida el alcance).
-- -----------------------------------------------------------------------------
revoke all on function
  public.socios_de_mi_alcance(uuid, text, uuid, text, integer, integer),
  public.dar_de_baja_socio(uuid),
  public.revisar_alta_masiva(uuid, text[]),
  public.alta_masiva(uuid, text, jsonb, integer),
  public.registrar_envios(uuid[], text),
  public.preparar_reenvio(uuid[]),
  public.invitaciones_del_lote(uuid),
  public.lotes_de_alta(uuid),
  public.revocar_invitacion(uuid),
  public.crear_invitacion(uuid, public.rol_membresia, uuid, integer, timestamptz, text, text),
  public.equipo_de_mi_alcance(uuid),
  public.sumar_al_equipo(uuid, text, public.rol_membresia, uuid),
  public.sedes_de_mi_alcance(uuid)
from public, anon;
grant execute on function
  public.socios_de_mi_alcance(uuid, text, uuid, text, integer, integer),
  public.dar_de_baja_socio(uuid),
  public.revisar_alta_masiva(uuid, text[]),
  public.alta_masiva(uuid, text, jsonb, integer),
  public.registrar_envios(uuid[], text),
  public.preparar_reenvio(uuid[]),
  public.invitaciones_del_lote(uuid),
  public.lotes_de_alta(uuid),
  public.revocar_invitacion(uuid),
  public.crear_invitacion(uuid, public.rol_membresia, uuid, integer, timestamptz, text, text),
  public.equipo_de_mi_alcance(uuid),
  public.sumar_al_equipo(uuid, text, public.rol_membresia, uuid),
  public.sedes_de_mi_alcance(uuid)
to authenticated;
