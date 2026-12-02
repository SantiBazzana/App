-- =============================================================================
-- C-14 db-entrenamiento-sync-rpc
-- Entrenamientos del socio con sus ejercicios y series, sincronización idempotente desde el
-- teléfono, récords personales recalculados por el servidor, comentarios del entrenador,
-- fotos y ejercicios recientes.
-- Diseño: openspec/changes/c-14-db-entrenamiento-sync-rpc/design.md (D1 a D12).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tipos. Mismos ids que packages/shared/src/dominio/enums.ts (un test de Vitest los compara).
-- -----------------------------------------------------------------------------
create type public.tipo_serie as enum ('calentamiento', 'normal', 'fallo', 'drop');
create type public.tipo_record as enum (
  'mayor_peso', 'mejor_1rm', 'mayor_volumen_serie', 'mas_reps', 'mayor_distancia', 'menor_tiempo', 'mayor_duracion'
);

-- -----------------------------------------------------------------------------
-- 2. Momento de la suspensión de la cadena (D9). Lo completa un trigger al pasar a
--    `suspendido` y lo vacía al salir de ese estado. No se otorga a nadie para escribir.
-- -----------------------------------------------------------------------------
alter table public.gimnasio add column suspendida_en timestamptz;
update public.gimnasio set suspendida_en = now() where estado = 'suspendido';
alter table public.gimnasio add constraint gimnasio_suspendida_coherente
  check ((estado = 'suspendido') = (suspendida_en is not null));

create function privado.marcar_suspension() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.estado = 'suspendido' then
    if tg_op = 'INSERT' or old.estado is distinct from 'suspendido' then
      new.suspendida_en := now();
    end if;
  else
    new.suspendida_en := null;
  end if;
  return new;
end;
$$;
revoke all on function privado.marcar_suspension() from public, anon, authenticated;

create trigger gimnasio_marcar_suspension before insert or update of estado on public.gimnasio
  for each row execute function privado.marcar_suspension();

-- -----------------------------------------------------------------------------
-- 3. Cálculos del servidor (D2, D6). EXCEPCIÓN a la regla dura 6 aprobada por el usuario
--    el 2026-12-02: son copia de packages/shared/src/entrenamiento (volumen.ts, uno-rm.ts,
--    records.ts y CAMPOS_POR_TIPO_EJERCICIO). La paridad la prueban los casos de
--    casos-paridad.json, que generan supabase/tests/225_paridad_calculos.test.sql.
--    Si cambiás una fórmula, cambiala en los dos lados y regenerá el test.
-- -----------------------------------------------------------------------------
create function privado.campos_de_tipo(p_tipo public.tipo_ejercicio) returns text[]
language sql immutable parallel safe set search_path = '' as $$
  select case p_tipo
    when 'peso_reps' then array['peso_kg', 'reps']
    when 'reps_peso_corporal' then array['reps']
    when 'peso_corporal_lastre' then array['reps', 'peso_kg']
    when 'peso_corporal_asistido' then array['reps', 'peso_kg']
    when 'duracion' then array['duracion_s']
    when 'duracion_peso' then array['peso_kg', 'duracion_s']
    when 'distancia_duracion' then array['distancia_m', 'duracion_s']
    when 'peso_distancia' then array['peso_kg', 'distancia_m']
  end;
$$;

-- Kilos efectivos (RN-EN-07). Null si falta el peso corporal o el tipo no tiene kilos.
create function privado.kilos_efectivos(p_tipo public.tipo_ejercicio, p_peso_kg numeric, p_peso_corporal_kg numeric)
returns numeric
language sql immutable parallel safe set search_path = '' as $$
  select case
    when p_tipo in ('peso_reps', 'duracion_peso', 'peso_distancia') then coalesce(p_peso_kg, 0)
    when p_tipo in ('reps_peso_corporal', 'peso_corporal_lastre', 'peso_corporal_asistido') then
      case
        when p_peso_corporal_kg is null or p_peso_corporal_kg <= 0 then null
        when p_tipo = 'reps_peso_corporal' then p_peso_corporal_kg
        when p_tipo = 'peso_corporal_lastre' then p_peso_corporal_kg + coalesce(p_peso_kg, 0)
        else greatest(0, p_peso_corporal_kg - coalesce(p_peso_kg, 0))
      end
  end;
$$;

-- Volumen de una serie = kilos efectivos × repeticiones. Null si la serie no suma.
create function privado.volumen_serie(
  p_tipo public.tipo_ejercicio, p_tipo_serie public.tipo_serie, p_completada boolean,
  p_peso_kg numeric, p_reps integer, p_peso_corporal_kg numeric
) returns numeric
language sql immutable parallel safe set search_path = '' as $$
  select case
    when not p_completada or p_tipo_serie = 'calentamiento' then null
    when p_tipo not in ('peso_reps', 'reps_peso_corporal', 'peso_corporal_lastre', 'peso_corporal_asistido') then null
    when coalesce(p_reps, 0) = 0 then null
    else privado.kilos_efectivos(p_tipo, p_peso_kg, p_peso_corporal_kg) * p_reps
  end;
$$;

-- 1RM estimado con Epley, a un decimal; sin estimar con más de 12 repeticiones (SU-08).
create function privado.estimar_1rm(p_kilos numeric, p_reps integer) returns numeric
language sql immutable parallel safe set search_path = '' as $$
  select case
    when p_kilos is null or p_kilos <= 0 or p_reps is null or p_reps <= 0 or p_reps > 12 then null
    when p_reps = 1 then round(p_kilos, 1)
    else round(p_kilos * (1 + p_reps::numeric / 30), 1)
  end;
$$;

-- Valores con los que una serie compite por cada récord (D7), como objeto {tipo_record: valor}.
create function privado.records_de_serie(
  p_tipo public.tipo_ejercicio, p_tipo_serie public.tipo_serie, p_completada boolean,
  p_peso_kg numeric, p_reps integer, p_duracion_s integer, p_distancia_m numeric, p_peso_corporal_kg numeric
) returns jsonb
language sql immutable parallel safe set search_path = '' as $$
  select case when not p_completada or p_tipo_serie = 'calentamiento' then '{}'::jsonb
  else jsonb_strip_nulls(jsonb_build_object(
    'mayor_peso', case
      when p_tipo in ('peso_reps', 'peso_corporal_lastre', 'peso_corporal_asistido', 'duracion_peso', 'peso_distancia')
       and k.kg > 0 then k.kg end,
    'mejor_1rm', case
      when p_tipo in ('peso_reps', 'peso_corporal_lastre', 'peso_corporal_asistido') and k.kg > 0
      then privado.estimar_1rm(k.kg, coalesce(p_reps, 0)) end,
    'mayor_volumen_serie', case when k.volumen > 0 then k.volumen end,
    'mas_reps', case
      when p_tipo in ('peso_reps', 'reps_peso_corporal', 'peso_corporal_lastre', 'peso_corporal_asistido')
       and coalesce(p_reps, 0) > 0 then p_reps end,
    'mayor_duracion', case
      when p_tipo in ('duracion', 'duracion_peso') and coalesce(p_duracion_s, 0) > 0 then p_duracion_s end,
    'mayor_distancia', case
      when p_tipo in ('distancia_duracion', 'peso_distancia') and coalesce(p_distancia_m, 0) > 0 then p_distancia_m end
  )) end
  from (select privado.kilos_efectivos(p_tipo, p_peso_kg, p_peso_corporal_kg) as kg,
               privado.volumen_serie(p_tipo, p_tipo_serie, p_completada, p_peso_kg, p_reps, p_peso_corporal_kg) as volumen) k;
$$;

revoke all on function
  privado.campos_de_tipo(public.tipo_ejercicio),
  privado.kilos_efectivos(public.tipo_ejercicio, numeric, numeric),
  privado.volumen_serie(public.tipo_ejercicio, public.tipo_serie, boolean, numeric, integer, numeric),
  privado.estimar_1rm(numeric, integer),
  privado.records_de_serie(public.tipo_ejercicio, public.tipo_serie, boolean, numeric, integer, integer, numeric, numeric)
  from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4. Tablas (D1, D2, D8)
-- -----------------------------------------------------------------------------
create table public.entrenamiento (
  -- Generado en el teléfono: es la clave de la sincronización idempotente.
  id uuid primary key,
  usuario_id uuid not null references public.perfil (id),
  gimnasio_id uuid not null references public.gimnasio (id),
  sede_id uuid references public.sede (id),
  -- Borrar una rutina no toca el historial.
  rutina_id uuid references public.rutina (id) on delete set null,
  dispositivo_id text not null check (length(dispositivo_id) between 1 and 100),
  titulo text not null check (titulo = btrim(titulo) and length(titulo) between 1 and 120),
  notas text check (notas is null or length(notas) <= 2000),
  foto_path text check (foto_path is null or length(foto_path) between 1 and 300),
  inicio timestamptz not null,
  fin timestamptz,
  duracion_s integer generated always as (floor(extract(epoch from (fin - inicio)))::integer) stored,
  -- Lo manda el teléfono (D6): sin peso, las series de peso corporal no suman volumen.
  peso_corporal_kg numeric(5, 2) check (peso_corporal_kg between 20 and 400),
  volumen_kg numeric(12, 2) not null default 0 check (volumen_kg >= 0),
  series_total integer not null default 0 check (series_total >= 0),
  visible_entrenador boolean not null default false,
  version integer not null check (version > 0),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  borrado_en timestamptz,
  constraint entrenamiento_fin_posterior check (fin is null or fin >= inicio)
);
create index entrenamiento_usuario_idx on public.entrenamiento (usuario_id, gimnasio_id, inicio desc);
create index entrenamiento_gimnasio_idx on public.entrenamiento (gimnasio_id);
create index entrenamiento_rutina_idx on public.entrenamiento (rutina_id) where rutina_id is not null;
-- RN-EN-11: una sola sesión en curso por socio y dispositivo.
create unique index entrenamiento_en_curso_uk on public.entrenamiento (usuario_id, dispositivo_id)
  where fin is null and borrado_en is null;

create trigger entrenamiento_actualizado_en before update on public.entrenamiento
  for each row execute function privado.tocar_actualizado_en();

create table public.ejercicio_de_entrenamiento (
  id uuid primary key default gen_random_uuid(),
  entrenamiento_id uuid not null references public.entrenamiento (id) on delete cascade,
  ejercicio_id uuid not null references public.ejercicio (id),
  orden smallint not null check (orden between 1 and 50),
  grupo_superserie smallint check (grupo_superserie between 1 and 50),
  nota text check (nota is null or length(nota) <= 500),
  descanso_s smallint check (descanso_s between 0 and 3600),
  -- Diferido: la sincronización reordena los ejercicios dentro de la misma transacción.
  constraint ejercicio_de_entrenamiento_orden_uk unique (entrenamiento_id, orden) deferrable initially deferred
);
create index ejercicio_de_entrenamiento_ejercicio_idx on public.ejercicio_de_entrenamiento (ejercicio_id, entrenamiento_id);

create table public.serie_registrada (
  id uuid primary key default gen_random_uuid(),
  ejercicio_entrenamiento_id uuid not null references public.ejercicio_de_entrenamiento (id) on delete cascade,
  numero smallint not null check (numero between 1 and 50),
  tipo_serie public.tipo_serie not null default 'normal',
  peso_kg numeric(6, 2) check (peso_kg between 0 and 1000),
  reps smallint check (reps between 0 and 1000),
  duracion_s integer check (duracion_s between 0 and 86400),
  distancia_m numeric(9, 2) check (distancia_m between 0 and 1000000),
  rpe numeric(3, 1) check (rpe between 1 and 10 and rpe * 2 = trunc(rpe * 2)),
  rir smallint check (rir between 0 and 10),
  completada boolean not null default false,
  completada_en timestamptz,
  -- Marca de borrado (D4): una versión vieja no la revive.
  borrada_en timestamptz,
  constraint serie_registrada_rpe_o_rir check (rpe is null or rir is null),
  constraint serie_registrada_completada_con_hora check (not completada or completada_en is not null)
);
create index serie_registrada_ejercicio_idx on public.serie_registrada (ejercicio_entrenamiento_id, numero);

create table public.record_personal (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfil (id),
  gimnasio_id uuid not null references public.gimnasio (id),
  ejercicio_id uuid not null references public.ejercicio (id),
  tipo_record public.tipo_record not null,
  valor numeric(12, 2) not null check (valor > 0),
  serie_id uuid not null references public.serie_registrada (id) on delete cascade,
  entrenamiento_id uuid not null references public.entrenamiento (id) on delete cascade,
  logrado_en timestamptz not null,
  constraint record_personal_uk unique (usuario_id, gimnasio_id, ejercicio_id, tipo_record)
);
create index record_personal_entrenamiento_idx on public.record_personal (entrenamiento_id);
create index record_personal_serie_idx on public.record_personal (serie_id);

create table public.comentario (
  id uuid primary key default gen_random_uuid(),
  entrenamiento_id uuid not null references public.entrenamiento (id) on delete cascade,
  autor_id uuid not null default auth.uid() references public.perfil (id),
  texto text not null check (texto = btrim(texto) and length(texto) between 1 and 1000),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index comentario_entrenamiento_idx on public.comentario (entrenamiento_id, creado_en);
create index comentario_autor_idx on public.comentario (autor_id);

create trigger comentario_actualizado_en before update on public.comentario
  for each row execute function privado.tocar_actualizado_en();

-- Qué ejercicio puede usar cada entrenamiento y tope de 50 por entrenamiento (D1).
-- Un ejercicio que se borró después no impide editar un entrenamiento viejo.
-- security definer: tiene que ver el ejercicio y el entrenamiento aunque la RLS no se los muestre.
create function privado.validar_ejercicio_de_entrenamiento() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entreno public.entrenamiento;
  v_ejercicio public.ejercicio;
begin
  -- Sin cambio de ejercicio no hay nada que validar. Con `insert ... on conflict` el trigger de
  -- insert corre también para la fila que ya existe: se trata igual.
  if (tg_op = 'UPDATE' and new.ejercicio_id = old.ejercicio_id and new.entrenamiento_id = old.entrenamiento_id)
     or (tg_op = 'INSERT' and exists (
           select 1 from public.ejercicio_de_entrenamiento d
            where d.id = new.id and d.ejercicio_id = new.ejercicio_id and d.entrenamiento_id = new.entrenamiento_id)) then
    return new;
  end if;
  select * into v_entreno from public.entrenamiento e where e.id = new.entrenamiento_id;
  select * into v_ejercicio from public.ejercicio e where e.id = new.ejercicio_id;

  perform privado.exigir(
    v_ejercicio.borrado_en is null and (
      v_ejercicio.ambito = 'global'
      or (v_ejercicio.gimnasio_id = v_entreno.gimnasio_id
          and (v_ejercicio.ambito = 'gimnasio' or v_ejercicio.usuario_id = v_entreno.usuario_id))),
    'EJERCICIO_NO_PERMITIDO');

  if tg_op = 'INSERT' then
    perform privado.exigir(
      (select count(*) from public.ejercicio_de_entrenamiento d
        where d.entrenamiento_id = new.entrenamiento_id and d.id <> new.id) < 50,
      'DATOS_INVALIDOS');
  end if;
  return new;
end;
$$;
revoke all on function privado.validar_ejercicio_de_entrenamiento() from public, anon, authenticated;

create trigger ejercicio_de_entrenamiento_validar before insert or update of ejercicio_id, entrenamiento_id
  on public.ejercicio_de_entrenamiento
  for each row execute function privado.validar_ejercicio_de_entrenamiento();

-- Campos de la serie según el tipo de ejercicio (D2) y tope de 50 series por ejercicio.
create function privado.validar_serie_registrada() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_campos text[];
begin
  select privado.campos_de_tipo(ej.tipo) into v_campos
    from public.ejercicio_de_entrenamiento d
    join public.ejercicio ej on ej.id = d.ejercicio_id
   where d.id = new.ejercicio_entrenamiento_id;

  perform privado.exigir(
        (new.peso_kg is null or 'peso_kg' = any (v_campos))
    and (new.reps is null or 'reps' = any (v_campos))
    and (new.duracion_s is null or 'duracion_s' = any (v_campos))
    and (new.distancia_m is null or 'distancia_m' = any (v_campos)),
    'CAMPO_NO_PERMITIDO');

  if tg_op = 'INSERT' or new.ejercicio_entrenamiento_id <> old.ejercicio_entrenamiento_id then
    perform privado.exigir(
      (select count(*) from public.serie_registrada s
        where s.ejercicio_entrenamiento_id = new.ejercicio_entrenamiento_id and s.id <> new.id) < 50,
      'DATOS_INVALIDOS');
  end if;
  return new;
end;
$$;
revoke all on function privado.validar_serie_registrada() from public, anon, authenticated;

create trigger serie_registrada_validar before insert or update on public.serie_registrada
  for each row execute function privado.validar_serie_registrada();

alter table public.entrenamiento enable row level security;
alter table public.entrenamiento force row level security;
alter table public.ejercicio_de_entrenamiento enable row level security;
alter table public.ejercicio_de_entrenamiento force row level security;
alter table public.serie_registrada enable row level security;
alter table public.serie_registrada force row level security;
alter table public.record_personal enable row level security;
alter table public.record_personal force row level security;
alter table public.comentario enable row level security;
alter table public.comentario force row level security;

-- Nadie escribe directo en las tablas de entrenamiento: todo pasa por sync_entrenamiento (D5).
revoke all on public.entrenamiento, public.ejercicio_de_entrenamiento, public.serie_registrada,
  public.record_personal, public.comentario from anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5. Quién ve y escribe cada cosa (D5, IN-02)
--    Socio: lo suyo no borrado, mientras sea socio activo de la cadena.
--    Entrenador: un entrenamiento visible para él, no borrado, si el socio le comparte sus
--    datos y comparten sede (privado.es_entrenador_de). Comenta esos entrenamientos.
--    Admins, jefe y superadmin: nada (las métricas agregadas llegan por RPC en otro change).
-- -----------------------------------------------------------------------------
create function privado.puede_ver_entrenamiento_fila(
  p_usuario uuid, p_gimnasio uuid, p_visible boolean, p_borrado timestamptz
) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_borrado is null and (
    (p_usuario = (select auth.uid()) and privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[]))
    or (p_visible and privado.es_entrenador_de(p_usuario, p_gimnasio)));
$$;

create function privado.puede_ver_entrenamiento(p_entrenamiento uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select privado.puede_ver_entrenamiento_fila(e.usuario_id, e.gimnasio_id, e.visible_entrenador, e.borrado_en)
                     from public.entrenamiento e where e.id = p_entrenamiento), false);
$$;

create function privado.puede_ver_ejercicio_entrenado(p_ejercicio_entrenamiento uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select privado.puede_ver_entrenamiento(d.entrenamiento_id)
                     from public.ejercicio_de_entrenamiento d where d.id = p_ejercicio_entrenamiento), false);
$$;

-- El entrenador comenta lo que ve como entrenador (no sus propios entrenamientos de socio).
create function privado.puede_comentar(p_entrenamiento uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select e.borrado_en is null and e.visible_entrenador and privado.es_entrenador_de(e.usuario_id, e.gimnasio_id)
                     from public.entrenamiento e where e.id = p_entrenamiento), false);
$$;

-- Ejercicio personal que aparece en un entrenamiento que el entrenador puede ver (spec biblioteca-de-ejercicios).
create function privado.entrenador_ve_ejercicio(p_ejercicio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.ejercicio_de_entrenamiento d
      join public.entrenamiento e on e.id = d.entrenamiento_id
     where d.ejercicio_id = p_ejercicio
       and e.visible_entrenador
       and e.borrado_en is null
       and privado.es_entrenador_de(e.usuario_id, e.gimnasio_id));
$$;

-- Comentar con la cadena suspendida (o dada de baja) se rechaza con CADENA_SUSPENDIDA (D9).
create function privado.validar_comentario() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir_cadena_activa(
    (select e.gimnasio_id from public.entrenamiento e where e.id = coalesce(new.entrenamiento_id, old.entrenamiento_id)));
  return coalesce(new, old);
end;
$$;
revoke all on function privado.validar_comentario() from public, anon, authenticated;

create trigger comentario_validar before insert or update or delete on public.comentario
  for each row execute function privado.validar_comentario();

revoke all on function
  privado.puede_ver_entrenamiento_fila(uuid, uuid, boolean, timestamptz),
  privado.puede_ver_entrenamiento(uuid), privado.puede_ver_ejercicio_entrenado(uuid),
  privado.puede_comentar(uuid), privado.entrenador_ve_ejercicio(uuid)
  from public, anon;
grant execute on function
  privado.puede_ver_entrenamiento_fila(uuid, uuid, boolean, timestamptz),
  privado.puede_ver_entrenamiento(uuid), privado.puede_ver_ejercicio_entrenado(uuid),
  privado.puede_comentar(uuid), privado.entrenador_ve_ejercicio(uuid)
  to authenticated;

create policy entrenamiento_select on public.entrenamiento for select to authenticated
  using (privado.puede_ver_entrenamiento_fila(usuario_id, gimnasio_id, visible_entrenador, borrado_en));
create policy ejercicio_de_entrenamiento_select on public.ejercicio_de_entrenamiento for select to authenticated
  using (privado.puede_ver_entrenamiento(entrenamiento_id));
create policy serie_registrada_select on public.serie_registrada for select to authenticated
  using (privado.puede_ver_ejercicio_entrenado(ejercicio_entrenamiento_id));
create policy record_personal_select on public.record_personal for select to authenticated
  using (usuario_id = (select auth.uid()) and privado.es_miembro(gimnasio_id, array['socio']::public.rol_membresia[]));

create policy comentario_select on public.comentario for select to authenticated
  using (privado.puede_ver_entrenamiento(entrenamiento_id));
create policy comentario_insert on public.comentario for insert to authenticated
  with check (autor_id = (select auth.uid()) and privado.puede_comentar(entrenamiento_id));
create policy comentario_update on public.comentario for update to authenticated
  using (autor_id = (select auth.uid()) and privado.puede_comentar(entrenamiento_id))
  with check (autor_id = (select auth.uid()) and privado.puede_comentar(entrenamiento_id));
create policy comentario_delete on public.comentario for delete to authenticated
  using (autor_id = (select auth.uid()) and privado.puede_comentar(entrenamiento_id));

-- Se suma a la política de C-09: las políticas de select se combinan con "o".
create policy ejercicio_select_entrenamiento_compartido on public.ejercicio for select to authenticated
  using (ambito = 'personal' and privado.entrenador_ve_ejercicio(id));

grant select on public.entrenamiento, public.ejercicio_de_entrenamiento, public.serie_registrada,
  public.record_personal, public.comentario to authenticated;
grant insert (id, entrenamiento_id, texto) on public.comentario to authenticated;
grant update (texto) on public.comentario to authenticated;
grant delete on public.comentario to authenticated;

-- -----------------------------------------------------------------------------
-- 6. Recálculo del servidor (D6, D7, RN-PR-02)
-- -----------------------------------------------------------------------------
-- Volumen y series que cuentan de un entrenamiento (series no borradas).
create function privado.recalcular_entrenamiento(p_entrenamiento uuid) returns void
language sql volatile security definer set search_path = '' as $$
  update public.entrenamiento e
     set volumen_kg = c.volumen, series_total = c.series
    from (select coalesce(sum(privado.volumen_serie(ej.tipo, s.tipo_serie, s.completada, s.peso_kg, s.reps, x.peso_corporal_kg)), 0) as volumen,
                 count(*) filter (where s.completada and s.tipo_serie <> 'calentamiento')::integer as series
            from public.entrenamiento x
            join public.ejercicio_de_entrenamiento d on d.entrenamiento_id = x.id
            join public.ejercicio ej on ej.id = d.ejercicio_id
            join public.serie_registrada s on s.ejercicio_entrenamiento_id = d.id and s.borrada_en is null
           where x.id = p_entrenamiento) c
   where e.id = p_entrenamiento;
$$;

-- Récords de esos ejercicios, sobre todo el historial del socio en la cadena. Ante empate
-- queda el más antiguo. Así un entrenamiento borrado o corregido no deja récords fantasma.
create function privado.recalcular_records(p_usuario uuid, p_gimnasio uuid, p_ejercicios uuid[]) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.record_personal r
   where r.usuario_id = p_usuario and r.gimnasio_id = p_gimnasio and r.ejercicio_id = any (p_ejercicios);

  insert into public.record_personal (usuario_id, gimnasio_id, ejercicio_id, tipo_record, valor, serie_id, entrenamiento_id, logrado_en)
  select distinct on (d.ejercicio_id, v.clave)
         p_usuario, p_gimnasio, d.ejercicio_id, v.clave::public.tipo_record, v.valor::numeric, s.id, e.id,
         coalesce(s.completada_en, e.inicio)
    from public.entrenamiento e
    join public.ejercicio_de_entrenamiento d on d.entrenamiento_id = e.id
    join public.ejercicio ej on ej.id = d.ejercicio_id
    join public.serie_registrada s on s.ejercicio_entrenamiento_id = d.id and s.borrada_en is null
   cross join lateral jsonb_each_text(privado.records_de_serie(
           ej.tipo, s.tipo_serie, s.completada, s.peso_kg, s.reps, s.duracion_s, s.distancia_m, e.peso_corporal_kg)) as v(clave, valor)
   where e.usuario_id = p_usuario
     and e.gimnasio_id = p_gimnasio
     and e.borrado_en is null
     and d.ejercicio_id = any (p_ejercicios)
   order by d.ejercicio_id, v.clave, v.valor::numeric desc, coalesce(s.completada_en, e.inicio), s.id;
end;
$$;

-- Estado guardado de un entrenamiento, con la forma del pedido (D3) más lo calculado.
-- recordsNuevos: los récords cuyo dueño es una serie de este entrenamiento.
create function privado.estado_entrenamiento(p_entrenamiento uuid) returns jsonb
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
        from public.record_personal r where r.entrenamiento_id = e.id), '[]'::jsonb))
  from public.entrenamiento e where e.id = p_entrenamiento;
$$;

revoke all on function privado.recalcular_entrenamiento(uuid), privado.recalcular_records(uuid, uuid, uuid[]),
  privado.estado_entrenamiento(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 7. Sincronización (D3, D4, D8, D9). security definer: las tablas no se escriben directo;
--    esta función exige sesión, ser socio activo de la cadena y ser el dueño del entrenamiento.
--    Con la versión guardada v y la del pedido p:
--      no existe → se crea;  p > v → gana el pedido (series fusionadas por id);
--      p = v → reintento, no cambia nada;  p < v → solo se suman series nuevas no borradas.
--    Un entrenamiento borrado no vuelve.
-- -----------------------------------------------------------------------------
create function public.sync_entrenamiento(p_entrenamiento jsonb) returns jsonb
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
  end if;

  return privado.estado_entrenamiento(v_id) || jsonb_build_object('aplicado', v_aplicado);
end;
$$;

revoke all on function public.sync_entrenamiento(jsonb) from public, anon;
grant execute on function public.sync_entrenamiento(jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- 8. Ejercicios recientes (D11). security invoker: la RLS decide qué entrenamientos y
--    ejercicios ve el socio.
-- -----------------------------------------------------------------------------
create function public.ejercicios_recientes(p_gimnasio uuid, p_limite integer default 10)
returns table (ejercicio_id uuid, ultimo_uso timestamptz)
language sql stable security invoker set search_path = '' as $$
  select d.ejercicio_id, max(e.inicio)
    from public.entrenamiento e
    join public.ejercicio_de_entrenamiento d on d.entrenamiento_id = e.id
    join public.ejercicio ej on ej.id = d.ejercicio_id
   where e.usuario_id = (select auth.uid())
     and e.gimnasio_id = p_gimnasio
     and e.borrado_en is null
     and ej.borrado_en is null
   group by d.ejercicio_id
   order by max(e.inicio) desc, d.ejercicio_id
   limit least(greatest(coalesce(p_limite, 10), 1), 50);
$$;

revoke all on function public.ejercicios_recientes(uuid, integer) from public, anon;
grant execute on function public.ejercicios_recientes(uuid, integer) to authenticated;

-- -----------------------------------------------------------------------------
-- 9. Fotos del entrenamiento (D10). Bucket privado, ruta <persona>/<entrenamiento>/<archivo>.
--    Solo su dueño sube, ve y borra. El entrenador no las ve en Fase 1.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-entreno', 'fotos-entreno', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create function privado.es_foto_de_entreno_propia(p_nombre text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    array_length(c.carpetas, 1) = 2
      and c.carpetas[1] = (select auth.uid())::text
      and c.carpetas[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$',
    false)
  from (select storage.foldername(p_nombre) as carpetas) c;
$$;
revoke all on function privado.es_foto_de_entreno_propia(text) from public, anon;
grant execute on function privado.es_foto_de_entreno_propia(text) to authenticated;

create policy "fotos_entreno_subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos-entreno' and privado.es_foto_de_entreno_propia(name));
create policy "fotos_entreno_ver" on storage.objects for select to authenticated
  using (bucket_id = 'fotos-entreno' and privado.es_foto_de_entreno_propia(name));
create policy "fotos_entreno_borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos-entreno' and privado.es_foto_de_entreno_propia(name));
