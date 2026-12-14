-- C-43 push-avisos-recordatorios-resumen (governance ALTO, plan aprobado por el usuario el 2026-12-13).
--   D1  Cuatro tablas con RLS; el socio lee lo suyo, el admin lee solo avisos y nunca nada del socio.
--   D2  La entrega va por cola: la base crea notificaciones y `enviar-push` las manda a Expo.
--   D3  Ninguna push lleva datos de alimentación, medidas ni contenido de entrenamientos.
--   D4  Avisos segmentados (cadena o sede, todos o en riesgo) con límite de 5 por día.
--   D6  Resumen de los lunes a las 9:00 de la zona de la cadena; los números se calculan al abrirlo.
--   D10 Dispositivos, preferencias y notificaciones entran en la exportación y el borrado del titular.

-- -----------------------------------------------------------------------------
-- 1. Tablas (D1)
-- -----------------------------------------------------------------------------
create type public.tipo_notificacion as enum ('aviso', 'comentario', 'resumen');
create type public.estado_push as enum ('pendiente', 'enviada', 'omitida', 'fallida');

-- Un token pertenece a una persona y a una cadena (DD-13: una app por cadena).
create table public.dispositivo_push (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfil (id) on delete cascade,
  gimnasio_id uuid not null references public.gimnasio (id),
  expo_token text not null unique check (expo_token ~ '^(Expo|Exponent)PushToken\[.+\]$' and length(expo_token) <= 200),
  plataforma text not null check (plataforma in ('ios', 'android')),
  creado_en timestamptz not null default now(),
  ultimo_uso timestamptz not null default now()
);
create index dispositivo_push_usuario_idx on public.dispositivo_push (usuario_id, gimnasio_id);
create index dispositivo_push_gimnasio_idx on public.dispositivo_push (gimnasio_id);

-- Sin fila valen los valores por defecto: todo encendido.
create table public.preferencia_notificacion (
  usuario_id uuid not null references public.perfil (id) on delete cascade,
  gimnasio_id uuid not null references public.gimnasio (id),
  avisos boolean not null default true,
  comentarios boolean not null default true,
  resumen boolean not null default true,
  actualizado_en timestamptz not null default now(),
  primary key (usuario_id, gimnasio_id)
);
create index preferencia_notificacion_gimnasio_idx on public.preferencia_notificacion (gimnasio_id);
create trigger preferencia_notificacion_actualizado_en before update on public.preferencia_notificacion
  for each row execute function privado.tocar_actualizado_en();

-- Lo escribe el gimnasio; un aviso enviado no se edita ni se borra.
create table public.aviso (
  id uuid primary key default gen_random_uuid(),
  gimnasio_id uuid not null references public.gimnasio (id),
  sede_id uuid references public.sede (id),
  solo_en_riesgo boolean not null default false,
  titulo text not null check (titulo = btrim(titulo) and length(titulo) between 1 and 60),
  cuerpo text not null check (cuerpo = btrim(cuerpo) and length(cuerpo) between 1 and 300),
  creado_por uuid references public.perfil (id) on delete set null,
  creado_en timestamptz not null default now(),
  enviado_en timestamptz,
  destinatarios integer not null default 0 check (destinatarios >= 0)
);
create index aviso_gimnasio_idx on public.aviso (gimnasio_id, creado_en desc);
create index aviso_sede_idx on public.aviso (sede_id) where sede_id is not null;
create index aviso_creado_por_idx on public.aviso (creado_por) where creado_por is not null;

-- El texto se arma al mostrarla desde el aviso o el comentario; el resumen guarda solo la semana.
create table public.notificacion (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfil (id) on delete cascade,
  gimnasio_id uuid not null references public.gimnasio (id),
  tipo public.tipo_notificacion not null,
  aviso_id uuid references public.aviso (id) on delete cascade,
  comentario_id uuid references public.comentario (id) on delete cascade,
  semana date,
  creada_en timestamptz not null default now(),
  leida_en timestamptz,
  push_estado public.estado_push not null default 'pendiente',
  push_intentos smallint not null default 0,
  push_reclamada_en timestamptz,
  push_enviada_en timestamptz,
  constraint notificacion_referencia check (
    (tipo = 'aviso' and aviso_id is not null and comentario_id is null and semana is null)
    or (tipo = 'comentario' and comentario_id is not null and aviso_id is null and semana is null)
    or (tipo = 'resumen' and semana is not null and aviso_id is null and comentario_id is null))
);
create index notificacion_usuario_idx on public.notificacion (usuario_id, gimnasio_id, creada_en desc);
create index notificacion_gimnasio_idx on public.notificacion (gimnasio_id);
create index notificacion_aviso_idx on public.notificacion (aviso_id) where aviso_id is not null;
create index notificacion_cola_idx on public.notificacion (creada_en) where push_estado = 'pendiente';
create unique index notificacion_resumen_uk on public.notificacion (usuario_id, gimnasio_id, semana) where tipo = 'resumen';
create unique index notificacion_comentario_uk on public.notificacion (comentario_id) where tipo = 'comentario';

alter table public.dispositivo_push enable row level security;
alter table public.dispositivo_push force row level security;
alter table public.preferencia_notificacion enable row level security;
alter table public.preferencia_notificacion force row level security;
alter table public.aviso enable row level security;
alter table public.aviso force row level security;
alter table public.notificacion enable row level security;
alter table public.notificacion force row level security;

-- Todo se escribe por RPC: las tablas solo se leen.
revoke all on public.dispositivo_push, public.preferencia_notificacion, public.aviso, public.notificacion from anon, authenticated;
grant select on public.dispositivo_push, public.preferencia_notificacion, public.aviso, public.notificacion to authenticated;

create policy dispositivo_push_select on public.dispositivo_push for select to authenticated
  using (usuario_id = (select auth.uid()));
create policy preferencia_notificacion_select on public.preferencia_notificacion for select to authenticated
  using (usuario_id = (select auth.uid()));
create policy notificacion_select on public.notificacion for select to authenticated
  using (usuario_id = (select auth.uid()));
-- El Jefe lee los avisos de su cadena; el admin de sede, los de toda la cadena y los de sus sedes.
-- El superadmin no: no es del personal de la cadena.
create policy aviso_select on public.aviso for select to authenticated
  using (
    privado.es_miembro(gimnasio_id, array['jefe_admin']::public.rol_membresia[])
    or (privado.es_miembro(gimnasio_id, array['admin_sede']::public.rol_membresia[])
        and (sede_id is null or privado.alcanza_sede(sede_id, array['admin_sede']::public.rol_membresia[]))));

-- -----------------------------------------------------------------------------
-- 2. Ayudas privadas
-- -----------------------------------------------------------------------------
-- Estado inicial de la push de una notificación: pendiente si la preferencia está encendida y hay
-- un dispositivo en la cadena; si no, se omite (igual queda en la bandeja).
create function privado.estado_push_inicial(p_usuario uuid, p_gimnasio uuid, p_tipo public.tipo_notificacion)
returns public.estado_push
language sql stable security definer set search_path = '' as $$
  select case
    when coalesce((select case p_tipo when 'aviso' then pr.avisos when 'comentario' then pr.comentarios else pr.resumen end
                     from public.preferencia_notificacion pr where pr.usuario_id = p_usuario and pr.gimnasio_id = p_gimnasio), true)
         and exists (select 1 from public.dispositivo_push d where d.usuario_id = p_usuario and d.gimnasio_id = p_gimnasio)
    then 'pendiente'::public.estado_push else 'omitida'::public.estado_push end;
$$;

-- Quién puede mandar un aviso y a dónde. El superadmin no: nunca es del personal de una cadena.
create function privado.exigir_aviso(p_gimnasio uuid, p_sede uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.usuario_actual();
  perform privado.exigir(
    privado.es_miembro(p_gimnasio, array['jefe_admin', 'admin_sede']::public.rol_membresia[]), 'SIN_PERMISO');
  if p_sede is null then
    perform privado.exigir(privado.es_miembro(p_gimnasio, array['jefe_admin']::public.rol_membresia[]), 'SIN_PERMISO');
  else
    perform privado.exigir(
      privado.gimnasio_de_sede(p_sede) = p_gimnasio
        and privado.alcanza_sede(p_sede, array['jefe_admin', 'admin_sede']::public.rol_membresia[]),
      'SIN_PERMISO');
  end if;
  perform privado.exigir(privado.gimnasio_activo(p_gimnasio), 'CADENA_SUSPENDIDA');
end;
$$;

-- Socios activos que recibirían un aviso (RN-GI-05 se aplica después, al entregar la push).
create function privado.destinatarios_aviso(p_gimnasio uuid, p_sede uuid, p_solo_en_riesgo boolean)
returns table (usuario_id uuid)
language sql stable security definer set search_path = '' as $$
  select a.usuario_id
    from privado.socios_del_alcance(p_gimnasio, p_sede) a
   where a.estado = 'activa'
     and (not coalesce(p_solo_en_riesgo, false)
          or a.id in (select r.membresia_id from privado.socios_en_riesgo(p_gimnasio) r));
$$;

revoke all on function privado.estado_push_inicial(uuid, uuid, public.tipo_notificacion),
  privado.exigir_aviso(uuid, uuid), privado.destinatarios_aviso(uuid, uuid, boolean) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Dispositivos y preferencias (D9)
-- -----------------------------------------------------------------------------
create function public.registrar_dispositivo(p_gimnasio uuid, p_token text, p_plataforma text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.usuario_actual();
  perform privado.exigir(privado.es_miembro(p_gimnasio), 'SIN_PERMISO');
  perform privado.exigir(privado.gimnasio_activo(p_gimnasio), 'CADENA_SUSPENDIDA');
  perform privado.exigir(p_token ~ '^(Expo|Exponent)PushToken\[.+\]$' and length(p_token) <= 200
                         and p_plataforma in ('ios', 'android'), 'DATOS_INVALIDOS');
  -- Mismo teléfono, otra cuenta (o cadena): el token pasa a quien lo registra.
  insert into public.dispositivo_push (usuario_id, gimnasio_id, expo_token, plataforma)
  values ((select auth.uid()), p_gimnasio, p_token, p_plataforma)
  on conflict (expo_token) do update
    set usuario_id = excluded.usuario_id, gimnasio_id = excluded.gimnasio_id,
        plataforma = excluded.plataforma, ultimo_uso = now();
end;
$$;

create function public.quitar_dispositivo(p_token text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.usuario_actual();
  delete from public.dispositivo_push where expo_token = p_token and usuario_id = (select auth.uid());
end;
$$;

create function public.guardar_preferencias_notificacion(
  p_gimnasio uuid, p_avisos boolean, p_comentarios boolean, p_resumen boolean
) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.usuario_actual();
  perform privado.exigir(privado.es_miembro(p_gimnasio), 'SIN_PERMISO');
  perform privado.exigir(p_avisos is not null and p_comentarios is not null and p_resumen is not null, 'DATOS_INVALIDOS');
  insert into public.preferencia_notificacion (usuario_id, gimnasio_id, avisos, comentarios, resumen)
  values ((select auth.uid()), p_gimnasio, p_avisos, p_comentarios, p_resumen)
  on conflict (usuario_id, gimnasio_id) do update
    set avisos = excluded.avisos, comentarios = excluded.comentarios, resumen = excluded.resumen;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. Bandeja del socio (D7)
-- -----------------------------------------------------------------------------
-- Últimos 60 días. El texto sale del aviso o del comentario vigentes; el resumen trae solo la semana.
create function public.mis_notificaciones(
  p_gimnasio uuid, p_antes_creado timestamptz default null, p_antes_id uuid default null, p_limite integer default 20
)
returns table (
  id uuid, tipo text, titulo text, cuerpo text, texto text, autor_nombre text, autor_apellido text,
  semana date, entrenamiento_id uuid, creada_en timestamptz, leida_en timestamptz
)
language sql stable security definer set search_path = '' as $$
  select n.id, n.tipo::text, a.titulo, a.cuerpo, c.texto,
         coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'), coalesce(pc.apellido, u.raw_user_meta_data ->> 'apellido'),
         n.semana, c.entrenamiento_id, n.creada_en, n.leida_en
    from public.notificacion n
    left join public.aviso a on a.id = n.aviso_id
    left join public.comentario c on c.id = n.comentario_id
    left join auth.users u on u.id = c.autor_id
    left join public.perfil_cadena pc on pc.usuario_id = c.autor_id and pc.gimnasio_id = n.gimnasio_id
   where n.usuario_id = (select auth.uid())
     and n.gimnasio_id = p_gimnasio
     and n.creada_en >= now() - interval '60 days'
     and privado.es_miembro(p_gimnasio)
     and (p_antes_creado is null or (n.creada_en, n.id) < (p_antes_creado, p_antes_id))
   order by n.creada_en desc, n.id desc
   limit least(greatest(coalesce(p_limite, 20), 1), 50);
$$;

create function public.notificaciones_sin_leer(p_gimnasio uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from public.notificacion n
   where n.usuario_id = (select auth.uid()) and n.gimnasio_id = p_gimnasio and n.leida_en is null
     and n.creada_en >= now() - interval '60 days' and privado.es_miembro(p_gimnasio);
$$;

create function public.marcar_notificacion_leida(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.usuario_actual();
  perform privado.exigir(exists (
    select 1 from public.notificacion n where n.id = p_id and n.usuario_id = (select auth.uid())), 'SIN_PERMISO');
  update public.notificacion set leida_en = now() where id = p_id and leida_en is null;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Push de un comentario del entrenador (D3): sin el texto del comentario
-- -----------------------------------------------------------------------------
create function privado.notificar_comentario() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_usuario uuid;
  v_gimnasio uuid;
begin
  select e.usuario_id, e.gimnasio_id into v_usuario, v_gimnasio from public.entrenamiento e where e.id = new.entrenamiento_id;
  if v_usuario is null or v_usuario = new.autor_id then
    return new;
  end if;
  insert into public.notificacion (usuario_id, gimnasio_id, tipo, comentario_id, push_estado)
  values (v_usuario, v_gimnasio, 'comentario', new.id, privado.estado_push_inicial(v_usuario, v_gimnasio, 'comentario'))
  on conflict do nothing;
  return new;
end;
$$;
revoke all on function privado.notificar_comentario() from public, anon, authenticated;

create trigger comentario_notificar after insert on public.comentario
  for each row execute function privado.notificar_comentario();

-- -----------------------------------------------------------------------------
-- 6. Avisos del gimnasio (D4, D8)
-- -----------------------------------------------------------------------------
create function public.alcance_de_aviso(p_gimnasio uuid, p_sede uuid default null, p_solo_en_riesgo boolean default false) returns integer
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_aviso(p_gimnasio, p_sede);
  return (select count(*) from privado.destinatarios_aviso(p_gimnasio, p_sede, p_solo_en_riesgo))::integer;
end;
$$;

create function public.avisos_restantes_hoy(p_gimnasio uuid) returns integer
language plpgsql stable security definer set search_path = '' as $$
declare
  v_zona text;
begin
  perform privado.usuario_actual();
  perform privado.exigir(
    privado.es_miembro(p_gimnasio, array['jefe_admin', 'admin_sede']::public.rol_membresia[]), 'SIN_PERMISO');
  select g.zona_horaria into v_zona from public.gimnasio g where g.id = p_gimnasio;
  return greatest(0, 5 - (select count(*) from public.aviso a
    where a.gimnasio_id = p_gimnasio
      and (a.creado_en at time zone v_zona)::date = (now() at time zone v_zona)::date))::integer;
end;
$$;

create function public.crear_aviso(
  p_gimnasio uuid, p_sede uuid default null, p_solo_en_riesgo boolean default false, p_titulo text default null, p_cuerpo text default null
) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id uuid := gen_random_uuid();
  v_titulo text := btrim(coalesce(p_titulo, ''));
  v_cuerpo text := btrim(coalesce(p_cuerpo, ''));
  v_zona text;
  v_hoy integer;
  v_destinatarios integer;
begin
  perform privado.exigir_aviso(p_gimnasio, p_sede);
  perform privado.exigir(length(v_titulo) between 1 and 60 and length(v_cuerpo) between 1 and 300
                         and p_solo_en_riesgo is not null, 'DATOS_INVALIDOS');

  -- El candado de la cadena evita que dos avisos simultáneos pasen el límite.
  select g.zona_horaria into v_zona from public.gimnasio g where g.id = p_gimnasio for update;
  select count(*) into v_hoy from public.aviso a
   where a.gimnasio_id = p_gimnasio and (a.creado_en at time zone v_zona)::date = (now() at time zone v_zona)::date;
  perform privado.exigir(v_hoy < 5, 'LIMITE_DIARIO');

  create temporary table destino_aviso on commit drop as
    select d.usuario_id from privado.destinatarios_aviso(p_gimnasio, p_sede, p_solo_en_riesgo) d;
  select count(*) into v_destinatarios from destino_aviso;
  perform privado.exigir(v_destinatarios > 0, 'SIN_DESTINATARIOS');

  insert into public.aviso (id, gimnasio_id, sede_id, solo_en_riesgo, titulo, cuerpo, creado_por, enviado_en, destinatarios)
  values (v_id, p_gimnasio, p_sede, p_solo_en_riesgo, v_titulo, v_cuerpo, (select auth.uid()), now(), v_destinatarios);

  insert into public.notificacion (usuario_id, gimnasio_id, tipo, aviso_id, push_estado)
  select d.usuario_id, p_gimnasio, 'aviso', v_id,
         case when coalesce(pr.avisos, true)
                   and exists (select 1 from public.dispositivo_push dp where dp.usuario_id = d.usuario_id and dp.gimnasio_id = p_gimnasio)
              then 'pendiente'::public.estado_push else 'omitida'::public.estado_push end
    from destino_aviso d
    left join public.preferencia_notificacion pr on pr.usuario_id = d.usuario_id and pr.gimnasio_id = p_gimnasio;

  drop table destino_aviso;
  return jsonb_build_object('id', v_id, 'destinatarios', v_destinatarios);
end;
$$;

-- Historial: sin quiénes lo recibieron ni quiénes lo leyeron.
create function public.avisos_del_panel(p_gimnasio uuid, p_limite integer default 50, p_desde integer default 0)
returns table (
  id uuid, titulo text, cuerpo text, sede_id uuid, sede_nombre text, solo_en_riesgo boolean,
  autor_nombre text, autor_apellido text, creado_en timestamptz, destinatarios integer
)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform privado.usuario_actual();
  perform privado.exigir(
    privado.es_miembro(p_gimnasio, array['jefe_admin', 'admin_sede']::public.rol_membresia[]), 'SIN_PERMISO');
  return query
    select a.id, a.titulo, a.cuerpo, a.sede_id, s.nombre, a.solo_en_riesgo,
           coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'), coalesce(pc.apellido, u.raw_user_meta_data ->> 'apellido'),
           a.creado_en, a.destinatarios
      from public.aviso a
      left join public.sede s on s.id = a.sede_id
      left join auth.users u on u.id = a.creado_por
      left join public.perfil_cadena pc on pc.usuario_id = a.creado_por and pc.gimnasio_id = a.gimnasio_id
     where a.gimnasio_id = p_gimnasio
       and (privado.es_miembro(p_gimnasio, array['jefe_admin']::public.rol_membresia[])
            or a.sede_id is null
            or privado.alcanza_sede(a.sede_id, array['admin_sede']::public.rol_membresia[]))
     order by a.creado_en desc, a.id desc
     limit least(greatest(coalesce(p_limite, 50), 1), 100)
    offset greatest(coalesce(p_desde, 0), 0);
end;
$$;

-- -----------------------------------------------------------------------------
-- 7. Resumen semanal (D6)
-- -----------------------------------------------------------------------------
-- Una notificación por socio activo con actividad la semana anterior, en las cadenas donde ahora
-- es lunes entre las 9:00 y las 9:59. Cuenta una sola vez por semana. Solo mira si hubo actividad:
-- no guarda ni devuelve ningún número.
create function privado.crear_resumenes(p_ahora timestamptz default now()) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_creadas integer;
begin
  insert into public.notificacion (usuario_id, gimnasio_id, tipo, semana, push_estado)
  select m.usuario_id, g.id, 'resumen', c.lunes - 7, privado.estado_push_inicial(m.usuario_id, g.id, 'resumen')
    from public.gimnasio g
    cross join lateral (select (p_ahora at time zone g.zona_horaria) as local) l
    cross join lateral (select l.local::date as lunes) c
    join public.membresia m on m.gimnasio_id = g.id and m.rol = 'socio' and m.estado = 'activa'
    join public.perfil p on p.id = m.usuario_id and p.borrado_en is null
   where g.estado = 'activo'
     and extract(isodow from l.local) = 1 and extract(hour from l.local) = 9
     and (exists (
            select 1 from public.entrenamiento e
             where e.usuario_id = m.usuario_id and e.gimnasio_id = g.id and e.borrado_en is null
               and e.fin is not null and e.series_total > 0
               and (e.inicio at time zone g.zona_horaria)::date between c.lunes - 7 and c.lunes - 1)
          or exists (
            select 1 from public.registro_comida r
             where r.usuario_id = m.usuario_id and r.gimnasio_id = g.id and r.borrado_en is null
               and r.fecha_local between c.lunes - 7 and c.lunes - 1))
  on conflict (usuario_id, gimnasio_id, semana) where tipo = 'resumen' do nothing;
  get diagnostics v_creadas = row_count;
  return v_creadas;
end;
$$;
revoke all on function privado.crear_resumenes(timestamptz) from public, anon, authenticated;

-- Solo del propio socio (RN-MO-02, RN-GI-04): no recibe un usuario, así que ni el personal ni el
-- superadmin pueden pedir el de otro. La alimentación va solo con el consentimiento vigente.
create function public.mi_resumen_semanal(p_gimnasio uuid, p_semana date default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_zona text;
  v_lunes_actual date;
  v_semana date;
  v_nutricion jsonb := null;
  v_dias integer;
  v_kcal numeric;
  v_prot numeric;
  v_meta public.meta_nutricional;
begin
  perform privado.usuario_actual();
  perform privado.exigir(privado.es_miembro(p_gimnasio), 'SIN_PERMISO');
  select g.zona_horaria into v_zona from public.gimnasio g where g.id = p_gimnasio;
  v_lunes_actual := date_trunc('week', (now() at time zone v_zona))::date;
  v_semana := coalesce(p_semana, v_lunes_actual - 7);
  perform privado.exigir(extract(isodow from v_semana) = 1 and v_semana <= v_lunes_actual - 7, 'DATOS_INVALIDOS');

  if privado.tiene_consentimiento(v_uid, p_gimnasio, 'registro_nutricional') then
    select count(*), avg(d.kcal), avg(d.prot) into v_dias, v_kcal, v_prot
      from (select r.fecha_local, sum(i.kcal) as kcal, sum(i.proteinas_g) as prot
              from public.registro_comida r join public.item_registro_comida i on i.registro_id = r.id
             where r.usuario_id = v_uid and r.gimnasio_id = p_gimnasio and r.borrado_en is null
               and r.fecha_local between v_semana and v_semana + 6
             group by r.fecha_local) d;
    select * into v_meta from public.meta_nutricional mn
     where mn.usuario_id = v_uid and mn.gimnasio_id = p_gimnasio and mn.tipo_dia = 'todos' and mn.vigente_desde <= v_semana + 6
     order by mn.vigente_desde desc limit 1;
    v_nutricion := jsonb_build_object(
      'diasRegistrados', v_dias, 'kcalPromedio', round(v_kcal, 1), 'proteinasPromedio', round(v_prot, 1),
      'metaKcal', v_meta.kcal, 'metaProteinasG', v_meta.proteinas_g);
  end if;

  return jsonb_build_object(
    'semana', v_semana,
    'desde', v_semana,
    'hasta', v_semana + 6,
    'entrenamientos', (select count(*) from public.entrenamiento e
      where e.usuario_id = v_uid and e.gimnasio_id = p_gimnasio and e.borrado_en is null and e.fin is not null and e.series_total > 0
        and (e.inicio at time zone v_zona)::date between v_semana and v_semana + 6),
    'volumenKg', (select coalesce(sum(e.volumen_kg), 0) from public.entrenamiento e
      where e.usuario_id = v_uid and e.gimnasio_id = p_gimnasio and e.borrado_en is null and e.fin is not null and e.series_total > 0
        and (e.inicio at time zone v_zona)::date between v_semana and v_semana + 6),
    'anterior', jsonb_build_object(
      'entrenamientos', (select count(*) from public.entrenamiento e
        where e.usuario_id = v_uid and e.gimnasio_id = p_gimnasio and e.borrado_en is null and e.fin is not null and e.series_total > 0
          and (e.inicio at time zone v_zona)::date between v_semana - 7 and v_semana - 1),
      'volumenKg', (select coalesce(sum(e.volumen_kg), 0) from public.entrenamiento e
        where e.usuario_id = v_uid and e.gimnasio_id = p_gimnasio and e.borrado_en is null and e.fin is not null and e.series_total > 0
          and (e.inicio at time zone v_zona)::date between v_semana - 7 and v_semana - 1)),
    'nutricion', v_nutricion);
end;
$$;

-- -----------------------------------------------------------------------------
-- 8. Entrega (D2): solo el servicio
-- -----------------------------------------------------------------------------
-- Reclama hasta p_limite notificaciones pendientes (un intento cada vez) y devuelve un mensaje por
-- dispositivo. Una reclamada sin resultado vuelve a salir a los 5 minutos; al tercer intento sin
-- respuesta queda fallida.
create function public.push_pendientes(p_limite integer default 500)
returns table (
  notificacion_id uuid, expo_token text, tipo text, aviso_titulo text, aviso_cuerpo text,
  autor_nombre text, referencia_id uuid
)
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.notificacion n set push_estado = 'fallida'
   where n.push_estado = 'pendiente' and n.push_intentos >= 3
     and n.push_reclamada_en is not null and n.push_reclamada_en < now() - interval '5 minutes';
  update public.notificacion n set push_estado = 'omitida'
   where n.push_estado = 'pendiente'
     and not exists (select 1 from public.dispositivo_push d where d.usuario_id = n.usuario_id and d.gimnasio_id = n.gimnasio_id);

  return query
    with elegidas as (
      select n.id from public.notificacion n
       where n.push_estado = 'pendiente'
         and (n.push_reclamada_en is null or n.push_reclamada_en < now() - interval '5 minutes')
       order by n.creada_en
       limit least(greatest(coalesce(p_limite, 500), 1), 1000)
       for update skip locked),
    reclamadas as (
      update public.notificacion n set push_reclamada_en = now(), push_intentos = n.push_intentos + 1
        from elegidas e where n.id = e.id
      returning n.id, n.usuario_id, n.gimnasio_id, n.tipo, n.aviso_id, n.comentario_id, n.semana)
    select r.id, d.expo_token, r.tipo::text, a.titulo, a.cuerpo,
           coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'),
           coalesce(r.aviso_id, r.comentario_id)
      from reclamadas r
      join public.dispositivo_push d on d.usuario_id = r.usuario_id and d.gimnasio_id = r.gimnasio_id
      left join public.aviso a on a.id = r.aviso_id
      left join public.comentario c on c.id = r.comentario_id
      left join auth.users u on u.id = c.autor_id
      left join public.perfil_cadena pc on pc.usuario_id = c.autor_id and pc.gimnasio_id = r.gimnasio_id;
end;
$$;

-- p_resultados: [{ id, estado: 'enviada' | 'reintentar' | 'fallida', tokensMuertos: [..] }].
create function public.push_registrar_resultado(p_resultados jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_item jsonb;
  v_estado text;
begin
  perform privado.exigir(jsonb_typeof(p_resultados) = 'array', 'DATOS_INVALIDOS');
  for v_item in select * from jsonb_array_elements(p_resultados) loop
    v_estado := v_item ->> 'estado';
    perform privado.exigir(v_estado in ('enviada', 'reintentar', 'fallida'), 'DATOS_INVALIDOS');
    update public.notificacion n
       set push_estado = case
             when v_estado = 'enviada' then 'enviada'::public.estado_push
             when v_estado = 'reintentar' and n.push_intentos < 3 then 'pendiente'::public.estado_push
             else 'fallida'::public.estado_push end,
           push_enviada_en = case when v_estado = 'enviada' then now() else n.push_enviada_en end,
           push_reclamada_en = null
     where n.id = (v_item ->> 'id')::uuid and n.push_estado = 'pendiente';
    delete from public.dispositivo_push d
     where d.expo_token in (select jsonb_array_elements_text(coalesce(v_item -> 'tokensMuertos', '[]'::jsonb)));
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- 9. Permisos de las funciones
-- -----------------------------------------------------------------------------
revoke all on function
  public.registrar_dispositivo(uuid, text, text), public.quitar_dispositivo(text),
  public.guardar_preferencias_notificacion(uuid, boolean, boolean, boolean),
  public.mis_notificaciones(uuid, timestamptz, uuid, integer), public.notificaciones_sin_leer(uuid),
  public.marcar_notificacion_leida(uuid), public.alcance_de_aviso(uuid, uuid, boolean),
  public.avisos_restantes_hoy(uuid), public.crear_aviso(uuid, uuid, boolean, text, text),
  public.avisos_del_panel(uuid, integer, integer), public.mi_resumen_semanal(uuid, date),
  public.push_pendientes(integer), public.push_registrar_resultado(jsonb)
  from public, anon, authenticated;
grant execute on function
  public.registrar_dispositivo(uuid, text, text), public.quitar_dispositivo(text),
  public.guardar_preferencias_notificacion(uuid, boolean, boolean, boolean),
  public.mis_notificaciones(uuid, timestamptz, uuid, integer), public.notificaciones_sin_leer(uuid),
  public.marcar_notificacion_leida(uuid), public.alcance_de_aviso(uuid, uuid, boolean),
  public.avisos_restantes_hoy(uuid), public.crear_aviso(uuid, uuid, boolean, text, text),
  public.avisos_del_panel(uuid, integer, integer), public.mi_resumen_semanal(uuid, date)
  to authenticated;
grant execute on function public.push_pendientes(integer), public.push_registrar_resultado(jsonb) to service_role;

-- -----------------------------------------------------------------------------
-- 10. Tareas de pg_cron (D2, D6)
-- -----------------------------------------------------------------------------
-- Como la limpieza de exportaciones (C-25): la URL de las funciones y la clave viven en Vault y,
-- sin ellas, la tarea no hace nada (por ejemplo, en los tests).
create function privado.pedir_envio_push() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'url_funciones');
  v_clave text := (select decrypted_secret from vault.decrypted_secrets where name = 'clave_limpieza');
begin
  if v_url is null or v_clave is null then
    return;
  end if;
  perform net.http_post(
    url := v_url || '/enviar-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-clave-limpieza', v_clave),
    body := '{}'::jsonb);
end;
$$;
revoke all on function privado.pedir_envio_push() from public, anon, authenticated;

select cron.schedule('enviar-push', '* * * * *', 'select privado.pedir_envio_push()');
select cron.schedule('crear-resumenes-semanales', '0 * * * *', 'select privado.crear_resumenes()');

-- -----------------------------------------------------------------------------
-- 11. Datos del titular (D10): se exportan y se borran
--     El token de Expo no se exporta completo.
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
    ['notificaciones', 'select * from public.notificacion where usuario_id = $1 and gimnasio_id = $2 order by creada_en']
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
  delete from public.notificacion where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.dispositivo_push where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.preferencia_notificacion where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.consentimiento where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.perfil_cadena where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.membresia where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  perform set_config('app.borrando_titular', 'off', true);
end;
$$;
