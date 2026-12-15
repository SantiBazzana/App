-- =============================================================================
-- C-34 medidas-corporales-fotos-progreso (ALTO, aprobado por el usuario el 2026-12-15)
--   D1  consentimiento `medidas_corporales` (el valor del enum va en 20270112110000)
--   D2  medida_corporal, zona_medida, valor_zona_medida; escribe solo el servidor de la base (RPC)
--   D3  menores: medidas con la regla de nutrición; fotos de progreso solo para mayores de 18
--   D5  foto_progreso y bucket privado `fotos-progreso`: <persona>/<cadena>/<foto>.jpg
--   D9  datos del titular: se exportan y se borran con la cuenta
-- Diseño: openspec/changes/c-34-medidas-corporales-fotos-progreso/design.md
--
-- Quién ve y escribe: el titular, con membresía de socio en la cadena y `medidas_corporales` vigente;
-- escribe además con la cadena activa. Nadie más: ni entrenador, ni admin, ni jefe, ni superadmin, ni
-- profesional (RN-PR-06, PA-03).
-- =============================================================================

create type public.tipo_zona_medida as enum ('perimetro', 'pliegue');
create type public.pose_foto_progreso as enum ('frente', 'perfil', 'espalda');

-- -----------------------------------------------------------------------------
-- 1. Quién ve y escribe
-- -----------------------------------------------------------------------------
create function privado.puede_ver_cuerpo(p_usuario uuid, p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_usuario = (select auth.uid())
     and privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[])
     and privado.tiene_consentimiento(p_usuario, p_gimnasio, 'medidas_corporales');
$$;

create function privado.puede_escribir_cuerpo(p_usuario uuid, p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select privado.gimnasio_activo(p_gimnasio) and privado.puede_ver_cuerpo(p_usuario, p_gimnasio);
$$;

-- -----------------------------------------------------------------------------
-- 2. Tablas (D2, D5)
-- -----------------------------------------------------------------------------
create table public.medida_corporal (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfil (id),
  gimnasio_id uuid not null references public.gimnasio (id),
  fecha date not null check (fecha >= date '2000-01-01'),
  peso_kg numeric(5, 2) check (peso_kg between 20 and 400),
  grasa_pct numeric(4, 1) check (grasa_pct between 2 and 75),
  cintura_cm numeric(4, 1) check (cintura_cm between 10 and 300),
  cadera_cm numeric(4, 1) check (cadera_cm between 10 and 300),
  brazo_cm numeric(4, 1) check (brazo_cm between 10 and 300),
  pierna_cm numeric(4, 1) check (pierna_cm between 10 and 300),
  nota text check (nota is null or length(nota) between 1 and 280),
  creada_en timestamptz not null default now(),
  actualizada_en timestamptz not null default now(),
  unique (usuario_id, gimnasio_id, fecha)
);
create index medida_corporal_gimnasio_idx on public.medida_corporal (gimnasio_id);

create table public.zona_medida (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfil (id),
  gimnasio_id uuid not null references public.gimnasio (id),
  nombre text not null check (length(nombre) between 1 and 40),
  -- Nombre sin acentos ni mayúsculas: lo calcula la RPC; evita repetidos.
  nombre_norm text not null,
  tipo public.tipo_zona_medida not null,
  orden integer not null default 0,
  archivada_en timestamptz,
  creada_en timestamptz not null default now(),
  unique (usuario_id, gimnasio_id, nombre_norm)
);
create index zona_medida_gimnasio_idx on public.zona_medida (gimnasio_id);

create table public.valor_zona_medida (
  medida_id uuid not null references public.medida_corporal (id) on delete cascade,
  zona_id uuid not null references public.zona_medida (id),
  valor numeric(4, 1) not null check (valor between 1 and 300),
  primary key (medida_id, zona_id)
);
create index valor_zona_medida_zona_idx on public.valor_zona_medida (zona_id);

create table public.foto_progreso (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfil (id),
  gimnasio_id uuid not null references public.gimnasio (id),
  fecha date not null check (fecha >= date '2000-01-01'),
  pose public.pose_foto_progreso,
  storage_path text not null unique,
  creada_en timestamptz not null default now(),
  -- La app confirma después de subir el archivo; sin confirmar a las 24 horas se limpia (D5).
  confirmada_en timestamptz,
  check (storage_path = usuario_id::text || '/' || gimnasio_id::text || '/' || id::text || '.jpg')
);
create unique index foto_progreso_pose_uq on public.foto_progreso (usuario_id, gimnasio_id, fecha, pose) where pose is not null;
create index foto_progreso_usuario_idx on public.foto_progreso (usuario_id, gimnasio_id, fecha);
create index foto_progreso_gimnasio_idx on public.foto_progreso (gimnasio_id);

-- Las tablas hijas deciden por su padre.
create function privado.puede_ver_medida(p_medida uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.medida_corporal m
                  where m.id = p_medida and privado.puede_ver_cuerpo(m.usuario_id, m.gimnasio_id));
$$;

-- -----------------------------------------------------------------------------
-- 3. Permisos y RLS: solo lectura directa; todo lo demás va por RPC
-- -----------------------------------------------------------------------------
revoke all on public.medida_corporal, public.zona_medida, public.valor_zona_medida, public.foto_progreso
  from anon, authenticated;
grant select on public.medida_corporal, public.zona_medida, public.valor_zona_medida, public.foto_progreso to authenticated;

alter table public.medida_corporal enable row level security;
alter table public.medida_corporal force row level security;
alter table public.zona_medida enable row level security;
alter table public.zona_medida force row level security;
alter table public.valor_zona_medida enable row level security;
alter table public.valor_zona_medida force row level security;
alter table public.foto_progreso enable row level security;
alter table public.foto_progreso force row level security;

create policy medida_corporal_select on public.medida_corporal for select to authenticated
  using (privado.puede_ver_cuerpo(usuario_id, gimnasio_id));
create policy zona_medida_select on public.zona_medida for select to authenticated
  using (privado.puede_ver_cuerpo(usuario_id, gimnasio_id));
create policy valor_zona_medida_select on public.valor_zona_medida for select to authenticated
  using (privado.puede_ver_medida(medida_id));
create policy foto_progreso_select on public.foto_progreso for select to authenticated
  using (privado.puede_ver_cuerpo(usuario_id, gimnasio_id));

-- -----------------------------------------------------------------------------
-- 4. Validaciones compartidas
-- -----------------------------------------------------------------------------
-- Pide membresía de socio, cadena activa y consentimiento (en ese orden).
create function privado.exigir_puede_escribir_cuerpo(p_gimnasio uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[]), 'NO_ES_MIEMBRO');
  perform privado.exigir_cadena_activa(p_gimnasio);
  perform privado.exigir(privado.tiene_consentimiento(v_uid, p_gimnasio, 'medidas_corporales'), 'SIN_CONSENTIMIENTO');
  return v_uid;
end;
$$;

-- La fecha no es futura (se tolera el día UTC por la diferencia de zona horaria) ni anterior a 2000.
create function privado.exigir_fecha_cuerpo(p_fecha date, p_gimnasio uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir(
    p_fecha is not null and p_fecha >= date '2000-01-01'
    and p_fecha <= greatest(privado.dia_cadena(p_gimnasio), current_date),
    'FECHA_INVALIDA');
end;
$$;

-- Nombres reservados: las medidas fijas.
create function privado.nombre_zona_valido(p_nombre text) returns text
language plpgsql stable set search_path = '' as $$
declare
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_norm text;
begin
  perform privado.exigir(length(v_nombre) between 1 and 40, 'NOMBRE_INVALIDO');
  v_norm := privado.normalizar(v_nombre);
  perform privado.exigir(v_norm not in ('peso', 'grasa', '% grasa', '% de grasa', 'porcentaje de grasa', 'cintura', 'cadera', 'brazo', 'pierna'),
                         'ZONA_DUPLICADA');
  return v_norm;
end;
$$;

-- Valor numérico dentro de un rango; null pasa.
create function privado.valor_en_rango(p_valor jsonb, p_min numeric, p_max numeric) returns numeric
language plpgsql immutable set search_path = '' as $$
declare
  v numeric;
begin
  if p_valor is null or jsonb_typeof(p_valor) = 'null' then
    return null;
  end if;
  perform privado.exigir(jsonb_typeof(p_valor) = 'number', 'VALOR_FUERA_DE_RANGO');
  v := (p_valor #>> '{}')::numeric;
  perform privado.exigir(v between p_min and p_max, 'VALOR_FUERA_DE_RANGO');
  return v;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Mediciones (RPC)
-- -----------------------------------------------------------------------------
-- p_valores: {"peso_kg", "grasa_pct", "cintura_cm", "cadera_cm", "brazo_cm", "pierna_cm", "zonas": {"<zona>": valor}}.
-- Una medición por día: otra en la misma fecha reemplaza a la anterior (lo que no se manda queda vacío).
-- Errores (P0001): SIN_SESION, NO_ES_MIEMBRO, CADENA_SUSPENDIDA, SIN_CONSENTIMIENTO, FECHA_INVALIDA, MEDIDA_VACIA,
-- MEDIDA_DESCONOCIDA, VALOR_FUERA_DE_RANGO, ZONA_INVALIDA, NOTA_INVALIDA.
create function public.guardar_medida(p_gimnasio uuid, p_fecha date, p_valores jsonb, p_nota text default null) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.exigir_puede_escribir_cuerpo(p_gimnasio);
  v_clave text;
  v_peso numeric; v_grasa numeric; v_cintura numeric; v_cadera numeric; v_brazo numeric; v_pierna numeric;
  v_nota text := nullif(btrim(coalesce(p_nota, '')), '');
  v_zonas jsonb;
  v_zona record;
  v_valor numeric;
  v_id uuid;
  v_hay boolean;
begin
  perform privado.exigir_fecha_cuerpo(p_fecha, p_gimnasio);
  perform privado.exigir(p_valores is not null and jsonb_typeof(p_valores) = 'object', 'MEDIDA_VACIA');
  perform privado.exigir(v_nota is null or length(v_nota) <= 280, 'NOTA_INVALIDA');

  for v_clave in select jsonb_object_keys(p_valores) loop
    perform privado.exigir(v_clave in ('peso_kg', 'grasa_pct', 'cintura_cm', 'cadera_cm', 'brazo_cm', 'pierna_cm', 'zonas'),
                           'MEDIDA_DESCONOCIDA');
  end loop;

  v_peso := privado.valor_en_rango(p_valores -> 'peso_kg', 20, 400);
  v_grasa := privado.valor_en_rango(p_valores -> 'grasa_pct', 2, 75);
  v_cintura := privado.valor_en_rango(p_valores -> 'cintura_cm', 10, 300);
  v_cadera := privado.valor_en_rango(p_valores -> 'cadera_cm', 10, 300);
  v_brazo := privado.valor_en_rango(p_valores -> 'brazo_cm', 10, 300);
  v_pierna := privado.valor_en_rango(p_valores -> 'pierna_cm', 10, 300);

  v_zonas := coalesce(p_valores -> 'zonas', '{}'::jsonb);
  perform privado.exigir(jsonb_typeof(v_zonas) = 'object', 'ZONA_INVALIDA');

  -- Valida las zonas antes de escribir nada.
  v_hay := coalesce(v_peso, v_grasa, v_cintura, v_cadera, v_brazo, v_pierna) is not null;
  for v_clave in select jsonb_object_keys(v_zonas) loop
    perform privado.exigir(v_clave ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$', 'ZONA_INVALIDA');
    select z.* into v_zona from public.zona_medida z
     where z.id = v_clave::uuid and z.usuario_id = v_uid and z.gimnasio_id = p_gimnasio;
    perform privado.exigir(found, 'ZONA_INVALIDA');
    v_valor := case v_zona.tipo
      when 'pliegue' then privado.valor_en_rango(v_zonas -> v_clave, 1, 80)
      else privado.valor_en_rango(v_zonas -> v_clave, 10, 300) end;
    if v_valor is not null then
      v_hay := true;
    end if;
  end loop;
  perform privado.exigir(v_hay, 'MEDIDA_VACIA');

  insert into public.medida_corporal (usuario_id, gimnasio_id, fecha, peso_kg, grasa_pct, cintura_cm, cadera_cm, brazo_cm, pierna_cm, nota)
  values (v_uid, p_gimnasio, p_fecha, v_peso, v_grasa, v_cintura, v_cadera, v_brazo, v_pierna, v_nota)
  on conflict (usuario_id, gimnasio_id, fecha) do update
    set peso_kg = excluded.peso_kg, grasa_pct = excluded.grasa_pct, cintura_cm = excluded.cintura_cm,
        cadera_cm = excluded.cadera_cm, brazo_cm = excluded.brazo_cm, pierna_cm = excluded.pierna_cm,
        nota = excluded.nota, actualizada_en = now()
  returning id into v_id;

  delete from public.valor_zona_medida where medida_id = v_id;
  for v_clave in select jsonb_object_keys(v_zonas) loop
    v_valor := privado.valor_en_rango(v_zonas -> v_clave, 1, 300);
    if v_valor is not null then
      insert into public.valor_zona_medida (medida_id, zona_id, valor) values (v_id, v_clave::uuid, v_valor);
    end if;
  end loop;
  return v_id;
end;
$$;

create function public.borrar_medida(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_medida public.medida_corporal;
begin
  select * into v_medida from public.medida_corporal m where m.id = p_id and m.usuario_id = privado.usuario_actual();
  perform privado.exigir(found, 'MEDIDA_INVALIDA');
  perform privado.exigir_puede_escribir_cuerpo(v_medida.gimnasio_id);
  delete from public.medida_corporal where id = p_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. Zonas personalizadas (RPC). Errores: NOMBRE_INVALIDO, ZONA_DUPLICADA, DEMASIADAS_ZONAS, ZONA_INVALIDA.
-- -----------------------------------------------------------------------------
create function public.crear_zona_medida(p_gimnasio uuid, p_nombre text, p_tipo public.tipo_zona_medida) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.exigir_puede_escribir_cuerpo(p_gimnasio);
  v_norm text := privado.nombre_zona_valido(p_nombre);
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(concat_ws('|', 'zona_medida', v_uid, p_gimnasio), 0));
  perform privado.exigir(
    not exists (select 1 from public.zona_medida z where z.usuario_id = v_uid and z.gimnasio_id = p_gimnasio and z.nombre_norm = v_norm),
    'ZONA_DUPLICADA');
  perform privado.exigir(
    (select count(*) from public.zona_medida z
      where z.usuario_id = v_uid and z.gimnasio_id = p_gimnasio and z.archivada_en is null) < 30,
    'DEMASIADAS_ZONAS');
  insert into public.zona_medida (usuario_id, gimnasio_id, nombre, nombre_norm, tipo, orden)
  values (v_uid, p_gimnasio, btrim(p_nombre), v_norm, p_tipo,
          coalesce((select max(z.orden) from public.zona_medida z where z.usuario_id = v_uid and z.gimnasio_id = p_gimnasio), 0) + 1)
  returning id into v_id;
  return v_id;
end;
$$;

create function public.renombrar_zona_medida(p_zona uuid, p_nombre text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_zona public.zona_medida;
  v_norm text;
begin
  select * into v_zona from public.zona_medida z where z.id = p_zona and z.usuario_id = privado.usuario_actual();
  perform privado.exigir(found, 'ZONA_INVALIDA');
  perform privado.exigir_puede_escribir_cuerpo(v_zona.gimnasio_id);
  v_norm := privado.nombre_zona_valido(p_nombre);
  perform privado.exigir(
    not exists (select 1 from public.zona_medida z
                 where z.usuario_id = v_zona.usuario_id and z.gimnasio_id = v_zona.gimnasio_id
                   and z.nombre_norm = v_norm and z.id <> p_zona),
    'ZONA_DUPLICADA');
  update public.zona_medida set nombre = btrim(p_nombre), nombre_norm = v_norm where id = p_zona;
end;
$$;

-- Con valores se archiva (conserva el historial); sin valores se borra. Devuelve 'archivada' o 'borrada'.
create function public.archivar_zona_medida(p_zona uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_zona public.zona_medida;
begin
  select * into v_zona from public.zona_medida z where z.id = p_zona and z.usuario_id = privado.usuario_actual();
  perform privado.exigir(found, 'ZONA_INVALIDA');
  perform privado.exigir_puede_escribir_cuerpo(v_zona.gimnasio_id);
  if exists (select 1 from public.valor_zona_medida v where v.zona_id = p_zona) then
    update public.zona_medida set archivada_en = coalesce(archivada_en, now()) where id = p_zona;
    return 'archivada';
  end if;
  delete from public.zona_medida where id = p_zona;
  return 'borrada';
end;
$$;

create function public.restaurar_zona_medida(p_zona uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_zona public.zona_medida;
begin
  select * into v_zona from public.zona_medida z where z.id = p_zona and z.usuario_id = privado.usuario_actual();
  perform privado.exigir(found, 'ZONA_INVALIDA');
  perform privado.exigir_puede_escribir_cuerpo(v_zona.gimnasio_id);
  perform privado.exigir(
    (select count(*) from public.zona_medida z
      where z.usuario_id = v_zona.usuario_id and z.gimnasio_id = v_zona.gimnasio_id and z.archivada_en is null) < 30,
    'DEMASIADAS_ZONAS');
  update public.zona_medida set archivada_en = null where id = p_zona;
end;
$$;

-- -----------------------------------------------------------------------------
-- 7. Fotos de progreso (RPC) y archivos (D5)
--    Errores: FALTA_FECHA_NACIMIENTO, FOTOS_SOLO_MAYORES, FECHA_INVALIDA, DEMASIADAS_FOTOS_FECHA, POSE_REPETIDA,
--    FOTO_INVALIDA.
-- -----------------------------------------------------------------------------
create function privado.exigir_mayor_de_edad(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
declare
  v_nacimiento date;
begin
  select pc.fecha_nacimiento into v_nacimiento
    from public.perfil_cadena pc where pc.usuario_id = p_usuario and pc.gimnasio_id = p_gimnasio;
  perform privado.exigir(v_nacimiento is not null, 'FALTA_FECHA_NACIMIENTO');
  perform privado.exigir(extract(year from age(current_date, v_nacimiento)) >= 18, 'FOTOS_SOLO_MAYORES');
end;
$$;

-- Cupo de la fecha: hasta 3 fotos y una por pose. p_excluir es la foto que se está moviendo.
create function privado.exigir_cupo_foto(p_usuario uuid, p_gimnasio uuid, p_fecha date,
                                         p_pose public.pose_foto_progreso, p_excluir uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(concat_ws('|', 'foto_progreso', p_usuario, p_gimnasio, p_fecha), 0));
  perform privado.exigir(
    p_pose is null or not exists (select 1 from public.foto_progreso f
                                   where f.usuario_id = p_usuario and f.gimnasio_id = p_gimnasio and f.fecha = p_fecha
                                     and f.pose = p_pose and f.id is distinct from p_excluir),
    'POSE_REPETIDA');
  perform privado.exigir(
    (select count(*) from public.foto_progreso f
      where f.usuario_id = p_usuario and f.gimnasio_id = p_gimnasio and f.fecha = p_fecha
        and f.id is distinct from p_excluir) < 3,
    'DEMASIADAS_FOTOS_FECHA');
end;
$$;

create function public.registrar_foto_progreso(p_gimnasio uuid, p_fecha date, p_pose public.pose_foto_progreso default null,
                                               p_id uuid default gen_random_uuid()) returns public.foto_progreso
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.exigir_puede_escribir_cuerpo(p_gimnasio);
  v_foto public.foto_progreso;
begin
  perform privado.exigir_mayor_de_edad(v_uid, p_gimnasio);
  perform privado.exigir_fecha_cuerpo(p_fecha, p_gimnasio);
  perform privado.exigir_cupo_foto(v_uid, p_gimnasio, p_fecha, p_pose, null);
  insert into public.foto_progreso (id, usuario_id, gimnasio_id, fecha, pose, storage_path)
  values (p_id, v_uid, p_gimnasio, p_fecha, p_pose, v_uid::text || '/' || p_gimnasio::text || '/' || p_id::text || '.jpg')
  returning * into v_foto;
  return v_foto;
end;
$$;

create function public.cambiar_foto_progreso(p_id uuid, p_fecha date, p_pose public.pose_foto_progreso default null) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_foto public.foto_progreso;
begin
  select * into v_foto from public.foto_progreso f where f.id = p_id and f.usuario_id = privado.usuario_actual();
  perform privado.exigir(found, 'FOTO_INVALIDA');
  perform privado.exigir_puede_escribir_cuerpo(v_foto.gimnasio_id);
  perform privado.exigir_fecha_cuerpo(p_fecha, v_foto.gimnasio_id);
  perform privado.exigir_cupo_foto(v_foto.usuario_id, v_foto.gimnasio_id, p_fecha, p_pose, p_id);
  update public.foto_progreso set fecha = p_fecha, pose = p_pose where id = p_id;
end;
$$;

create function public.confirmar_foto_progreso(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_foto public.foto_progreso;
begin
  select * into v_foto from public.foto_progreso f where f.id = p_id and f.usuario_id = privado.usuario_actual();
  perform privado.exigir(found, 'FOTO_INVALIDA');
  perform privado.exigir_puede_escribir_cuerpo(v_foto.gimnasio_id);
  update public.foto_progreso set confirmada_en = coalesce(confirmada_en, now()) where id = p_id;
end;
$$;

-- Borrar sigue disponible con la cadena suspendida (es de la persona). El archivo lo borra la app antes.
create function public.borrar_foto_progreso(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_foto public.foto_progreso;
begin
  select * into v_foto from public.foto_progreso f where f.id = p_id and f.usuario_id = privado.usuario_actual();
  perform privado.exigir(found, 'FOTO_INVALIDA');
  perform privado.exigir(privado.puede_ver_cuerpo(v_foto.usuario_id, v_foto.gimnasio_id), 'SIN_CONSENTIMIENTO');
  delete from public.foto_progreso where id = p_id;
end;
$$;

-- Fotos registradas que a las 24 horas nadie confirmó: las limpia la Edge Function `limpiar-media-huerfana`.
create function public.fotos_progreso_huerfanas(p_gracia interval default interval '24 hours', p_limite integer default 500)
returns table (id uuid, storage_path text)
language sql stable security definer set search_path = '' as $$
  select f.id, f.storage_path from public.foto_progreso f
   where f.confirmada_en is null and f.creada_en < now() - p_gracia
   order by f.creada_en
   limit p_limite;
$$;

-- -----------------------------------------------------------------------------
-- 8. Bucket `fotos-progreso`: <persona>/<cadena>/<foto>.jpg
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-progreso', 'fotos-progreso', false, 2097152, array['image/jpeg']);

create function privado.puede_subir_archivo_foto_progreso(p_nombre text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.foto_progreso f
     where f.storage_path = p_nombre and f.usuario_id = (select auth.uid())
       and privado.puede_escribir_cuerpo(f.usuario_id, f.gimnasio_id));
$$;

create function privado.puede_ver_archivo_foto_progreso(p_nombre text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.foto_progreso f
     where f.storage_path = p_nombre and privado.puede_ver_cuerpo(f.usuario_id, f.gimnasio_id));
$$;

create function privado.es_carpeta_propia_foto_progreso(p_nombre text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    array_length(c.carpetas, 1) = 2 and c.carpetas[1] = (select auth.uid())::text,
    false)
  from (select storage.foldername(p_nombre) as carpetas) c;
$$;

create policy "fotos_progreso_subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos-progreso' and privado.puede_subir_archivo_foto_progreso(name));
create policy "fotos_progreso_ver" on storage.objects for select to authenticated
  using (bucket_id = 'fotos-progreso' and privado.puede_ver_archivo_foto_progreso(name));
create policy "fotos_progreso_borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos-progreso' and privado.es_carpeta_propia_foto_progreso(name));

-- -----------------------------------------------------------------------------
-- 9. Permisos de las funciones
-- -----------------------------------------------------------------------------
revoke all on function
  privado.puede_ver_cuerpo(uuid, uuid), privado.puede_escribir_cuerpo(uuid, uuid), privado.puede_ver_medida(uuid),
  privado.exigir_puede_escribir_cuerpo(uuid), privado.exigir_fecha_cuerpo(date, uuid), privado.nombre_zona_valido(text),
  privado.valor_en_rango(jsonb, numeric, numeric), privado.exigir_mayor_de_edad(uuid, uuid),
  privado.exigir_cupo_foto(uuid, uuid, date, public.pose_foto_progreso, uuid),
  privado.puede_subir_archivo_foto_progreso(text), privado.puede_ver_archivo_foto_progreso(text),
  privado.es_carpeta_propia_foto_progreso(text)
  from public, anon;
grant execute on function
  privado.puede_ver_cuerpo(uuid, uuid), privado.puede_escribir_cuerpo(uuid, uuid), privado.puede_ver_medida(uuid),
  privado.exigir_puede_escribir_cuerpo(uuid), privado.exigir_fecha_cuerpo(date, uuid), privado.nombre_zona_valido(text),
  privado.valor_en_rango(jsonb, numeric, numeric), privado.exigir_mayor_de_edad(uuid, uuid),
  privado.exigir_cupo_foto(uuid, uuid, date, public.pose_foto_progreso, uuid),
  privado.puede_subir_archivo_foto_progreso(text), privado.puede_ver_archivo_foto_progreso(text),
  privado.es_carpeta_propia_foto_progreso(text)
  to authenticated;

revoke all on function
  public.guardar_medida(uuid, date, jsonb, text), public.borrar_medida(uuid),
  public.crear_zona_medida(uuid, text, public.tipo_zona_medida), public.renombrar_zona_medida(uuid, text),
  public.archivar_zona_medida(uuid), public.restaurar_zona_medida(uuid),
  public.registrar_foto_progreso(uuid, date, public.pose_foto_progreso, uuid),
  public.cambiar_foto_progreso(uuid, date, public.pose_foto_progreso), public.confirmar_foto_progreso(uuid),
  public.borrar_foto_progreso(uuid), public.fotos_progreso_huerfanas(interval, integer)
  from public, anon, authenticated;
grant execute on function
  public.guardar_medida(uuid, date, jsonb, text), public.borrar_medida(uuid),
  public.crear_zona_medida(uuid, text, public.tipo_zona_medida), public.renombrar_zona_medida(uuid, text),
  public.archivar_zona_medida(uuid), public.restaurar_zona_medida(uuid),
  public.registrar_foto_progreso(uuid, date, public.pose_foto_progreso, uuid),
  public.cambiar_foto_progreso(uuid, date, public.pose_foto_progreso), public.confirmar_foto_progreso(uuid),
  public.borrar_foto_progreso(uuid)
  to authenticated;
grant execute on function public.fotos_progreso_huerfanas(interval, integer) to service_role;

-- -----------------------------------------------------------------------------
-- 10. Consentimiento (D1, D3): igual que el registro nutricional para menores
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

create or replace function privado.revocar_tutor(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.autorizacion_tutor set revocada_en = now()
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio and revocada_en is null;
  update public.consentimiento set retirado_en = now()
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio and retirado_en is null
     and tipo in ('autorizacion_tutor', 'registro_nutricional', 'fotos_ia', 'medidas_corporales');
  perform privado.revocar_enlaces(p_usuario, p_gimnasio);
  update public.perfil_cadena set tutor_autorizado_en = null
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
end;
$$;

-- -----------------------------------------------------------------------------
-- 11. Datos del titular (D9): se exportan y se borran con la cuenta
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
      exists (select 1 from public.membresia m where m.usuario_id = p_usuario and m.gimnasio_id = p_gimnasio and m.rol <> 'socio')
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
