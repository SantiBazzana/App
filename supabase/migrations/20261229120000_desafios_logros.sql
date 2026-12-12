-- C-41: desafíos del gimnasio, ranking con alias y logros (design D1 a D7).
--
-- El servidor es la única fuente del progreso, el ranking y los logros: nadie escribe estas tablas
-- directo y ninguna función de lectura devuelve el usuario de otra persona.

-- -----------------------------------------------------------------------------
-- 1. Tipos, tablas y catálogo (D1)
-- -----------------------------------------------------------------------------
create type public.tipo_desafio as enum ('cantidad_entrenamientos', 'volumen_ejercicio', 'racha');
create type public.metrica_logro as enum ('entrenamientos', 'records', 'racha', 'desafios');

create table public.desafio (
  id uuid primary key default gen_random_uuid(),
  gimnasio_id uuid not null references public.gimnasio (id),
  titulo text not null check (titulo = btrim(titulo) and length(titulo) between 3 and 60),
  descripcion text check (descripcion is null or length(descripcion) <= 300),
  tipo public.tipo_desafio not null,
  ejercicio_id uuid references public.ejercicio (id),
  objetivo numeric not null,
  inicio date not null,
  fin date not null,
  ranking_visible boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  borrado_en timestamptz,
  -- De 7 a 31 días, contando el primero y el último.
  constraint desafio_duracion check (fin - inicio between 6 and 30),
  constraint desafio_ejercicio check ((tipo = 'volumen_ejercicio') = (ejercicio_id is not null)),
  -- El objetivo tiene que poder alcanzarse: días del período o semanas (lunes a domingo) que toca.
  constraint desafio_objetivo check (
    objetivo > 0 and case tipo
      when 'cantidad_entrenamientos' then objetivo = trunc(objetivo) and objetivo <= fin - inicio + 1
      when 'racha' then objetivo = trunc(objetivo)
        and objetivo <= (date_trunc('week', fin::timestamp)::date - date_trunc('week', inicio::timestamp)::date) / 7 + 1
      else objetivo <= 10000000
    end)
);
create index desafio_cadena_idx on public.desafio (gimnasio_id, fin) where borrado_en is null;
create index desafio_ejercicio_idx on public.desafio (ejercicio_id);
create trigger desafio_actualizado_en before update on public.desafio
  for each row execute function privado.tocar_actualizado_en();

-- Kilos solo en ejercicios de peso y repeticiones, generales o de la cadena: en los de peso
-- corporal el volumen incluye el peso de la persona y el ranking lo dejaría deducir.
create function privado.validar_desafio() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  if new.ejercicio_id is null or (tg_op = 'UPDATE' and new.ejercicio_id is not distinct from old.ejercicio_id) then
    return new;
  end if;
  perform privado.exigir(exists (
    select 1 from public.ejercicio e
     where e.id = new.ejercicio_id and e.tipo = 'peso_reps' and e.borrado_en is null
       and (e.ambito = 'global' or (e.ambito = 'gimnasio' and e.gimnasio_id = new.gimnasio_id))), 'DATOS_INVALIDOS');
  return new;
end;
$$;
revoke all on function privado.validar_desafio() from public, anon, authenticated;
create trigger desafio_validar before insert or update on public.desafio
  for each row execute function privado.validar_desafio();

create table public.participacion_desafio (
  id uuid primary key default gen_random_uuid(),
  desafio_id uuid not null references public.desafio (id) on delete cascade,
  usuario_id uuid not null references public.perfil (id),
  gimnasio_id uuid not null references public.gimnasio (id),
  progreso numeric not null default 0,
  alias_publico text check (alias_publico is null or (
    alias_publico = btrim(alias_publico) and length(alias_publico) between 3 and 20
    and alias_publico ~ '^[[:alnum:] _.-]+$')),
  alias_oculto boolean not null default false,
  creado_en timestamptz not null default now(),
  constraint participacion_desafio_persona_uk unique (desafio_id, usuario_id)
);
create unique index participacion_desafio_alias_uk
  on public.participacion_desafio (desafio_id, privado.normalizar(alias_publico));
create index participacion_desafio_usuario_idx on public.participacion_desafio (usuario_id, gimnasio_id);
create index participacion_desafio_cadena_idx on public.participacion_desafio (gimnasio_id);

-- Catálogo común a todas las cadenas. Va en la migración (no en el seed) porque producción lo necesita.
-- Los textos salen de i18n por clave.
create table public.logro (
  clave text primary key,
  metrica public.metrica_logro not null,
  umbral integer not null check (umbral > 0),
  orden smallint not null unique
);
insert into public.logro (clave, metrica, umbral, orden) values
  ('primer_entrenamiento', 'entrenamientos', 1, 1),
  ('sesiones_10', 'entrenamientos', 10, 2),
  ('sesiones_50', 'entrenamientos', 50, 3),
  ('sesiones_100', 'entrenamientos', 100, 4),
  ('sesiones_250', 'entrenamientos', 250, 5),
  ('nuevo_record', 'records', 1, 6),
  ('racha_4', 'racha', 4, 7),
  ('racha_12', 'racha', 12, 8),
  ('racha_26', 'racha', 26, 9),
  ('desafio_cumplido', 'desafios', 1, 10);

create table public.logro_usuario (
  usuario_id uuid not null references public.perfil (id),
  gimnasio_id uuid not null references public.gimnasio (id),
  logro text not null references public.logro (clave),
  entrenamiento_id uuid references public.entrenamiento (id) on delete set null,
  obtenido_en timestamptz not null default now(),
  visto_en timestamptz,
  primary key (usuario_id, gimnasio_id, logro)
);
create index logro_usuario_entrenamiento_idx on public.logro_usuario (entrenamiento_id);
create index logro_usuario_cadena_idx on public.logro_usuario (gimnasio_id);

-- -----------------------------------------------------------------------------
-- 2. RLS y permisos (D6): lectura acotada, sin escritura directa
-- -----------------------------------------------------------------------------
alter table public.desafio enable row level security;
alter table public.desafio force row level security;
alter table public.participacion_desafio enable row level security;
alter table public.participacion_desafio force row level security;
alter table public.logro enable row level security;
alter table public.logro force row level security;
alter table public.logro_usuario enable row level security;
alter table public.logro_usuario force row level security;

revoke all on public.desafio, public.participacion_desafio, public.logro, public.logro_usuario from anon, authenticated;
grant select on public.desafio, public.participacion_desafio, public.logro, public.logro_usuario to authenticated;

create policy desafio_leer on public.desafio for select to authenticated
  using (borrado_en is null and (privado.es_miembro(gimnasio_id) or (select privado.es_superadmin())));
create policy participacion_desafio_leer on public.participacion_desafio for select to authenticated
  using (usuario_id = (select auth.uid()));
create policy logro_leer on public.logro for select to authenticated using (true);
create policy logro_usuario_leer on public.logro_usuario for select to authenticated
  using (usuario_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- 3. Progreso y logros (D2, D3, D4)
-- -----------------------------------------------------------------------------
create function privado.hoy_de_la_cadena(p_gimnasio uuid) returns date
language sql stable security definer set search_path = '' as $$
  select (now() at time zone g.zona_horaria)::date from public.gimnasio g where g.id = p_gimnasio;
$$;

-- "Cerrando": los 3 días en que todavía suman los entrenamientos que se sincronizan tarde.
create function privado.estado_de_desafio(p_inicio date, p_fin date, p_hoy date) returns text
language sql immutable parallel safe set search_path = '' as $$
  select case
    when p_hoy < p_inicio then 'proximo'
    when p_hoy <= p_fin then 'en_curso'
    when p_hoy <= p_fin + 3 then 'cerrando'
    else 'terminado'
  end;
$$;

-- Lo que cuenta como entrenamiento: propio de la cadena, terminado, no borrado y con al menos una
-- serie completada que no sea de calentamiento. `fecha` es el día en la zona de la cadena.
create function privado.entrenamientos_que_cuentan(p_usuario uuid, p_gimnasio uuid)
returns table (entrenamiento_id uuid, fecha date, inicio timestamptz, peso_corporal_kg numeric)
language sql stable security definer set search_path = '' as $$
  select e.id, (e.inicio at time zone g.zona_horaria)::date, e.inicio, e.peso_corporal_kg
    from public.entrenamiento e
    join public.gimnasio g on g.id = e.gimnasio_id
   where e.usuario_id = p_usuario and e.gimnasio_id = p_gimnasio
     and e.borrado_en is null and e.fin is not null
     and exists (
       select 1 from public.ejercicio_de_entrenamiento d
         join public.serie_registrada s on s.ejercicio_entrenamiento_id = d.id
        where d.entrenamiento_id = e.id and s.borrada_en is null and s.completada and s.tipo_serie <> 'calentamiento');
$$;

-- La mejor racha de semanas (lunes a domingo) dentro del período. No es la racha actual de
-- `packages/shared`: el teléfono no la necesita y vive solo acá (excepción aprobada a la regla 6).
create function privado.mejor_racha(p_usuario uuid, p_gimnasio uuid, p_desde date, p_hasta date) returns integer
language sql stable security definer set search_path = '' as $$
  with semanas as (
    select distinct date_trunc('week', c.fecha::timestamp)::date as lunes
      from privado.entrenamientos_que_cuentan(p_usuario, p_gimnasio) c
     where c.fecha between p_desde and p_hasta
  ), tramos as (
    select lunes - (7 * row_number() over (order by lunes))::integer as tramo from semanas
  )
  select coalesce(max(n), 0)::integer from (select count(*) as n from tramos group by tramo) t;
$$;

-- Recalcula desde cero las participaciones que todavía no cerraron: reintentos, correcciones y
-- borrados dan siempre el mismo resultado.
create function privado.actualizar_desafios(p_usuario uuid, p_gimnasio uuid) returns void
language sql volatile security definer set search_path = '' as $$
  update public.participacion_desafio p
     set progreso = case d.tipo
       when 'cantidad_entrenamientos' then (
         select count(distinct c.fecha) from privado.entrenamientos_que_cuentan(p_usuario, p_gimnasio) c
          where c.fecha between d.inicio and d.fin)
       when 'racha' then privado.mejor_racha(p_usuario, p_gimnasio, d.inicio, d.fin)
       else (
         select coalesce(sum(privado.volumen_serie(ej.tipo, s.tipo_serie, s.completada, s.peso_kg, s.reps, c.peso_corporal_kg)), 0)
           from privado.entrenamientos_que_cuentan(p_usuario, p_gimnasio) c
           join public.ejercicio_de_entrenamiento ee on ee.entrenamiento_id = c.entrenamiento_id and ee.ejercicio_id = d.ejercicio_id
           join public.ejercicio ej on ej.id = ee.ejercicio_id
           join public.serie_registrada s on s.ejercicio_entrenamiento_id = ee.id and s.borrada_en is null
          where c.fecha between d.inicio and d.fin)
       end
    from public.desafio d
   where d.id = p.desafio_id and d.borrado_en is null
     and p.usuario_id = p_usuario and p.gimnasio_id = p_gimnasio
     and privado.hoy_de_la_cadena(p_gimnasio) <= d.fin + 3;
$$;

-- Cuánto lleva la persona en cada métrica del catálogo.
create function privado.valores_de_logros(p_usuario uuid, p_gimnasio uuid)
returns table (metrica public.metrica_logro, valor integer)
language sql stable security definer set search_path = '' as $$
  with cuentan as materialized (
    select * from privado.entrenamientos_que_cuentan(p_usuario, p_gimnasio)
  )
  select 'entrenamientos'::public.metrica_logro, (select count(*)::integer from cuentan)
  union all
  -- Un récord es "nuevo" si ese ejercicio ya se había hecho antes: la primera vez no supera nada.
  select 'records', (
    select count(*)::integer from public.record_personal r
      join public.entrenamiento e on e.id = r.entrenamiento_id
     where r.usuario_id = p_usuario and r.gimnasio_id = p_gimnasio
       and exists (
         select 1 from cuentan c
           join public.ejercicio_de_entrenamiento d on d.entrenamiento_id = c.entrenamiento_id
          where d.ejercicio_id = r.ejercicio_id and c.inicio < e.inicio))
  union all
  select 'racha', privado.mejor_racha(p_usuario, p_gimnasio, '-infinity'::date, 'infinity'::date)
  union all
  select 'desafios', (
    select count(*)::integer from public.participacion_desafio p
      join public.desafio d on d.id = p.desafio_id
     where p.usuario_id = p_usuario and p.gimnasio_id = p_gimnasio and p.progreso >= d.objetivo);
$$;

create function privado.otorgar_logros(p_usuario uuid, p_gimnasio uuid, p_entrenamiento uuid) returns void
language sql volatile security definer set search_path = '' as $$
  insert into public.logro_usuario (usuario_id, gimnasio_id, logro, entrenamiento_id)
  select p_usuario, p_gimnasio, l.clave, p_entrenamiento
    from privado.valores_de_logros(p_usuario, p_gimnasio) v
    join public.logro l on l.metrica = v.metrica and v.valor >= l.umbral
  on conflict (usuario_id, gimnasio_id, logro) do nothing;
$$;

revoke all on function privado.hoy_de_la_cadena(uuid), privado.estado_de_desafio(date, date, date),
  privado.entrenamientos_que_cuentan(uuid, uuid), privado.mejor_racha(uuid, uuid, date, date),
  privado.actualizar_desafios(uuid, uuid), privado.valores_de_logros(uuid, uuid),
  privado.otorgar_logros(uuid, uuid, uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4. Funciones de la app (D6, D7): exigen socio activo de la cadena
-- -----------------------------------------------------------------------------
-- El desafío pedido, si existe y la persona es de su cadena. Para otra cadena no existe.
create function privado.desafio_propio(p_desafio uuid) returns public.desafio
language plpgsql stable security definer set search_path = '' as $$
declare
  v_desafio public.desafio;
begin
  perform privado.usuario_actual();
  select * into v_desafio from public.desafio d where d.id = p_desafio and d.borrado_en is null;
  perform privado.exigir(v_desafio.id is not null and privado.es_miembro(v_desafio.gimnasio_id), 'DESAFIO_INEXISTENTE');
  return v_desafio;
end;
$$;

-- Posiciones de un desafío: empates comparten puesto y un socio dado de baja no figura.
create function privado.ranking(p_desafio uuid)
returns table (participacion uuid, usuario_id uuid, posicion bigint, alias text, progreso numeric, creado_en timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.usuario_id, rank() over (order by p.progreso desc),
         case when p.alias_oculto then null else p.alias_publico end, p.progreso, p.creado_en
    from public.participacion_desafio p
   where p.desafio_id = p_desafio
     and exists (select 1 from public.membresia m
                  where m.usuario_id = p.usuario_id and m.gimnasio_id = p.gimnasio_id
                    and m.rol = 'socio' and m.estado = 'activa');
$$;
revoke all on function privado.desafio_propio(uuid), privado.ranking(uuid) from public, anon, authenticated;

create function public.desafios_de_la_app(p_gimnasio uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_hoy date := privado.hoy_de_la_cadena(p_gimnasio);
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[]), 'SIN_PERMISO');
  return jsonb_build_object(
    'hoy', v_hoy,
    'ultimoAlias', (select p.alias_publico from public.participacion_desafio p
                     where p.usuario_id = v_uid and p.gimnasio_id = p_gimnasio and p.alias_publico is not null
                       and not p.alias_oculto
                     order by p.creado_en desc limit 1),
    'desafios', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', d.id, 'titulo', d.titulo, 'descripcion', d.descripcion, 'tipo', d.tipo,
               'ejercicioId', d.ejercicio_id, 'ejercicioNombre', ej.nombre, 'objetivo', d.objetivo,
               'inicio', d.inicio, 'fin', d.fin, 'rankingVisible', d.ranking_visible,
               'estado', privado.estado_de_desafio(d.inicio, d.fin, v_hoy),
               'participantes', r.total, 'participa', p.id is not null, 'progreso', p.progreso,
               'posicion', case when d.ranking_visible then r.posicion end,
               'alias', p.alias_publico, 'aliasOculto', coalesce(p.alias_oculto, false))
             order by d.fin, d.titulo, d.id)
        from public.desafio d
        left join public.ejercicio ej on ej.id = d.ejercicio_id
        left join public.participacion_desafio p on p.desafio_id = d.id and p.usuario_id = v_uid
        cross join lateral (
          select count(*) as total, max(x.posicion) filter (where x.usuario_id = v_uid) as posicion
            from privado.ranking(d.id) x) r
       where d.gimnasio_id = p_gimnasio and d.borrado_en is null
         and (v_hoy <= d.fin or p.id is not null)), '[]'::jsonb));
end;
$$;

-- Sumarse, o cambiar el alias si ya participa. Sin ranking no hay alias.
create function public.participar_en_desafio(p_desafio uuid, p_alias text default null) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_d public.desafio := privado.desafio_propio(p_desafio);
  v_p public.participacion_desafio;
  v_hoy date := privado.hoy_de_la_cadena(v_d.gimnasio_id);
  v_alias text := btrim(p_alias);
begin
  perform privado.exigir(privado.es_miembro(v_d.gimnasio_id, array['socio']::public.rol_membresia[]), 'SIN_PERMISO');
  perform privado.exigir(privado.gimnasio_activo(v_d.gimnasio_id), 'CADENA_SUSPENDIDA');
  select * into v_p from public.participacion_desafio p where p.desafio_id = p_desafio and p.usuario_id = v_uid for update;
  -- Sumarse: hasta el último día. Cambiar el alias: hasta que se cierra.
  perform privado.exigir(v_hoy <= v_d.fin + case when v_p.id is null then 0 else 3 end, 'DESAFIO_TERMINADO');

  if v_d.ranking_visible then
    perform privado.exigir(
      v_alias is not null and length(v_alias) between 3 and 20 and v_alias ~ '^[[:alnum:] _.-]+$', 'ALIAS_INVALIDO');
    -- El alias que ocultó el gimnasio no se puede volver a poner.
    perform privado.exigir(
      not coalesce(v_p.alias_oculto and privado.normalizar(v_alias) = privado.normalizar(v_p.alias_publico), false),
      'ALIAS_INVALIDO');
  else
    v_alias := null;
  end if;

  begin
    insert into public.participacion_desafio (desafio_id, usuario_id, gimnasio_id, alias_publico)
    values (p_desafio, v_uid, v_d.gimnasio_id, v_alias)
    on conflict (desafio_id, usuario_id) do update set alias_publico = excluded.alias_publico, alias_oculto = false;
  exception when unique_violation then
    raise exception 'ALIAS_EN_USO' using errcode = 'P0001';
  end;

  perform privado.actualizar_desafios(v_uid, v_d.gimnasio_id);
  perform privado.otorgar_logros(v_uid, v_d.gimnasio_id, null);
end;
$$;

create function public.dejar_desafio(p_desafio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_d public.desafio := privado.desafio_propio(p_desafio);
begin
  perform privado.exigir(privado.es_miembro(v_d.gimnasio_id, array['socio']::public.rol_membresia[]), 'SIN_PERMISO');
  perform privado.exigir(privado.gimnasio_activo(v_d.gimnasio_id), 'CADENA_SUSPENDIDA');
  perform privado.exigir(privado.hoy_de_la_cadena(v_d.gimnasio_id) <= v_d.fin, 'DESAFIO_TERMINADO');
  delete from public.participacion_desafio p where p.desafio_id = p_desafio and p.usuario_id = v_uid;
end;
$$;

-- Los 50 primeros más la fila propia. Solo para quien participa. Sin ningún identificador.
create function public.ranking_desafio(p_desafio uuid)
returns table (posicion bigint, alias text, progreso numeric, es_propia boolean)
language sql stable security definer set search_path = '' as $$
  with filas as (
    select x.*, row_number() over (order by x.posicion, x.creado_en, x.participacion) as fila,
           x.usuario_id = (select auth.uid()) as propia
      from public.desafio d
      cross join lateral privado.ranking(d.id) x
     where d.id = p_desafio and d.borrado_en is null and d.ranking_visible
       and privado.es_miembro(d.gimnasio_id, array['socio']::public.rol_membresia[])
       and exists (select 1 from public.participacion_desafio p
                    where p.desafio_id = d.id and p.usuario_id = (select auth.uid()))
  )
  select f.posicion, f.alias, f.progreso, f.propia from filas f where f.fila <= 50 or f.propia order by f.fila;
$$;

create function public.mis_logros(p_gimnasio uuid)
returns table (clave text, metrica public.metrica_logro, umbral integer, orden smallint, avance numeric,
               obtenido_en timestamptz, visto_en timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := privado.usuario_actual();
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[]), 'SIN_PERMISO');
  return query
    select l.clave, l.metrica, l.umbral, l.orden,
           case when u.logro is not null then l.umbral else least(v.valor, l.umbral) end::numeric,
           u.obtenido_en, u.visto_en
      from public.logro l
      join privado.valores_de_logros(v_uid, p_gimnasio) v on v.metrica = l.metrica
      left join public.logro_usuario u on u.usuario_id = v_uid and u.gimnasio_id = p_gimnasio and u.logro = l.clave
     order by l.orden;
end;
$$;

create function public.marcar_logros_vistos(p_gimnasio uuid, p_claves text[]) returns void
language sql volatile security definer set search_path = '' as $$
  update public.logro_usuario u set visto_en = now()
   where u.usuario_id = privado.usuario_actual() and u.gimnasio_id = p_gimnasio
     and u.logro = any (p_claves) and u.visto_en is null;
$$;

-- -----------------------------------------------------------------------------
-- 5. Funciones del panel (D6, D7): Jefe y admin de sede de la cadena
-- -----------------------------------------------------------------------------
create function privado.exigir_gestion_de_desafios(p_gimnasio uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.usuario_actual();
  perform privado.exigir(privado.gestiona_cadena(p_gimnasio), 'SIN_PERMISO');
end;
$$;

-- El desafío que se quiere gestionar. Para quien no es de la cadena no existe.
create function privado.desafio_gestionado(p_desafio uuid) returns public.desafio
language plpgsql stable security definer set search_path = '' as $$
declare
  v_desafio public.desafio := privado.desafio_propio(p_desafio);
begin
  perform privado.exigir_gestion_de_desafios(v_desafio.gimnasio_id);
  return v_desafio;
end;
$$;
revoke all on function privado.exigir_gestion_de_desafios(uuid), privado.desafio_gestionado(uuid)
  from public, anon, authenticated;

create function public.desafios_del_panel(p_gimnasio uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_hoy date := privado.hoy_de_la_cadena(p_gimnasio);
begin
  perform privado.exigir_gestion_de_desafios(p_gimnasio);
  return jsonb_build_object(
    'hoy', v_hoy,
    'desafios', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', d.id, 'titulo', d.titulo, 'descripcion', d.descripcion, 'tipo', d.tipo,
               'ejercicioId', d.ejercicio_id, 'ejercicioNombre', ej.nombre, 'objetivo', d.objetivo,
               'inicio', d.inicio, 'fin', d.fin, 'rankingVisible', d.ranking_visible,
               'estado', privado.estado_de_desafio(d.inicio, d.fin, v_hoy),
               'participantes', r.participantes, 'cumplieron', r.cumplieron, 'mejor', r.mejor,
               'bloqueado', v_hoy >= d.inicio or r.participantes > 0)
             order by d.inicio, d.titulo, d.id)
        from public.desafio d
        left join public.ejercicio ej on ej.id = d.ejercicio_id
        cross join lateral (
          select count(*) as participantes, count(*) filter (where x.progreso >= d.objetivo) as cumplieron,
                 max(x.progreso) as mejor
            from privado.ranking(d.id) x) r
       where d.gimnasio_id = p_gimnasio and d.borrado_en is null), '[]'::jsonb));
end;
$$;

-- Crea (sin `id`) o edita un desafío. Empezado o con participantes, solo cambian título y descripción.
create function public.guardar_desafio(p_gimnasio uuid, p_desafio jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id uuid;
  v_titulo text;
  v_descripcion text;
  v_tipo public.tipo_desafio;
  v_ejercicio uuid;
  v_objetivo numeric;
  v_inicio date;
  v_fin date;
  v_ranking boolean;
  v_actual public.desafio;
  v_hoy date := privado.hoy_de_la_cadena(p_gimnasio);
  v_cambia_reglas boolean;
begin
  perform privado.exigir_gestion_de_desafios(p_gimnasio);
  perform privado.exigir(privado.gimnasio_activo(p_gimnasio), 'CADENA_SUSPENDIDA');
  begin
    v_id := (p_desafio ->> 'id')::uuid;
    v_titulo := btrim(p_desafio ->> 'titulo');
    v_descripcion := nullif(btrim(p_desafio ->> 'descripcion'), '');
    v_tipo := (p_desafio ->> 'tipo')::public.tipo_desafio;
    v_ejercicio := (p_desafio ->> 'ejercicioId')::uuid;
    v_objetivo := (p_desafio ->> 'objetivo')::numeric;
    v_inicio := (p_desafio ->> 'inicio')::date;
    v_fin := (p_desafio ->> 'fin')::date;
    v_ranking := coalesce((p_desafio ->> 'rankingVisible')::boolean, true);
  exception when data_exception then
    raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
  end;

  if v_id is null then
    perform privado.exigir(v_inicio >= v_hoy, 'DATOS_INVALIDOS');
  else
    select * into v_actual from public.desafio d
     where d.id = v_id and d.gimnasio_id = p_gimnasio and d.borrado_en is null for update;
    perform privado.exigir(v_actual.id is not null, 'DESAFIO_INEXISTENTE');
    v_cambia_reglas := (v_tipo, v_ejercicio, v_objetivo, v_inicio, v_fin, v_ranking)
      is distinct from (v_actual.tipo, v_actual.ejercicio_id, v_actual.objetivo, v_actual.inicio, v_actual.fin,
                        v_actual.ranking_visible);
    if v_cambia_reglas then
      perform privado.exigir(
        v_hoy < v_actual.inicio
          and not exists (select 1 from public.participacion_desafio p where p.desafio_id = v_id),
        'DESAFIO_BLOQUEADO');
      perform privado.exigir(v_inicio >= v_hoy, 'DATOS_INVALIDOS');
    end if;
  end if;

  begin
    if v_id is null then
      insert into public.desafio (gimnasio_id, titulo, descripcion, tipo, ejercicio_id, objetivo, inicio, fin, ranking_visible)
      values (p_gimnasio, v_titulo, v_descripcion, v_tipo, v_ejercicio, v_objetivo, v_inicio, v_fin, v_ranking)
      returning id into v_id;
    else
      update public.desafio d
         set titulo = v_titulo, descripcion = v_descripcion, tipo = v_tipo, ejercicio_id = v_ejercicio,
             objetivo = v_objetivo, inicio = v_inicio, fin = v_fin, ranking_visible = v_ranking
       where d.id = v_id;
    end if;
  exception when integrity_constraint_violation or data_exception then
    raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
  end;
  return v_id;
end;
$$;

create function public.borrar_desafio(p_desafio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_d public.desafio := privado.desafio_gestionado(p_desafio);
begin
  perform privado.exigir(privado.gimnasio_activo(v_d.gimnasio_id), 'CADENA_SUSPENDIDA');
  update public.desafio d set borrado_en = now() where d.id = p_desafio;
end;
$$;

-- El ranking del panel trae el id de la participación solo para poder ocultar un alias: es un
-- número al azar que no aparece en ninguna otra lectura.
create function public.ranking_desafio_panel(p_desafio uuid, p_desde integer default 0, p_limite integer default 50)
returns table (participacion uuid, posicion bigint, alias text, progreso numeric, total bigint)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_d public.desafio := privado.desafio_gestionado(p_desafio);
begin
  return query
    select x.participacion, x.posicion, x.alias, x.progreso, count(*) over ()
      from privado.ranking(v_d.id) x
     where v_d.ranking_visible
     order by x.posicion, x.creado_en, x.participacion
    offset greatest(coalesce(p_desde, 0), 0) limit least(greatest(coalesce(p_limite, 50), 1), 1000);
end;
$$;

create function public.ocultar_alias(p_participacion uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_desafio uuid := (select p.desafio_id from public.participacion_desafio p where p.id = p_participacion);
  v_d public.desafio := privado.desafio_gestionado(v_desafio);
begin
  perform privado.exigir(privado.gimnasio_activo(v_d.gimnasio_id), 'CADENA_SUSPENDIDA');
  update public.participacion_desafio p set alias_oculto = true
   where p.id = p_participacion and p.alias_publico is not null;
end;
$$;

revoke all on function public.desafios_de_la_app(uuid), public.participar_en_desafio(uuid, text),
  public.dejar_desafio(uuid), public.ranking_desafio(uuid), public.mis_logros(uuid),
  public.marcar_logros_vistos(uuid, text[]), public.desafios_del_panel(uuid), public.guardar_desafio(uuid, jsonb),
  public.borrar_desafio(uuid), public.ranking_desafio_panel(uuid, integer, integer), public.ocultar_alias(uuid)
  from public, anon;
grant execute on function public.desafios_de_la_app(uuid), public.participar_en_desafio(uuid, text),
  public.dejar_desafio(uuid), public.ranking_desafio(uuid), public.mis_logros(uuid),
  public.marcar_logros_vistos(uuid, text[]), public.desafios_del_panel(uuid), public.guardar_desafio(uuid, jsonb),
  public.borrar_desafio(uuid), public.ranking_desafio_panel(uuid, integer, integer), public.ocultar_alias(uuid)
  to authenticated;

-- -----------------------------------------------------------------------------
-- 6. Enganche en la sincronización (D5): `logrosNuevos` junto a `recordsNuevos`
-- -----------------------------------------------------------------------------
create or replace function privado.estado_entrenamiento(p_entrenamiento uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', e.id, 'gimnasioId', e.gimnasio_id, 'version', e.version, 'dispositivoId', e.dispositivo_id,
    'rutinaId', e.rutina_id, 'sedeId', e.sede_id, 'titulo', e.titulo, 'notas', e.notas,
    'inicio', e.inicio, 'fin', e.fin, 'pesoCorporalKg', e.peso_corporal_kg,
    'visibleEntrenador', e.visible_entrenador, 'fotoPath', e.foto_path, 'borrado', e.borrado_en is not null,
    'duracionS', e.duracion_s, 'volumenKg', e.volumen_kg, 'seriesTotal', e.series_total,
    'ejercicios', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', d.id, 'ejercicioId', d.ejercicio_id, 'orden', d.orden, 'grupoSuperserie', d.grupo_superserie,
               'nota', d.nota, 'descansoS', d.descanso_s,
               'series', coalesce((
                 select jsonb_agg(jsonb_build_object(
                          'id', s.id, 'numero', s.numero, 'tipoSerie', s.tipo_serie, 'pesoKg', s.peso_kg,
                          'reps', s.reps, 'duracionS', s.duracion_s, 'distanciaM', s.distancia_m,
                          'rpe', s.rpe, 'rir', s.rir, 'completada', s.completada, 'completadaEn', s.completada_en,
                          'borrada', s.borrada_en is not null) order by s.numero, s.id)
                   from public.serie_registrada s where s.ejercicio_entrenamiento_id = d.id), '[]'::jsonb))
             order by d.orden)
        from public.ejercicio_de_entrenamiento d where d.entrenamiento_id = e.id), '[]'::jsonb),
    'recordsNuevos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'ejercicioId', r.ejercicio_id, 'tipoRecord', r.tipo_record, 'valor', r.valor, 'serieId', r.serie_id)
             order by r.ejercicio_id, r.tipo_record)
        from public.record_personal r where r.entrenamiento_id = e.id), '[]'::jsonb),
    'logrosNuevos', coalesce((
      select jsonb_agg(u.logro order by l.orden)
        from public.logro_usuario u join public.logro l on l.clave = u.logro
       where u.usuario_id = e.usuario_id and u.entrenamiento_id = e.id), '[]'::jsonb))
  from public.entrenamiento e where e.id = p_entrenamiento;
$$;

create or replace function public.sync_entrenamiento(p_entrenamiento jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_id uuid;
  v_gimnasio uuid;
  v_version integer;
  v_inicio timestamptz;
  v_sede uuid;
  v_borrado boolean;
  v_ejercicios jsonb;
  v_guardado public.entrenamiento;
  v_cadena public.gimnasio;
  v_aplicado boolean := false;
  v_tocados uuid[] := '{}';
  v_n integer;
  v_restriccion text;
begin
  perform privado.exigir(jsonb_typeof(p_entrenamiento) = 'object', 'DATOS_INVALIDOS');
  begin
    v_id := (p_entrenamiento ->> 'id')::uuid;
    v_gimnasio := (p_entrenamiento ->> 'gimnasioId')::uuid;
    v_version := (p_entrenamiento ->> 'version')::integer;
    v_inicio := (p_entrenamiento ->> 'inicio')::timestamptz;
    v_sede := (p_entrenamiento ->> 'sedeId')::uuid;
    v_borrado := coalesce((p_entrenamiento ->> 'borrado')::boolean, false);
  exception when data_exception then
    raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
  end;
  v_ejercicios := coalesce(p_entrenamiento -> 'ejercicios', '[]'::jsonb);

  -- Forma y límites: hasta 50 ejercicios y 50 series por ejercicio.
  perform privado.exigir(
    v_id is not null and v_gimnasio is not null and v_version is not null and v_inicio is not null
      and jsonb_typeof(v_ejercicios) = 'array'
      and case when jsonb_typeof(v_ejercicios) = 'array' then jsonb_array_length(v_ejercicios) <= 50 end,
    'DATOS_INVALIDOS');
  perform privado.exigir(not exists (
    select 1 from jsonb_array_elements(v_ejercicios) x
     where case when jsonb_typeof(x) <> 'object' or jsonb_typeof(x -> 'series') is distinct from 'array' then true
                else jsonb_array_length(x -> 'series') > 50
                  or exists (select 1 from jsonb_array_elements(x -> 'series') y where jsonb_typeof(y) <> 'object') end),
    'DATOS_INVALIDOS');

  perform privado.exigir(privado.es_miembro(v_gimnasio, array['socio']::public.rol_membresia[]), 'SIN_PERMISO');
  perform privado.exigir(v_sede is null or exists (
    select 1 from public.sede s where s.id = v_sede and s.gimnasio_id = v_gimnasio), 'DATOS_INVALIDOS');

  select * into v_guardado from public.entrenamiento e where e.id = v_id for update;
  if v_guardado.id is not null then
    perform privado.exigir(v_guardado.usuario_id = v_uid, 'ENTRENAMIENTO_AJENO');
    perform privado.exigir(v_guardado.gimnasio_id = v_gimnasio, 'DATOS_INVALIDOS');
  end if;

  -- Cadena suspendida: solo lo que empezó antes de la suspensión. Dada de baja: nada (D9).
  select * into v_cadena from public.gimnasio g where g.id = v_gimnasio;
  if v_cadena.estado <> 'activo' then
    perform privado.exigir(
      v_cadena.estado = 'suspendido'
        and v_inicio < v_cadena.suspendida_en
        and (v_guardado.id is null or v_guardado.inicio < v_cadena.suspendida_en),
      'CADENA_SUSPENDIDA');
  end if;

  if v_guardado.id is not null and (v_guardado.borrado_en is not null or v_version = v_guardado.version) then
    return privado.estado_entrenamiento(v_id) || jsonb_build_object('aplicado', false);
  end if;

  if v_guardado.id is not null then
    v_tocados := array(select d.ejercicio_id from public.ejercicio_de_entrenamiento d where d.entrenamiento_id = v_id);
  end if;

  begin
    if v_guardado.id is null or v_version > v_guardado.version then
      -- Datos del entrenamiento.
      if v_guardado.id is null then
        insert into public.entrenamiento (id, usuario_id, gimnasio_id, sede_id, rutina_id, dispositivo_id, titulo, notas,
          foto_path, inicio, fin, peso_corporal_kg, visible_entrenador, version, borrado_en)
        values (v_id, v_uid, v_gimnasio, v_sede, (p_entrenamiento ->> 'rutinaId')::uuid,
          btrim(p_entrenamiento ->> 'dispositivoId'), btrim(p_entrenamiento ->> 'titulo'),
          nullif(btrim(p_entrenamiento ->> 'notas'), ''), p_entrenamiento ->> 'fotoPath',
          v_inicio, (p_entrenamiento ->> 'fin')::timestamptz, (p_entrenamiento ->> 'pesoCorporalKg')::numeric,
          coalesce((p_entrenamiento ->> 'visibleEntrenador')::boolean, false), v_version,
          case when v_borrado then now() end)
        on conflict (id) do nothing;
        if not found then
          -- Otro pedido lo creó al mismo tiempo: se procesa de nuevo contra lo guardado.
          return public.sync_entrenamiento(p_entrenamiento);
        end if;
      elsif v_borrado then
        update public.entrenamiento e set version = v_version, borrado_en = now() where e.id = v_id;
      else
        update public.entrenamiento e
           set sede_id = v_sede, rutina_id = (p_entrenamiento ->> 'rutinaId')::uuid,
               dispositivo_id = btrim(p_entrenamiento ->> 'dispositivoId'), titulo = btrim(p_entrenamiento ->> 'titulo'),
               notas = nullif(btrim(p_entrenamiento ->> 'notas'), ''), foto_path = p_entrenamiento ->> 'fotoPath',
               inicio = v_inicio, fin = (p_entrenamiento ->> 'fin')::timestamptz,
               peso_corporal_kg = (p_entrenamiento ->> 'pesoCorporalKg')::numeric,
               visible_entrenador = coalesce((p_entrenamiento ->> 'visibleEntrenador')::boolean, false),
               version = v_version
         where e.id = v_id;
      end if;

      if not v_borrado then
        -- Lista de ejercicios: los que no vienen se quitan con sus series.
        delete from public.ejercicio_de_entrenamiento d
         where d.entrenamiento_id = v_id
           and not exists (select 1 from jsonb_array_elements(v_ejercicios) x where x ->> 'id' = d.id::text);

        insert into public.ejercicio_de_entrenamiento as d (id, entrenamiento_id, ejercicio_id, orden, grupo_superserie, nota, descanso_s)
        select x.id, v_id, x."ejercicioId", x.orden, x."grupoSuperserie", nullif(btrim(x.nota), ''), x."descansoS"
          from jsonb_to_recordset(v_ejercicios) as x(
                 id uuid, "ejercicioId" uuid, orden smallint, "grupoSuperserie" smallint, nota text, "descansoS" smallint)
        on conflict (id) do update
           set ejercicio_id = excluded.ejercicio_id, orden = excluded.orden, grupo_superserie = excluded.grupo_superserie,
               nota = excluded.nota, descanso_s = excluded.descanso_s
         where d.entrenamiento_id = v_id;
        get diagnostics v_n = row_count;
        -- Un id de ejercicio que pertenece a otro entrenamiento no se toca: el pedido es inválido.
        perform privado.exigir(v_n = jsonb_array_length(v_ejercicios), 'DATOS_INVALIDOS');

        -- Series fusionadas por id: las del pedido se insertan o actualizan; las que no vienen quedan.
        insert into public.serie_registrada as s (id, ejercicio_entrenamiento_id, numero, tipo_serie, peso_kg, reps,
          duracion_s, distancia_m, rpe, rir, completada, completada_en, borrada_en)
        select y.id, (x ->> 'id')::uuid, y.numero, coalesce(y."tipoSerie", 'normal'), y."pesoKg", y.reps,
               y."duracionS", y."distanciaM", y.rpe, y.rir, coalesce(y.completada, false), y."completadaEn",
               case when coalesce(y.borrada, false) then now() end
          from jsonb_array_elements(v_ejercicios) x
         cross join lateral jsonb_to_recordset(x -> 'series') as y(
                 id uuid, numero smallint, "tipoSerie" public.tipo_serie, "pesoKg" numeric, reps smallint,
                 "duracionS" integer, "distanciaM" numeric, rpe numeric, rir smallint, completada boolean,
                 "completadaEn" timestamptz, borrada boolean)
        on conflict (id) do update
           set ejercicio_entrenamiento_id = excluded.ejercicio_entrenamiento_id, numero = excluded.numero,
               tipo_serie = excluded.tipo_serie, peso_kg = excluded.peso_kg, reps = excluded.reps,
               duracion_s = excluded.duracion_s, distancia_m = excluded.distancia_m, rpe = excluded.rpe,
               rir = excluded.rir, completada = excluded.completada, completada_en = excluded.completada_en,
               borrada_en = case when excluded.borrada_en is null then null else coalesce(s.borrada_en, excluded.borrada_en) end
         where exists (select 1 from public.ejercicio_de_entrenamiento d
                        where d.id = s.ejercicio_entrenamiento_id and d.entrenamiento_id = v_id);
        get diagnostics v_n = row_count;
        perform privado.exigir(
          v_n = (select coalesce(sum(jsonb_array_length(x -> 'series')), 0) from jsonb_array_elements(v_ejercicios) x),
          'DATOS_INVALIDOS');
      end if;
      v_aplicado := true;
    else
      -- Pedido viejo: solo se suman las series que el servidor no tenía, en ejercicios que siguen.
      insert into public.serie_registrada (id, ejercicio_entrenamiento_id, numero, tipo_serie, peso_kg, reps,
        duracion_s, distancia_m, rpe, rir, completada, completada_en)
      select y.id, (x ->> 'id')::uuid, y.numero, coalesce(y."tipoSerie", 'normal'), y."pesoKg", y.reps,
             y."duracionS", y."distanciaM", y.rpe, y.rir, coalesce(y.completada, false), y."completadaEn"
        from jsonb_array_elements(v_ejercicios) x
       cross join lateral jsonb_to_recordset(x -> 'series') as y(
               id uuid, numero smallint, "tipoSerie" public.tipo_serie, "pesoKg" numeric, reps smallint,
               "duracionS" integer, "distanciaM" numeric, rpe numeric, rir smallint, completada boolean,
               "completadaEn" timestamptz, borrada boolean)
       where not coalesce(y.borrada, false)
         and exists (select 1 from public.ejercicio_de_entrenamiento d
                      where d.id = (x ->> 'id')::uuid and d.entrenamiento_id = v_id)
      on conflict (id) do nothing;
      get diagnostics v_n = row_count;
      v_aplicado := v_n > 0;
    end if;

    -- Orden único dentro del entrenamiento, comprobado al final de los cambios.
    set constraints public.ejercicio_de_entrenamiento_orden_uk immediate;
    set constraints public.ejercicio_de_entrenamiento_orden_uk deferred;
  exception
    when unique_violation then
      get stacked diagnostics v_restriccion = constraint_name;
      if v_restriccion = 'entrenamiento_en_curso_uk' then
        raise exception 'SESION_EN_CURSO' using errcode = 'P0001';
      end if;
      raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
    when integrity_constraint_violation or data_exception or cardinality_violation then
      raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
  end;

  if v_aplicado then
    perform privado.recalcular_entrenamiento(v_id);
    v_tocados := v_tocados || array(select d.ejercicio_id from public.ejercicio_de_entrenamiento d where d.entrenamiento_id = v_id);
    perform privado.recalcular_records(v_uid, v_gimnasio, v_tocados);
    -- Una falla en desafíos o logros no puede perder el entrenamiento: la próxima sincronización
    -- recalcula todo (C-41, D5).
    begin
      perform privado.actualizar_desafios(v_uid, v_gimnasio);
      perform privado.otorgar_logros(v_uid, v_gimnasio, v_id);
    exception when others then
      raise warning 'desafios y logros: % (%)', sqlerrm, sqlstate;
    end;
  end if;

  return privado.estado_entrenamiento(v_id) || jsonb_build_object('aplicado', v_aplicado);
end;
$$;

-- -----------------------------------------------------------------------------
-- 7. Datos del titular: participaciones y logros se exportan y se borran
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
    ['logros', 'select * from public.logro_usuario where usuario_id = $1 and gimnasio_id = $2 order by obtenido_en']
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
  delete from public.consentimiento where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.perfil_cadena where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.membresia where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  perform set_config('app.borrando_titular', 'off', true);
end;
$$;

-- -----------------------------------------------------------------------------
-- 8. Historial anterior: quien ya entrenaba recibe los logros que le corresponden
-- -----------------------------------------------------------------------------
do $$
begin
  perform privado.otorgar_logros(t.usuario_id, t.gimnasio_id, null)
     from (select distinct e.usuario_id, e.gimnasio_id from public.entrenamiento e) t;
end;
$$;
