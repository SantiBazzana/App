-- =============================================================================
-- C-09 db-ejercicios-maquinas-rls
-- Ejercicios en tres ámbitos (global, del gimnasio, personal), búsqueda sin acentos,
-- duplicado, y máquinas por sede con QR (módulo opcional, RN-EJ-09).
-- Diseño: openspec/changes/c-09-db-ejercicios-maquinas-rls/design.md (D1 a D10).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Extensiones y tipos
-- -----------------------------------------------------------------------------
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- Mismos ids que packages/shared/src/dominio/enums.ts (D4). Un test de Vitest los compara.
create type public.equipamiento as enum (
  'ninguno', 'banda_resistencia', 'banda_suspension', 'barra', 'disco', 'mancuerna',
  'maquina', 'maquina_smith', 'polea', 'pesa_rusa', 'cardio', 'otro'
);
create type public.musculo as enum (
  'abdominales', 'abductores', 'aductores', 'antebrazos', 'biceps', 'cardio', 'cuadriceps',
  'cuello', 'dorsales', 'espalda_superior', 'espalda_baja', 'gemelos', 'gluteos', 'hombros',
  'isquiotibiales', 'pecho', 'trapecios', 'triceps', 'cuerpo_completo'
);
create type public.tipo_ejercicio as enum (
  'peso_reps', 'reps_peso_corporal', 'peso_corporal_lastre', 'peso_corporal_asistido',
  'duracion', 'duracion_peso', 'distancia_duracion', 'peso_distancia'
);
create type public.ambito_ejercicio as enum ('global', 'gimnasio', 'personal');

-- -----------------------------------------------------------------------------
-- 2. Funciones puras (D5)
-- -----------------------------------------------------------------------------
-- Texto para comparar y buscar: sin acentos, en minúsculas, sin espacios repetidos.
-- unaccent no es immutable; se fija el diccionario para que el resultado no dependa
-- del search_path y se pueda indexar.
create function privado.normalizar(p_texto text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select regexp_replace(
           lower(extensions.unaccent('extensions.unaccent'::regdictionary, btrim(p_texto))),
           '\s+', ' ', 'g');
$$;

create function privado.musculos_sin_repetir(p_musculos public.musculo[]) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select cardinality(p_musculos) = (select count(distinct m) from unnest(p_musculos) as m);
$$;

-- -----------------------------------------------------------------------------
-- 3. Ejercicio (D1, D2, D4, D10)
-- -----------------------------------------------------------------------------
create table public.ejercicio (
  id uuid primary key default gen_random_uuid(),
  ambito public.ambito_ejercicio not null,
  gimnasio_id uuid references public.gimnasio (id),
  usuario_id uuid references public.perfil (id),
  clave text,
  nombre text not null,
  equipamiento public.equipamiento not null,
  musculo_primario public.musculo not null,
  musculos_secundarios public.musculo[] not null default '{}',
  tipo public.tipo_ejercicio not null,
  instrucciones text check (instrucciones is null or length(instrucciones) <= 4000),
  errores_comunes text check (errores_comunes is null or length(errores_comunes) <= 4000),
  media_path text,
  duplicado_de uuid references public.ejercicio (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  borrado_en timestamptz,
  constraint ejercicio_ambito_coherente check (
    (ambito = 'global'   and gimnasio_id is null     and usuario_id is null)
    or (ambito = 'gimnasio' and gimnasio_id is not null and usuario_id is null)
    or (ambito = 'personal' and gimnasio_id is not null and usuario_id is not null)
  ),
  constraint ejercicio_nombre_valido check (
    nombre = btrim(nombre) and length(nombre) between 1 and 80
  ),
  constraint ejercicio_secundarios_validos check (
    not (musculo_primario = any (musculos_secundarios))
    and privado.musculos_sin_repetir(musculos_secundarios)
  ),
  constraint ejercicio_clave_valida check (
    clave is null or (ambito = 'global' and clave ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
  )
);

create trigger ejercicio_actualizado_en before update on public.ejercicio
  for each row execute function privado.tocar_actualizado_en();

-- Clave estable de la biblioteca global (upsert de C-10).
create unique index ejercicio_clave_global_uk on public.ejercicio (clave) where clave is not null;
-- Un nombre por ámbito y dueño entre los no borrados, sin distinguir acentos ni mayúsculas.
create unique index ejercicio_nombre_uk on public.ejercicio
  (ambito, gimnasio_id, usuario_id, privado.normalizar(nombre)) nulls not distinct
  where borrado_en is null;
-- Búsqueda (D5).
create index ejercicio_nombre_trgm_idx on public.ejercicio
  using gin (privado.normalizar(nombre) extensions.gin_trgm_ops);
create index ejercicio_equipamiento_musculo_idx on public.ejercicio (equipamiento, musculo_primario);
create index ejercicio_gimnasio_idx on public.ejercicio (gimnasio_id) where gimnasio_id is not null;
create index ejercicio_usuario_idx on public.ejercicio (usuario_id) where usuario_id is not null;
create index ejercicio_duplicado_de_idx on public.ejercicio (duplicado_de) where duplicado_de is not null;

alter table public.ejercicio enable row level security;
alter table public.ejercicio force row level security;

-- -----------------------------------------------------------------------------
-- 4. Permisos de ejercicios (D3)
--    global: lo leen todos; lo escribe el superadmin.
--    gimnasio: lo leen los miembros activos y el superadmin; lo escriben jefe y admins de sede.
--    personal: solo su dueño, mientras sea miembro activo de esa cadena.
--    Escrituras de la cadena solo con la cadena activa (cadena suspendida = solo lectura).
-- -----------------------------------------------------------------------------
create function privado.puede_ver_ejercicio(
  p_ambito public.ambito_ejercicio, p_gimnasio uuid, p_usuario uuid
) returns boolean
language sql stable security definer set search_path = '' as $$
  select case p_ambito
    when 'global' then true
    when 'gimnasio' then privado.es_superadmin() or privado.es_miembro(p_gimnasio)
    when 'personal' then p_usuario = (select auth.uid()) and privado.es_miembro(p_gimnasio)
  end;
$$;

create function privado.puede_escribir_ejercicio(
  p_ambito public.ambito_ejercicio, p_gimnasio uuid, p_usuario uuid
) returns boolean
language sql stable security definer set search_path = '' as $$
  select case p_ambito
    when 'global' then privado.es_superadmin()
    when 'gimnasio' then privado.gimnasio_activo(p_gimnasio)
      and privado.es_miembro(p_gimnasio, array['jefe_admin', 'admin_sede']::public.rol_membresia[])
    when 'personal' then p_usuario = (select auth.uid())
      and privado.gimnasio_activo(p_gimnasio)
      and privado.es_miembro(p_gimnasio)
  end;
$$;

revoke all on function privado.normalizar(text), privado.musculos_sin_repetir(public.musculo[]),
  privado.puede_ver_ejercicio(public.ambito_ejercicio, uuid, uuid),
  privado.puede_escribir_ejercicio(public.ambito_ejercicio, uuid, uuid) from public, anon;
grant execute on function privado.normalizar(text), privado.musculos_sin_repetir(public.musculo[]),
  privado.puede_ver_ejercicio(public.ambito_ejercicio, uuid, uuid),
  privado.puede_escribir_ejercicio(public.ambito_ejercicio, uuid, uuid) to authenticated;

create policy ejercicio_select on public.ejercicio for select to authenticated
  using (privado.puede_ver_ejercicio(ambito, gimnasio_id, usuario_id));
create policy ejercicio_insert on public.ejercicio for insert to authenticated
  with check (privado.puede_escribir_ejercicio(ambito, gimnasio_id, usuario_id));
create policy ejercicio_update on public.ejercicio for update to authenticated
  using (privado.puede_escribir_ejercicio(ambito, gimnasio_id, usuario_id))
  with check (privado.puede_escribir_ejercicio(ambito, gimnasio_id, usuario_id));

-- Sin delete (borrado lógico). Ámbito, cadena, dueño y duplicado_de no se editan;
-- duplicado_de solo lo pone la RPC de duplicado.
revoke all on public.ejercicio from anon, authenticated;
grant select on public.ejercicio to authenticated;
grant insert (ambito, gimnasio_id, usuario_id, clave, nombre, equipamiento, musculo_primario,
              musculos_secundarios, tipo, instrucciones, errores_comunes, media_path)
  on public.ejercicio to authenticated;
grant update (clave, nombre, equipamiento, musculo_primario, musculos_secundarios, tipo,
              instrucciones, errores_comunes, media_path, borrado_en)
  on public.ejercicio to authenticated;

-- -----------------------------------------------------------------------------
-- 5. Búsqueda (D5). security invoker: la RLS decide qué ve cada uno; además se
--    limita a los globales y a los de la cadena indicada (la de la app, DD-13).
--    Coincide si el nombre normalizado contiene el texto, o si cada palabra buscada está
--    en el nombre o se le parece (errores de tipeo).
--    Orden: empieza con el texto, lo contiene, parecido; después por nombre.
-- -----------------------------------------------------------------------------
create function public.buscar_ejercicios(
  p_gimnasio uuid,
  p_texto text default null,
  p_equipamientos public.equipamiento[] default null,
  p_musculos public.musculo[] default null,
  p_limite integer default 50,
  p_desde integer default 0
) returns setof public.ejercicio
language sql stable security invoker set search_path = '' as $$
  with parametros as (
    select nullif(privado.normalizar(coalesce(p_texto, '')), '') as texto
  ),
  candidatos as (
    select e.*,
           privado.normalizar(e.nombre) as nombre_normal
      from public.ejercicio e
     where e.borrado_en is null
       and (e.ambito = 'global' or e.gimnasio_id = p_gimnasio)
       and (p_equipamientos is null or e.equipamiento = any (p_equipamientos))
       and (p_musculos is null
            or e.musculo_primario = any (p_musculos)
            or e.musculos_secundarios && p_musculos)
  ),
  puntuados as (
    select c.*,
           case
             when p.texto is null then 0
             when c.nombre_normal like p.texto || '%' then 0
             when c.nombre_normal like '%' || p.texto || '%' then 1
             else 2
           end as rango,
           case when p.texto is null then 1
                else extensions.word_similarity(p.texto, c.nombre_normal) end as parecido
      from candidatos c, parametros p
     where p.texto is null
        or c.nombre_normal like '%' || p.texto || '%'
        -- Cada palabra buscada está en el nombre o se le parece (error de tipeo).
        or not exists (
             select 1 from unnest(string_to_array(p.texto, ' ')) as palabra
              where not (c.nombre_normal like '%' || palabra || '%'
                         or extensions.word_similarity(palabra, c.nombre_normal) >= 0.6))
  )
  select id, ambito, gimnasio_id, usuario_id, clave, nombre, equipamiento, musculo_primario,
         musculos_secundarios, tipo, instrucciones, errores_comunes, media_path, duplicado_de,
         creado_en, actualizado_en, borrado_en
    from puntuados
   order by rango, parecido desc, nombre_normal, id
   limit least(greatest(coalesce(p_limite, 50), 1), 100)
  offset greatest(coalesce(p_desde, 0), 0);
$$;

-- -----------------------------------------------------------------------------
-- 6. Duplicar (D6): copia personal del usuario actual en la cadena indicada.
--    Un ejercicio que no ve en esa cadena se informa como inexistente.
-- -----------------------------------------------------------------------------
create function public.duplicar_ejercicio(p_ejercicio uuid, p_gimnasio uuid) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_original public.ejercicio;
  v_nombre text;
  v_sufijo text := '';
  v_n integer := 1;
  v_id uuid;
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio), 'SIN_PERMISO');
  perform privado.exigir_cadena_activa(p_gimnasio);

  select * into v_original from public.ejercicio e
   where e.id = p_ejercicio
     and (e.ambito = 'global'
          or (e.ambito = 'gimnasio' and e.gimnasio_id = p_gimnasio)
          or (e.ambito = 'personal' and e.gimnasio_id = p_gimnasio and e.usuario_id = v_uid));
  perform privado.exigir(found, 'EJERCICIO_INEXISTENTE');

  -- Nombre libre entre los personales del usuario en esa cadena, sin pasar de 80 caracteres.
  loop
    v_nombre := rtrim(left(v_original.nombre, 80 - length(v_sufijo))) || v_sufijo;
    exit when not exists (
      select 1 from public.ejercicio e
       where e.ambito = 'personal' and e.gimnasio_id = p_gimnasio and e.usuario_id = v_uid
         and e.borrado_en is null
         and privado.normalizar(e.nombre) = privado.normalizar(v_nombre));
    v_sufijo := case when v_n = 1 then ' (copia)' else ' (copia ' || v_n || ')' end;
    v_n := v_n + 1;
  end loop;

  insert into public.ejercicio (ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario,
                                musculos_secundarios, tipo, instrucciones, errores_comunes, media_path, duplicado_de)
  values ('personal', p_gimnasio, v_uid, v_nombre, v_original.equipamiento, v_original.musculo_primario,
          v_original.musculos_secundarios, v_original.tipo, v_original.instrucciones,
          v_original.errores_comunes, v_original.media_path, v_original.id)
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function
  public.buscar_ejercicios(uuid, text, public.equipamiento[], public.musculo[], integer, integer),
  public.duplicar_ejercicio(uuid, uuid)
  from public, anon;
grant execute on function
  public.buscar_ejercicios(uuid, text, public.equipamiento[], public.musculo[], integer, integer),
  public.duplicar_ejercicio(uuid, uuid)
  to authenticated;

-- -----------------------------------------------------------------------------
-- 7. Máquinas por sede (D8). Módulo opcional por cadena (RN-EJ-09): las tablas existen
--    siempre, pero solo se escriben con `gimnasio.modulo_qr_maquinas = true`.
-- -----------------------------------------------------------------------------
create table public.maquina (
  id uuid primary key default gen_random_uuid(),
  gimnasio_id uuid not null references public.gimnasio (id),
  sede_id uuid not null,
  nombre text not null check (nombre = btrim(nombre) and length(nombre) between 1 and 80),
  foto_path text,
  ubicacion text check (ubicacion is null or length(ubicacion) <= 120),
  codigo_qr text not null unique,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  borrado_en timestamptz,
  -- La sede es de la misma cadena (mismo patrón que membresia_sede, C-02).
  foreign key (sede_id, gimnasio_id) references public.sede (id, gimnasio_id)
);
create index maquina_gimnasio_idx on public.maquina (gimnasio_id);
create index maquina_sede_idx on public.maquina (sede_id);

create trigger maquina_actualizado_en before update on public.maquina
  for each row execute function privado.tocar_actualizado_en();

-- Código de 12 caracteres sin ambiguos (32 símbolos, 60 bits): difícil de adivinar.
-- security definer: tiene que ver los códigos de todas las cadenas para no repetir.
create function privado.asignar_codigo_qr() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_codigo text;
begin
  for intento in 1..10 loop
    v_bytes := extensions.gen_random_bytes(12);
    v_codigo := '';
    for i in 0..11 loop
      v_codigo := v_codigo || substr(v_alfabeto, (get_byte(v_bytes, i) % 32) + 1, 1);
    end loop;
    if not exists (select 1 from public.maquina m where m.codigo_qr = v_codigo) then
      new.codigo_qr := v_codigo;
      return new;
    end if;
  end loop;
  raise exception 'CODIGO_NO_DISPONIBLE' using errcode = 'P0001';
end;
$$;
revoke all on function privado.asignar_codigo_qr() from public, anon, authenticated;

create trigger maquina_codigo_qr before insert on public.maquina
  for each row execute function privado.asignar_codigo_qr();

create table public.maquina_ejercicio (
  maquina_id uuid not null references public.maquina (id),
  ejercicio_id uuid not null references public.ejercicio (id),
  creado_en timestamptz not null default now(),
  primary key (maquina_id, ejercicio_id)
);
create index maquina_ejercicio_ejercicio_idx on public.maquina_ejercicio (ejercicio_id);

-- Solo ejercicios globales o del gimnasio de la misma cadena, no borrados.
create function privado.validar_maquina_ejercicio() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1
      from public.ejercicio e
      join public.maquina m on m.id = new.maquina_id
     where e.id = new.ejercicio_id
       and e.borrado_en is null
       and (e.ambito = 'global' or (e.ambito = 'gimnasio' and e.gimnasio_id = m.gimnasio_id))
  ) then
    raise exception 'EJERCICIO_NO_VALIDO' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function privado.validar_maquina_ejercicio() from public, anon, authenticated;

create trigger maquina_ejercicio_validar before insert on public.maquina_ejercicio
  for each row execute function privado.validar_maquina_ejercicio();

-- Gestionan: jefe (todas las sedes) y admin de sede (sus sedes), con la cadena activa
-- y el módulo encendido.
create function privado.puede_gestionar_maquina(p_gimnasio uuid, p_sede uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select privado.gimnasio_activo(p_gimnasio)
     and exists (select 1 from public.gimnasio g where g.id = p_gimnasio and g.modulo_qr_maquinas)
     and privado.alcanza_sede(p_sede, array['jefe_admin', 'admin_sede']::public.rol_membresia[]);
$$;

create function privado.puede_gestionar_ejercicios_de_maquina(p_maquina uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.maquina m
     where m.id = p_maquina and m.borrado_en is null
       and privado.puede_gestionar_maquina(m.gimnasio_id, m.sede_id)
  );
$$;

create function privado.puede_ver_maquina(p_maquina uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.maquina m
     where m.id = p_maquina
       and (privado.es_superadmin() or privado.es_miembro(m.gimnasio_id))
  );
$$;

revoke all on function privado.puede_gestionar_maquina(uuid, uuid),
  privado.puede_gestionar_ejercicios_de_maquina(uuid), privado.puede_ver_maquina(uuid)
  from public, anon;
grant execute on function privado.puede_gestionar_maquina(uuid, uuid),
  privado.puede_gestionar_ejercicios_de_maquina(uuid), privado.puede_ver_maquina(uuid)
  to authenticated;

alter table public.maquina enable row level security;
alter table public.maquina force row level security;
alter table public.maquina_ejercicio enable row level security;
alter table public.maquina_ejercicio force row level security;

create policy maquina_select on public.maquina for select to authenticated
  using ((select privado.es_superadmin()) or privado.es_miembro(gimnasio_id));
create policy maquina_insert on public.maquina for insert to authenticated
  with check (privado.puede_gestionar_maquina(gimnasio_id, sede_id));
create policy maquina_update on public.maquina for update to authenticated
  using (privado.puede_gestionar_maquina(gimnasio_id, sede_id))
  with check (privado.puede_gestionar_maquina(gimnasio_id, sede_id));

create policy maquina_ejercicio_select on public.maquina_ejercicio for select to authenticated
  using (privado.puede_ver_maquina(maquina_id));
create policy maquina_ejercicio_insert on public.maquina_ejercicio for insert to authenticated
  with check (privado.puede_gestionar_ejercicios_de_maquina(maquina_id));
create policy maquina_ejercicio_delete on public.maquina_ejercicio for delete to authenticated
  using (privado.puede_gestionar_ejercicios_de_maquina(maquina_id));

-- La máquina se borra con borrado_en; el código QR no se elige ni se cambia.
-- La asociación con un ejercicio sí se quita (no es historial).
revoke all on public.maquina, public.maquina_ejercicio from anon, authenticated;
grant select on public.maquina, public.maquina_ejercicio to authenticated;
grant insert (id, gimnasio_id, sede_id, nombre, foto_path, ubicacion) on public.maquina to authenticated;
grant update (nombre, foto_path, ubicacion, borrado_en) on public.maquina to authenticated;
grant insert (maquina_id, ejercicio_id), delete on public.maquina_ejercicio to authenticated;
