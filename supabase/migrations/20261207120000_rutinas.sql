-- =============================================================================
-- C-12 db-rutinas-plantillas-asignacion
-- Carpetas, rutinas con cuatro tipos de dueño, ejercicios de la rutina con objetivos y
-- superseries, asignación del entrenador y copia a "Mis rutinas".
-- Diseño: openspec/changes/c-12-db-rutinas-plantillas-asignacion/design.md (D1 a D12).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tipo de dueño (D2). Mismos ids que packages/shared/src/dominio/enums.ts.
-- -----------------------------------------------------------------------------
create type public.propietario_rutina as enum ('socio', 'entrenador', 'gimnasio', 'plataforma');

-- -----------------------------------------------------------------------------
-- 2. Carpetas del socio (D6), dentro de una cadena (D1).
-- -----------------------------------------------------------------------------
create table public.carpeta_rutina (
  id uuid primary key default gen_random_uuid(),
  gimnasio_id uuid not null references public.gimnasio (id),
  usuario_id uuid not null references public.perfil (id),
  nombre text not null check (nombre = btrim(nombre) and length(nombre) between 1 and 60),
  orden integer not null default 0,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  -- Destino de la FK compuesta de rutina: la carpeta es del mismo socio y de la misma cadena.
  unique (id, gimnasio_id, usuario_id)
);
create index carpeta_rutina_usuario_idx on public.carpeta_rutina (usuario_id, gimnasio_id);

create trigger carpeta_rutina_actualizado_en before update on public.carpeta_rutina
  for each row execute function privado.tocar_actualizado_en();

-- -----------------------------------------------------------------------------
-- 3. Rutinas (D2, D5, D9)
-- -----------------------------------------------------------------------------
create table public.rutina (
  id uuid primary key default gen_random_uuid(),
  propietario public.propietario_rutina not null,
  gimnasio_id uuid references public.gimnasio (id),
  usuario_id uuid references public.perfil (id),
  carpeta_id uuid,
  clave text,
  nombre text not null,
  notas text check (notas is null or length(notas) <= 2000),
  es_plantilla boolean not null default false,
  origen_rutina_id uuid references public.rutina (id),
  orden integer not null default 0,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  borrado_en timestamptz,
  constraint rutina_propietario_coherente check (
    (propietario = 'plataforma' and gimnasio_id is null and usuario_id is null and es_plantilla)
    or (propietario = 'gimnasio' and gimnasio_id is not null and usuario_id is null and es_plantilla)
    or (propietario = 'entrenador' and gimnasio_id is not null and usuario_id is not null)
    or (propietario = 'socio' and gimnasio_id is not null and usuario_id is not null and not es_plantilla)
  ),
  constraint rutina_nombre_valido check (nombre = btrim(nombre) and length(nombre) between 1 and 80),
  constraint rutina_carpeta_solo_socio check (carpeta_id is null or propietario = 'socio'),
  constraint rutina_clave_valida check (
    clave is null or (propietario = 'plataforma' and clave ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
  ),
  -- Borrar la carpeta deja la rutina sin carpeta (solo se anula carpeta_id).
  foreign key (carpeta_id, gimnasio_id, usuario_id)
    references public.carpeta_rutina (id, gimnasio_id, usuario_id)
    on delete set null (carpeta_id)
);

create trigger rutina_actualizado_en before update on public.rutina
  for each row execute function privado.tocar_actualizado_en();

create unique index rutina_clave_uk on public.rutina (clave) where clave is not null;
create index rutina_gimnasio_idx on public.rutina (gimnasio_id, propietario) where gimnasio_id is not null;
create index rutina_usuario_idx on public.rutina (usuario_id, gimnasio_id) where usuario_id is not null;
create index rutina_carpeta_idx on public.rutina (carpeta_id, gimnasio_id, usuario_id) where carpeta_id is not null;
create index rutina_origen_idx on public.rutina (origen_rutina_id) where origen_rutina_id is not null;

-- -----------------------------------------------------------------------------
-- 4. Ejercicios de la rutina (D4, D5)
-- -----------------------------------------------------------------------------
create table public.ejercicio_de_rutina (
  id uuid primary key default gen_random_uuid(),
  rutina_id uuid not null references public.rutina (id) on delete cascade,
  ejercicio_id uuid not null references public.ejercicio (id),
  orden integer not null default 0 check (orden >= 0),
  grupo_superserie smallint check (grupo_superserie between 1 and 50),
  series_objetivo smallint check (series_objetivo between 1 and 20),
  peso_objetivo_kg numeric(6, 2) check (peso_objetivo_kg between 0 and 1000),
  reps_objetivo smallint check (reps_objetivo between 1 and 999),
  reps_min smallint check (reps_min between 1 and 999),
  reps_max smallint check (reps_max between 1 and 999),
  duracion_objetivo_s integer check (duracion_objetivo_s between 1 and 86400),
  distancia_objetivo_m numeric(9, 2) check (distancia_objetivo_m between 1 and 1000000),
  descanso_s smallint check (descanso_s between 0 and 3600),
  notas text check (notas is null or length(notas) <= 500),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint ejercicio_de_rutina_reps_una_forma check (
    reps_objetivo is null or (reps_min is null and reps_max is null)
  ),
  constraint ejercicio_de_rutina_rango_completo check ((reps_min is null) = (reps_max is null)),
  constraint ejercicio_de_rutina_rango_ordenado check (reps_min is null or reps_min <= reps_max)
);
create index ejercicio_de_rutina_rutina_idx on public.ejercicio_de_rutina (rutina_id, orden);
create index ejercicio_de_rutina_ejercicio_idx on public.ejercicio_de_rutina (ejercicio_id);

create trigger ejercicio_de_rutina_actualizado_en before update on public.ejercicio_de_rutina
  for each row execute function privado.tocar_actualizado_en();

-- Qué ejercicio puede usar cada rutina (D4) y tope de 50 por rutina (D5).
-- security definer: tiene que ver el ejercicio y la rutina aunque la RLS no se los muestre.
create function privado.validar_ejercicio_de_rutina() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_rutina public.rutina;
  v_ejercicio public.ejercicio;
begin
  -- Bloquea la rutina para que dos altas simultáneas no pasen el tope.
  select * into v_rutina from public.rutina r where r.id = new.rutina_id for update;
  select * into v_ejercicio from public.ejercicio e where e.id = new.ejercicio_id;

  perform privado.exigir(
    v_ejercicio.borrado_en is null and case v_rutina.propietario
      when 'plataforma' then v_ejercicio.ambito = 'global'
      when 'socio' then v_ejercicio.ambito = 'global'
        or (v_ejercicio.gimnasio_id = v_rutina.gimnasio_id
            and (v_ejercicio.ambito = 'gimnasio' or v_ejercicio.usuario_id = v_rutina.usuario_id))
      else v_ejercicio.ambito = 'global'
        or (v_ejercicio.ambito = 'gimnasio' and v_ejercicio.gimnasio_id = v_rutina.gimnasio_id)
    end,
    'EJERCICIO_NO_PERMITIDO');

  if tg_op = 'INSERT' then
    perform privado.exigir(
      (select count(*) from public.ejercicio_de_rutina d where d.rutina_id = new.rutina_id) < 50,
      'DEMASIADOS_EJERCICIOS');
  end if;
  return new;
end;
$$;
revoke all on function privado.validar_ejercicio_de_rutina() from public, anon, authenticated;

create trigger ejercicio_de_rutina_validar before insert or update of ejercicio_id
  on public.ejercicio_de_rutina
  for each row execute function privado.validar_ejercicio_de_rutina();

alter table public.carpeta_rutina enable row level security;
alter table public.carpeta_rutina force row level security;
alter table public.rutina enable row level security;
alter table public.rutina force row level security;
alter table public.ejercicio_de_rutina enable row level security;
alter table public.ejercicio_de_rutina force row level security;

-- -----------------------------------------------------------------------------
-- 5. Asignaciones del entrenador (D7). Los permisos de lectura de rutinas la consultan.
-- -----------------------------------------------------------------------------
create table public.asignacion_rutina (
  id uuid primary key default gen_random_uuid(),
  gimnasio_id uuid not null references public.gimnasio (id),
  rutina_id uuid not null references public.rutina (id),
  entrenador_id uuid not null references public.perfil (id),
  socio_id uuid not null references public.perfil (id),
  asignada_en timestamptz not null default now(),
  activa boolean not null default true,
  desactivada_en timestamptz,
  constraint asignacion_rutina_desactivada_coherente check (activa = (desactivada_en is null))
);
-- Una sola asignación activa por rutina y socio.
create unique index asignacion_rutina_activa_uk on public.asignacion_rutina (rutina_id, socio_id) where activa;
create index asignacion_rutina_socio_idx on public.asignacion_rutina (socio_id, activa);
create index asignacion_rutina_entrenador_idx on public.asignacion_rutina (entrenador_id);
create index asignacion_rutina_gimnasio_idx on public.asignacion_rutina (gimnasio_id);

alter table public.asignacion_rutina enable row level security;
alter table public.asignacion_rutina force row level security;

-- -----------------------------------------------------------------------------
-- 6. Permisos de rutinas, carpetas y ejercicios de rutina (D3, D6)
--    plataforma: la leen todos; la escribe el superadmin.
--    gimnasio: la leen los miembros activos y el superadmin; la escriben jefe y admins de sede.
--    entrenador plantilla: la leen los miembros activos y el superadmin.
--    entrenador para asignar: su entrenador, los socios con una asignación activa y los admins.
--    socio: solo su dueño, mientras sea socio activo de esa cadena.
--    Escrituras de la cadena solo con la cadena activa (cadena suspendida = solo lectura).
-- -----------------------------------------------------------------------------
create function privado.puede_ver_rutina_fila(
  p_id uuid, p_propietario public.propietario_rutina, p_gimnasio uuid, p_usuario uuid, p_plantilla boolean
) returns boolean
language sql stable security definer set search_path = '' as $$
  select case p_propietario
    when 'plataforma' then true
    when 'gimnasio' then privado.es_superadmin() or privado.es_miembro(p_gimnasio)
    when 'entrenador' then
      case when p_plantilla then privado.es_superadmin() or privado.es_miembro(p_gimnasio)
      else (p_usuario = (select auth.uid())
              and privado.es_miembro(p_gimnasio, array['entrenador']::public.rol_membresia[]))
        or privado.es_miembro(p_gimnasio, array['jefe_admin', 'admin_sede']::public.rol_membresia[])
        or (privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[])
            and exists (select 1 from public.asignacion_rutina a
                         where a.rutina_id = p_id and a.socio_id = (select auth.uid()) and a.activa))
      end
    when 'socio' then p_usuario = (select auth.uid())
      and privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[])
  end;
$$;

create function privado.puede_escribir_rutina_fila(
  p_propietario public.propietario_rutina, p_gimnasio uuid, p_usuario uuid
) returns boolean
language sql stable security definer set search_path = '' as $$
  select case p_propietario
    when 'plataforma' then privado.es_superadmin()
    when 'gimnasio' then privado.gimnasio_activo(p_gimnasio)
      and privado.es_miembro(p_gimnasio, array['jefe_admin', 'admin_sede']::public.rol_membresia[])
    when 'entrenador' then p_usuario = (select auth.uid())
      and privado.gimnasio_activo(p_gimnasio)
      and privado.es_miembro(p_gimnasio, array['entrenador']::public.rol_membresia[])
    when 'socio' then p_usuario = (select auth.uid())
      and privado.gimnasio_activo(p_gimnasio)
      and privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[])
  end;
$$;

-- Por id, para los ejercicios de la rutina (heredan los permisos de su rutina).
create function privado.puede_ver_rutina(p_rutina uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select privado.puede_ver_rutina_fila(r.id, r.propietario, r.gimnasio_id, r.usuario_id, r.es_plantilla)
                     from public.rutina r where r.id = p_rutina), false);
$$;

create function privado.puede_escribir_rutina(p_rutina uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select privado.puede_escribir_rutina_fila(r.propietario, r.gimnasio_id, r.usuario_id)
                     from public.rutina r where r.id = p_rutina), false);
$$;

-- Carpetas: solo su dueño, socio activo de la cadena; escribir con la cadena activa.
create function privado.puede_usar_carpeta(p_gimnasio uuid, p_usuario uuid, p_escribir boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_usuario = (select auth.uid())
     and privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[])
     and (not p_escribir or privado.gimnasio_activo(p_gimnasio));
$$;

revoke all on function
  privado.puede_ver_rutina_fila(uuid, public.propietario_rutina, uuid, uuid, boolean),
  privado.puede_escribir_rutina_fila(public.propietario_rutina, uuid, uuid),
  privado.puede_ver_rutina(uuid), privado.puede_escribir_rutina(uuid),
  privado.puede_usar_carpeta(uuid, uuid, boolean)
  from public, anon;
grant execute on function
  privado.puede_ver_rutina_fila(uuid, public.propietario_rutina, uuid, uuid, boolean),
  privado.puede_escribir_rutina_fila(public.propietario_rutina, uuid, uuid),
  privado.puede_ver_rutina(uuid), privado.puede_escribir_rutina(uuid),
  privado.puede_usar_carpeta(uuid, uuid, boolean)
  to authenticated;

create policy rutina_select on public.rutina for select to authenticated
  using (privado.puede_ver_rutina_fila(id, propietario, gimnasio_id, usuario_id, es_plantilla));
create policy rutina_insert on public.rutina for insert to authenticated
  with check (privado.puede_escribir_rutina_fila(propietario, gimnasio_id, usuario_id));
create policy rutina_update on public.rutina for update to authenticated
  using (privado.puede_escribir_rutina_fila(propietario, gimnasio_id, usuario_id))
  with check (privado.puede_escribir_rutina_fila(propietario, gimnasio_id, usuario_id));

create policy carpeta_rutina_select on public.carpeta_rutina for select to authenticated
  using (privado.puede_usar_carpeta(gimnasio_id, usuario_id, false));
create policy carpeta_rutina_insert on public.carpeta_rutina for insert to authenticated
  with check (privado.puede_usar_carpeta(gimnasio_id, usuario_id, true));
create policy carpeta_rutina_update on public.carpeta_rutina for update to authenticated
  using (privado.puede_usar_carpeta(gimnasio_id, usuario_id, true))
  with check (privado.puede_usar_carpeta(gimnasio_id, usuario_id, true));
create policy carpeta_rutina_delete on public.carpeta_rutina for delete to authenticated
  using (privado.puede_usar_carpeta(gimnasio_id, usuario_id, true));

create policy ejercicio_de_rutina_select on public.ejercicio_de_rutina for select to authenticated
  using (privado.puede_ver_rutina(rutina_id));
create policy ejercicio_de_rutina_insert on public.ejercicio_de_rutina for insert to authenticated
  with check (privado.puede_escribir_rutina(rutina_id));
create policy ejercicio_de_rutina_update on public.ejercicio_de_rutina for update to authenticated
  using (privado.puede_escribir_rutina(rutina_id))
  with check (privado.puede_escribir_rutina(rutina_id));
create policy ejercicio_de_rutina_delete on public.ejercicio_de_rutina for delete to authenticated
  using (privado.puede_escribir_rutina(rutina_id));

-- Rutinas: sin delete (borrado lógico). Dueño, cadena, persona, plantilla y origen no se
-- editan; el origen solo lo pone la RPC de copia.
revoke all on public.rutina, public.carpeta_rutina, public.ejercicio_de_rutina from anon, authenticated;
grant select on public.rutina, public.carpeta_rutina, public.ejercicio_de_rutina to authenticated;
grant insert (propietario, gimnasio_id, usuario_id, carpeta_id, clave, nombre, notas, es_plantilla, orden)
  on public.rutina to authenticated;
grant update (carpeta_id, clave, nombre, notas, orden, borrado_en) on public.rutina to authenticated;
grant insert (gimnasio_id, usuario_id, nombre, orden) on public.carpeta_rutina to authenticated;
grant update (nombre, orden) on public.carpeta_rutina to authenticated;
grant delete on public.carpeta_rutina to authenticated;
grant insert (rutina_id, ejercicio_id, orden, grupo_superserie, series_objetivo, peso_objetivo_kg,
              reps_objetivo, reps_min, reps_max, duracion_objetivo_s, distancia_objetivo_m, descanso_s, notas)
  on public.ejercicio_de_rutina to authenticated;
grant update (ejercicio_id, orden, grupo_superserie, series_objetivo, peso_objetivo_kg,
              reps_objetivo, reps_min, reps_max, duracion_objetivo_s, distancia_objetivo_m, descanso_s, notas)
  on public.ejercicio_de_rutina to authenticated;
grant delete on public.ejercicio_de_rutina to authenticated;

-- -----------------------------------------------------------------------------
-- 7. Permisos y coherencia de las asignaciones (D7)
--    Crea: el entrenador dueño, si el socio le comparte sus datos y comparten sede
--    (privado.es_entrenador_de), con la cadena activa. Desactiva: el mismo entrenador.
--    Ven: el socio sus asignaciones activas, el entrenador las suyas, jefe y admins las de la cadena.
--    No se borran ni se reactivan (para reasignar se crea una nueva).
-- -----------------------------------------------------------------------------
create function privado.validar_asignacion_rutina() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform privado.exigir(exists (
      select 1 from public.rutina r
       where r.id = new.rutina_id
         and r.propietario = 'entrenador'
         and not r.es_plantilla
         and r.gimnasio_id = new.gimnasio_id
         and r.usuario_id = new.entrenador_id
         and r.borrado_en is null), 'RUTINA_NO_ASIGNABLE');
  elsif old.activa and not new.activa then
    new.desactivada_en := now();
  end if;
  return new;
end;
$$;
revoke all on function privado.validar_asignacion_rutina() from public, anon, authenticated;

create trigger asignacion_rutina_validar before insert or update of activa on public.asignacion_rutina
  for each row execute function privado.validar_asignacion_rutina();

create policy asignacion_rutina_select on public.asignacion_rutina for select to authenticated
  using (
    (entrenador_id = (select auth.uid()))
    or (socio_id = (select auth.uid()) and activa)
    or privado.es_miembro(gimnasio_id, array['jefe_admin', 'admin_sede']::public.rol_membresia[])
  );
create policy asignacion_rutina_insert on public.asignacion_rutina for insert to authenticated
  with check (
    entrenador_id = (select auth.uid())
    and privado.gimnasio_activo(gimnasio_id)
    and privado.es_miembro(gimnasio_id, array['entrenador']::public.rol_membresia[])
    and privado.es_entrenador_de(socio_id, gimnasio_id)
  );
create policy asignacion_rutina_update on public.asignacion_rutina for update to authenticated
  using (
    entrenador_id = (select auth.uid())
    and privado.gimnasio_activo(gimnasio_id)
    and privado.es_miembro(gimnasio_id, array['entrenador']::public.rol_membresia[])
  )
  with check (
    entrenador_id = (select auth.uid())
    and privado.gimnasio_activo(gimnasio_id)
    and privado.es_miembro(gimnasio_id, array['entrenador']::public.rol_membresia[])
  );

revoke all on public.asignacion_rutina from anon, authenticated;
grant select on public.asignacion_rutina to authenticated;
grant insert (gimnasio_id, rutina_id, entrenador_id, socio_id) on public.asignacion_rutina to authenticated;
grant update (activa) on public.asignacion_rutina to authenticated;

-- -----------------------------------------------------------------------------
-- 8. Copiar a "Mis rutinas" (D8, RN-RU-03, RN-RU-04): copia propia del socio en la cadena
--    indicada, con sus ejercicios no borrados. Lo que no puede copiar se informa como inexistente.
-- -----------------------------------------------------------------------------
create function public.copiar_rutina(p_rutina uuid, p_gimnasio uuid) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_original public.rutina;
  v_id uuid;
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[]), 'SIN_PERMISO');
  perform privado.exigir_cadena_activa(p_gimnasio);

  select * into v_original from public.rutina r
   where r.id = p_rutina
     and r.borrado_en is null
     and (r.propietario = 'plataforma'
          or (r.gimnasio_id = p_gimnasio and (
                r.propietario = 'gimnasio'
                or (r.propietario = 'entrenador' and r.es_plantilla)
                or (r.propietario = 'entrenador' and exists (
                      select 1 from public.asignacion_rutina a
                       where a.rutina_id = r.id and a.socio_id = v_uid and a.activa))
                or (r.propietario = 'socio' and r.usuario_id = v_uid))));
  perform privado.exigir(found, 'RUTINA_INEXISTENTE');

  insert into public.rutina (propietario, gimnasio_id, usuario_id, nombre, notas, es_plantilla, origen_rutina_id)
  values ('socio', p_gimnasio, v_uid, v_original.nombre, v_original.notas, false, v_original.id)
  returning id into v_id;

  insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, orden, grupo_superserie, series_objetivo,
    peso_objetivo_kg, reps_objetivo, reps_min, reps_max, duracion_objetivo_s, distancia_objetivo_m, descanso_s, notas)
  select v_id, d.ejercicio_id, d.orden, d.grupo_superserie, d.series_objetivo, d.peso_objetivo_kg,
         d.reps_objetivo, d.reps_min, d.reps_max, d.duracion_objetivo_s, d.distancia_objetivo_m, d.descanso_s, d.notas
    from public.ejercicio_de_rutina d
    join public.ejercicio e on e.id = d.ejercicio_id
   where d.rutina_id = v_original.id and e.borrado_en is null
   order by d.orden, d.id;

  return v_id;
end;
$$;

revoke all on function public.copiar_rutina(uuid, uuid) from public, anon;
grant execute on function public.copiar_rutina(uuid, uuid) to authenticated;
