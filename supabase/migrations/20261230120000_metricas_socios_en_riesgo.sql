-- C-42 metricas-socios-en-riesgo (governance ALTO, aprobado por el usuario el 2026-12-12).
--   D1  Solo se leen membresía, sedes y la fecha de los entrenamientos: nunca alimentación.
--   D2  El riesgo se calcula en el momento; privado.socios_en_riesgo es el segmento que usa C-43.
--   D3  Por sede se cuenta a los socios según sus sedes habituales.
--   D4  Tres RPC: métricas (solo agregados), lista de riesgo y umbral.
--   D5  Con menos de 5 socios no se devuelven métricas.
--   D7  Al volver después de una baja se renueva la fecha de alta.

alter table public.gimnasio
  add column dias_riesgo smallint not null default 10 check (dias_riesgo between 5 and 60); -- RN-GI-01

-- D8: las métricas filtran por cadena y fecha.
drop index public.entrenamiento_gimnasio_idx;
create index entrenamiento_gimnasio_idx on public.entrenamiento (gimnasio_id, inicio);

-- -----------------------------------------------------------------------------
-- 1. Alcance
-- -----------------------------------------------------------------------------
-- Jefe o admin de sede de la cadena; con sede, además tiene que alcanzarla. El superadmin no:
-- nunca ve entrenamientos.
create function privado.exigir_metricas(p_gimnasio uuid, p_sede uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.usuario_actual();
  perform privado.exigir(
    privado.es_miembro(p_gimnasio, array['jefe_admin', 'admin_sede']::public.rol_membresia[]), 'SIN_PERMISO');
  if p_sede is not null then
    perform privado.exigir(
      privado.gimnasio_de_sede(p_sede) = p_gimnasio
        and privado.alcanza_sede(p_sede, array['jefe_admin', 'admin_sede']::public.rol_membresia[]),
      'SIN_PERMISO');
  end if;
  perform privado.exigir(privado.gimnasio_activo(p_gimnasio), 'CADENA_SUSPENDIDA');
end;
$$;

-- Membresías de socio (activas o de baja) que entran en el alcance. Una sede cuenta si está
-- abierta o si se cerró con la baja, como en socios_de_mi_alcance (C-36).
create function privado.socios_del_alcance(p_gimnasio uuid, p_sede uuid)
returns setof public.membresia
language sql stable security definer set search_path = '' as $$
  select m.*
    from public.membresia m
    join public.perfil p on p.id = m.usuario_id and p.borrado_en is null
   where m.gimnasio_id = p_gimnasio and m.rol = 'socio'
     and (
       case
         when p_sede is not null then exists (
           select 1 from public.membresia_sede ms
            where ms.membresia_id = m.id and ms.sede_id = p_sede and (ms.baja_en is null or ms.baja_en = m.baja_en))
         when (select privado.es_miembro(p_gimnasio, array['jefe_admin']::public.rol_membresia[])) then true
         else exists (
           select 1 from public.membresia_sede ms
            where ms.membresia_id = m.id and (ms.baja_en is null or ms.baja_en = m.baja_en)
              and privado.alcanza_sede(ms.sede_id, array['admin_sede']::public.rol_membresia[]))
       end);
$$;

-- RN-GI-01: socios activos que llevan `dias_riesgo` días o más desde su último entrenamiento que
-- cuenta o, si es posterior, desde su alta. No mira quién llama: el alcance lo pone quien la usa.
create function privado.socios_en_riesgo(p_gimnasio uuid)
returns table (membresia_id uuid, usuario_id uuid, alta date, ultimo date, dias integer)
language sql stable security definer set search_path = '' as $$
  select x.id, x.usuario_id, x.alta, x.ultimo, x.hoy - greatest(x.ultimo, x.alta)
    from (
      select m.id, m.usuario_id, g.dias_riesgo,
             (now() at time zone g.zona_horaria)::date as hoy,
             (m.alta_en at time zone g.zona_horaria)::date as alta,
             (u.inicio at time zone g.zona_horaria)::date as ultimo
        from public.gimnasio g
        join public.membresia m on m.gimnasio_id = g.id and m.rol = 'socio' and m.estado = 'activa'
        left join lateral (
          select e.inicio from public.entrenamiento e
           where e.usuario_id = m.usuario_id and e.gimnasio_id = g.id
             and e.borrado_en is null and e.fin is not null and e.series_total > 0
           order by e.inicio desc limit 1) u on true
       where g.id = p_gimnasio) x
   where x.hoy - greatest(x.ultimo, x.alta) >= x.dias_riesgo;
$$;
revoke all on function privado.exigir_metricas(uuid, uuid), privado.socios_del_alcance(uuid, uuid),
  privado.socios_en_riesgo(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. RPC del panel
-- -----------------------------------------------------------------------------
create function public.socios_en_riesgo_panel(
  p_gimnasio uuid, p_sede uuid default null, p_tramo text default null,
  p_limite integer default 50, p_desde integer default 0
)
returns table (membresia_id uuid, nombre text, apellido text, email text, sedes jsonb, alta date,
               ultimo_entrenamiento date, dias_sin_entrenar integer, total bigint)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform privado.exigir_metricas(p_gimnasio, p_sede);
  perform privado.exigir(
    p_tramo is null or p_tramo in ('hasta_30', 'de_31_a_60', 'mas_de_60', 'sin_entrenamientos'), 'DATOS_INVALIDOS');

  return query
    select r.membresia_id,
           coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'),
           coalesce(pc.apellido, u.raw_user_meta_data ->> 'apellido'),
           u.email::text,
           coalesce((
             select jsonb_agg(jsonb_build_object('id', s.id, 'nombre', s.nombre) order by s.nombre)
               from public.membresia_sede ms join public.sede s on s.id = ms.sede_id
              where ms.membresia_id = r.membresia_id and ms.baja_en is null), '[]'::jsonb),
           r.alta, r.ultimo, r.dias, count(*) over ()
      from privado.socios_en_riesgo(p_gimnasio) r
      join privado.socios_del_alcance(p_gimnasio, p_sede) a on a.id = r.membresia_id
      join auth.users u on u.id = r.usuario_id
      left join public.perfil_cadena pc on pc.usuario_id = r.usuario_id and pc.gimnasio_id = p_gimnasio
     where case p_tramo
             when 'hasta_30' then r.ultimo is not null and r.dias <= 30
             when 'de_31_a_60' then r.ultimo is not null and r.dias between 31 and 60
             when 'mas_de_60' then r.ultimo is not null and r.dias > 60
             when 'sin_entrenamientos' then r.ultimo is null
             else true
           end
     order by (r.ultimo is null), r.dias, 3, 2, 4
     limit least(greatest(coalesce(p_limite, 50), 1), 200)
    offset greatest(coalesce(p_desde, 0), 0);
end;
$$;

-- Solo agregados (RN-GI-04): sin personas y sin alimentación.
create function public.metricas_del_gimnasio(p_gimnasio uuid, p_sede uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' set work_mem = '32MB' as $$
declare
  v_zona text;
  v_umbral smallint;
  v_hoy date;
  v_lunes date;
  v_socios integer;
  v_en_riesgo bigint;
  v_base jsonb;
  v_datos jsonb;
begin
  perform privado.exigir_metricas(p_gimnasio, p_sede);
  select g.zona_horaria, g.dias_riesgo into v_zona, v_umbral from public.gimnasio g where g.id = p_gimnasio;
  v_hoy := (now() at time zone v_zona)::date;
  v_lunes := date_trunc('week', v_hoy::timestamp)::date;

  select count(*) filter (where a.estado = 'activa') into v_socios
    from privado.socios_del_alcance(p_gimnasio, p_sede) a;
  select count(*) into v_en_riesgo
    from privado.socios_en_riesgo(p_gimnasio) r
    join privado.socios_del_alcance(p_gimnasio, p_sede) a on a.id = r.membresia_id;

  v_base := jsonb_build_object('hoy', v_hoy, 'socios', v_socios, 'suficientes', v_socios >= 5,
    'enRiesgo', v_en_riesgo, 'umbral', v_umbral);
  if v_socios < 5 then
    return v_base || jsonb_build_object('semanas', '[]'::jsonb, 'horarios', '[]'::jsonb,
      'semanasDeHorarios', 0, 'retencion', '[]'::jsonb);
  end if;

  with socios as materialized (
    select a.usuario_id,
           (a.alta_en at time zone v_zona)::date as alta,
           (a.baja_en at time zone v_zona)::date as baja
      from privado.socios_del_alcance(p_gimnasio, p_sede) a
  ),
  -- Las 12 semanas completas y la semana en curso.
  entrenos as materialized (
    select x.usuario_id, x.local, x.local::date as fecha
      from (
        select e.usuario_id, e.inicio at time zone v_zona as local
          from public.entrenamiento e
          join (select distinct usuario_id from socios) s on s.usuario_id = e.usuario_id
         where e.gimnasio_id = p_gimnasio and e.inicio >= (v_lunes - 84)::timestamp at time zone v_zona
           and e.borrado_en is null and e.fin is not null and e.series_total > 0) x
  ),
  -- Semanas completas desde el primer entrenamiento, hasta 12.
  historia as (
    select case
             when exists (
               select 1 from public.entrenamiento e
                where e.gimnasio_id = p_gimnasio and e.inicio < (v_lunes - 84)::timestamp at time zone v_zona
                  and e.borrado_en is null and e.fin is not null and e.series_total > 0
                  and e.usuario_id in (select usuario_id from socios)) then 12
             else coalesce((select greatest(0, (v_lunes - date_trunc('week', min(fecha)::timestamp)::date) / 7)
                              from entrenos), 0)
           end as n
  ),
  semanas as (
    select v_lunes - 7 * i as lunes from historia, generate_series(0, historia.n) as i
  ),
  -- Una fila por socio y semana: el resto de las cuentas semanales sale de acá.
  usuario_semana as materialized (
    select usuario_id, date_trunc('week', local)::date as lunes, count(*) as n
      from entrenos
     group by 1, 2
  ),
  uso as (
    select lunes, count(*) as activos, sum(n) as entrenamientos from usuario_semana group by lunes
  ),
  -- Socios de cada semana: con membresía en ella, o que entrenaron (así activos <= socios).
  miembros as (
    select w.lunes, s.usuario_id
      from semanas w join socios s on s.alta <= w.lunes + 6 and (s.baja is null or s.baja >= w.lunes)
    union
    select lunes, usuario_id from usuario_semana
  ),
  por_semana as (
    select w.lunes, coalesce(t.socios, 0) as socios, coalesce(u.activos, 0) as activos,
           coalesce(u.entrenamientos, 0) as entrenamientos
      from semanas w
      left join (select lunes, count(*) as socios from miembros group by lunes) t using (lunes)
      left join uso u using (lunes)
  ),
  horarios as (
    select extract(isodow from e.local)::integer as dia,
           (extract(hour from e.local)::integer / 2) * 2 as franja,
           count(*) as entrenamientos
      from entrenos e, historia
     where e.fecha >= v_lunes - 7 * historia.n and e.fecha < v_lunes
     group by 1, 2
  ),
  -- D6: retenido = activo en el día N y con un entrenamiento en los 14 días anteriores.
  grupos as (
    select n.dias, s.usuario_id, s.alta + n.dias as dia_n, s.baja is null or s.baja > s.alta + n.dias as activo
      from (values (30), (60), (90)) as n(dias)
      join socios s on s.alta between v_hoy - 365 and v_hoy - n.dias
  ),
  -- Una búsqueda en el índice por socio y plazo (usuario, cadena, inicio).
  retenidos as (
    select g.dias
      from grupos g
     where g.activo
       and exists (
         select 1 from public.entrenamiento e
          where e.usuario_id = g.usuario_id and e.gimnasio_id = p_gimnasio
            and e.inicio >= (g.dia_n - 14)::timestamp at time zone v_zona
            and e.inicio < (g.dia_n + 1)::timestamp at time zone v_zona
            and e.borrado_en is null and e.fin is not null and e.series_total > 0)
  ),
  retencion as (
    select n.dias,
           (select count(*) from grupos g where g.dias = n.dias) as grupo,
           (select count(*) from retenidos r where r.dias = n.dias) as retenidos
      from (values (30), (60), (90)) as n(dias)
  )
  select jsonb_build_object(
           'semanas', (select jsonb_agg(to_jsonb(p) order by p.lunes) from por_semana p),
           'horarios', coalesce((select jsonb_agg(to_jsonb(h) order by h.dia, h.franja) from horarios h), '[]'::jsonb),
           'semanasDeHorarios', (select n from historia),
           'retencion', (select jsonb_agg(jsonb_build_object('dias', r.dias, 'grupo', r.grupo,
                           'retenidos', case when r.grupo >= 5 then r.retenidos end) order by r.dias)
                           from retencion r))
    into v_datos;
  return v_base || v_datos;
end;
$$;

create function public.panel_guardar_umbral_riesgo(p_gimnasio uuid, p_dias integer) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.usuario_actual();
  perform privado.exigir(privado.es_miembro(p_gimnasio, array['jefe_admin']::public.rol_membresia[]), 'SIN_PERMISO');
  perform privado.exigir(privado.gimnasio_activo(p_gimnasio), 'CADENA_SUSPENDIDA');
  perform privado.exigir(p_dias between 5 and 60, 'DATOS_INVALIDOS');
  update public.gimnasio set dias_riesgo = p_dias where id = p_gimnasio;
end;
$$;

revoke all on function public.socios_en_riesgo_panel(uuid, uuid, text, integer, integer),
  public.metricas_del_gimnasio(uuid, uuid), public.panel_guardar_umbral_riesgo(uuid, integer) from public, anon;
grant execute on function public.socios_en_riesgo_panel(uuid, uuid, text, integer, integer),
  public.metricas_del_gimnasio(uuid, uuid), public.panel_guardar_umbral_riesgo(uuid, integer) to authenticated;

-- -----------------------------------------------------------------------------
-- 3. Alta renovada al volver (D7)
-- -----------------------------------------------------------------------------
create or replace function privado.aplicar_invitacion(p_inv public.invitacion, p_usuario uuid) returns text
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
    update public.membresia set estado = 'activa', baja_en = null, alta_en = now() where id = v_membresia.id;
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
