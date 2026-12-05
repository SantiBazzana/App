-- =============================================================================
-- C-20 db-nutricion-alimentos-rls (CRÍTICO, aprobado por el usuario el 2026-12-05)
-- Metas, alimentos, porciones, recetas, comidas guardadas, registro de comidas con snapshot
-- de valores y registro de agua. Datos sensibles (RN-PV-01): solo del titular, en su cadena
-- (DD-13) y con el consentimiento `registro_nutricional` vigente. El admin del gimnasio y el
-- superadmin nunca los leen (RN-GI-04).
-- Diseño: openspec/changes/c-20-db-nutricion-alimentos-rls/design.md (D1 a D9).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tipos. Mismos ids que packages/shared/src/dominio/enums.ts (enums-db.test.ts los compara).
-- -----------------------------------------------------------------------------
create type public.ambito_alimento as enum ('global', 'personal');
create type public.fuente_alimento as enum ('argenfoods', 'usda', 'open_food_facts', 'usuario', 'plataforma');
create type public.categoria_alimento as enum (
  'lacteos', 'carnes', 'pescados_y_mariscos', 'huevos', 'cereales_y_derivados', 'legumbres', 'verduras',
  'frutas', 'frutos_secos_y_semillas', 'grasas_y_aceites', 'azucares_y_dulces', 'bebidas',
  'comidas_preparadas', 'snacks', 'suplementos', 'otros'
);
create type public.tipo_dia as enum ('entreno', 'descanso', 'todos');
create type public.origen_meta as enum ('calculada', 'manual', 'profesional');
create type public.origen_item_comida as enum ('manual', 'ia', 'rapida', 'copia');
create type public.momento_comida as enum ('desayuno', 'almuerzo', 'merienda', 'cena', 'colacion');
create type public.objetivo_nutricional as enum ('bajar_grasa', 'mantener', 'ganar_musculo');

-- -----------------------------------------------------------------------------
-- 2. Tablas (D1)
-- -----------------------------------------------------------------------------
create table public.meta_nutricional (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfil (id),
  gimnasio_id uuid not null references public.gimnasio (id),
  vigente_desde date not null,
  tipo_dia public.tipo_dia not null default 'todos',
  kcal integer not null check (kcal between 500 and 10000),
  proteinas_g numeric(6, 1) not null check (proteinas_g between 0 and 1000),
  carbohidratos_g numeric(6, 1) not null check (carbohidratos_g between 0 and 1000),
  grasas_g numeric(6, 1) not null check (grasas_g between 0 and 1000),
  agua_ml integer check (agua_ml between 0 and 10000),
  -- Columna y no dentro de `parametros`: la base bloquea el déficit para menores (D5).
  objetivo public.objetivo_nutricional not null,
  origen public.origen_meta not null default 'calculada',
  editada_por uuid default auth.uid() references public.perfil (id),
  parametros jsonb check (parametros is null or jsonb_typeof(parametros) = 'object'),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint meta_nutricional_vigencia_uk unique (usuario_id, gimnasio_id, tipo_dia, vigente_desde)
);
create index meta_nutricional_gimnasio_idx on public.meta_nutricional (gimnasio_id);
create index meta_nutricional_editada_por_idx on public.meta_nutricional (editada_por) where editada_por is not null;

create table public.alimento (
  id uuid primary key default gen_random_uuid(),
  ambito public.ambito_alimento not null default 'personal',
  usuario_id uuid references public.perfil (id),
  gimnasio_id uuid references public.gimnasio (id),
  nombre text not null check (nombre = btrim(nombre) and length(nombre) between 1 and 120),
  marca text check (marca is null or (marca = btrim(marca) and length(marca) between 1 and 80)),
  categoria public.categoria_alimento,
  kcal_100g numeric(5, 1) not null check (kcal_100g between 0 and 900),
  proteinas_100g numeric(5, 2) not null check (proteinas_100g between 0 and 100),
  carbohidratos_100g numeric(5, 2) not null check (carbohidratos_100g between 0 and 100),
  grasas_100g numeric(5, 2) not null check (grasas_100g between 0 and 100),
  fibra_100g numeric(5, 2) check (fibra_100g between 0 and 100),
  azucares_100g numeric(5, 2) check (azucares_100g between 0 and 100),
  sodio_mg_100g numeric(8, 1) check (sodio_mg_100g between 0 and 100000),
  fuente public.fuente_alimento not null default 'usuario',
  fuente_ref text check (fuente_ref is null or length(fuente_ref) between 1 and 100),
  codigo_barras text check (codigo_barras is null or codigo_barras ~ '^[0-9]{8,14}$'),
  verificado boolean not null default false,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  borrado_en timestamptz,
  constraint alimento_ambito_coherente check (
    (ambito = 'global' and usuario_id is null and gimnasio_id is null and fuente <> 'usuario')
    or (ambito = 'personal' and usuario_id is not null and gimnasio_id is not null
        and fuente = 'usuario' and not verificado)
  )
);
-- Búsqueda sin acentos ni mayúsculas (C-23) y por código de barras (D2).
create index alimento_nombre_trgm_idx on public.alimento
  using gin (privado.normalizar(nombre) extensions.gin_trgm_ops);
create index alimento_codigo_barras_idx on public.alimento (codigo_barras) where codigo_barras is not null;
-- Importación idempotente (C-21).
create unique index alimento_fuente_ref_uk on public.alimento (fuente, fuente_ref) where fuente_ref is not null;
create index alimento_usuario_idx on public.alimento (usuario_id, gimnasio_id) where usuario_id is not null;
create index alimento_gimnasio_idx on public.alimento (gimnasio_id) where gimnasio_id is not null;

create table public.porcion_alimento (
  id uuid primary key default gen_random_uuid(),
  alimento_id uuid not null references public.alimento (id) on delete cascade,
  nombre text not null check (nombre = btrim(nombre) and length(nombre) between 1 and 40),
  gramos numeric(6, 1) not null check (gramos > 0 and gramos <= 5000),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create unique index porcion_alimento_nombre_uk on public.porcion_alimento (alimento_id, privado.normalizar(nombre));

create table public.receta (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfil (id),
  gimnasio_id uuid not null references public.gimnasio (id),
  nombre text not null check (nombre = btrim(nombre) and length(nombre) between 1 and 120),
  porciones smallint not null default 1 check (porciones between 1 and 100),
  -- Por porción; los mantiene la base (D6).
  gramos_porcion numeric(8, 1) not null default 0,
  kcal_porcion numeric(8, 1) not null default 0,
  proteinas_porcion_g numeric(8, 1) not null default 0,
  carbohidratos_porcion_g numeric(8, 1) not null default 0,
  grasas_porcion_g numeric(8, 1) not null default 0,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  borrado_en timestamptz
);
create index receta_usuario_idx on public.receta (usuario_id, gimnasio_id);
create index receta_gimnasio_idx on public.receta (gimnasio_id);

create table public.ingrediente_receta (
  id uuid primary key default gen_random_uuid(),
  receta_id uuid not null references public.receta (id) on delete cascade,
  alimento_id uuid not null references public.alimento (id),
  gramos numeric(7, 1) not null check (gramos > 0 and gramos <= 10000),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index ingrediente_receta_receta_idx on public.ingrediente_receta (receta_id);
create index ingrediente_receta_alimento_idx on public.ingrediente_receta (alimento_id);

create table public.comida_guardada (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfil (id),
  gimnasio_id uuid not null references public.gimnasio (id),
  nombre text not null check (nombre = btrim(nombre) and length(nombre) between 1 and 80),
  items jsonb not null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index comida_guardada_usuario_idx on public.comida_guardada (usuario_id, gimnasio_id);
create index comida_guardada_gimnasio_idx on public.comida_guardada (gimnasio_id);

create table public.registro_comida (
  -- Puede venir del teléfono (DD-06).
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfil (id),
  gimnasio_id uuid not null references public.gimnasio (id),
  -- Día del socio en su zona horaria (D8); creado_en guarda el momento real en UTC.
  fecha_local date not null check (fecha_local between date '2000-01-01' and current_date + 1),
  momento public.momento_comida not null,
  momento_nombre text check (momento_nombre is null
    or (momento_nombre = btrim(momento_nombre) and length(momento_nombre) between 1 and 40)),
  hora_local time,
  nota text check (nota is null or length(nota) <= 500),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  borrado_en timestamptz
);
create index registro_comida_usuario_idx on public.registro_comida (usuario_id, gimnasio_id, fecha_local desc);
create index registro_comida_gimnasio_idx on public.registro_comida (gimnasio_id);

create table public.item_registro_comida (
  id uuid primary key default gen_random_uuid(),
  registro_id uuid not null references public.registro_comida (id) on delete cascade,
  -- restrict: borrar un alimento, receta o porción no puede tocar el historial (D3).
  alimento_id uuid references public.alimento (id),
  receta_id uuid references public.receta (id),
  porcion_id uuid references public.porcion_alimento (id),
  cantidad_porciones numeric(6, 2) check (cantidad_porciones > 0 and cantidad_porciones <= 100),
  gramos numeric(7, 1) check (gramos > 0 and gramos <= 5000),
  origen public.origen_item_comida not null default 'manual',
  confianza_ia numeric(3, 2) check (confianza_ia between 0 and 1),
  -- Snapshot congelado al guardar (RN-NU-06).
  nombre text not null check (nombre = btrim(nombre) and length(nombre) between 1 and 120),
  kcal numeric(7, 1) not null check (kcal between 0 and 20000),
  proteinas_g numeric(7, 1) not null default 0 check (proteinas_g between 0 and 2000),
  carbohidratos_g numeric(7, 1) not null default 0 check (carbohidratos_g between 0 and 2000),
  grasas_g numeric(7, 1) not null default 0 check (grasas_g between 0 and 2000),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint item_registro_comida_un_origen check (num_nonnulls(alimento_id, receta_id) <= 1),
  constraint item_registro_comida_porcion_con_alimento check (porcion_id is null or alimento_id is not null)
);
create index item_registro_comida_registro_idx on public.item_registro_comida (registro_id);
create index item_registro_comida_alimento_idx on public.item_registro_comida (alimento_id) where alimento_id is not null;
create index item_registro_comida_receta_idx on public.item_registro_comida (receta_id) where receta_id is not null;
create index item_registro_comida_porcion_idx on public.item_registro_comida (porcion_id) where porcion_id is not null;

create table public.registro_agua (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfil (id),
  gimnasio_id uuid not null references public.gimnasio (id),
  fecha_local date not null check (fecha_local between date '2000-01-01' and current_date + 1),
  ml integer not null check (ml between 1 and 5000),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index registro_agua_usuario_idx on public.registro_agua (usuario_id, gimnasio_id, fecha_local desc);
create index registro_agua_gimnasio_idx on public.registro_agua (gimnasio_id);

create trigger meta_nutricional_actualizado_en before update on public.meta_nutricional
  for each row execute function privado.tocar_actualizado_en();
create trigger alimento_actualizado_en before update on public.alimento
  for each row execute function privado.tocar_actualizado_en();
create trigger porcion_alimento_actualizado_en before update on public.porcion_alimento
  for each row execute function privado.tocar_actualizado_en();
create trigger receta_actualizado_en before update on public.receta
  for each row execute function privado.tocar_actualizado_en();
create trigger ingrediente_receta_actualizado_en before update on public.ingrediente_receta
  for each row execute function privado.tocar_actualizado_en();
create trigger comida_guardada_actualizado_en before update on public.comida_guardada
  for each row execute function privado.tocar_actualizado_en();
create trigger registro_comida_actualizado_en before update on public.registro_comida
  for each row execute function privado.tocar_actualizado_en();
create trigger item_registro_comida_actualizado_en before update on public.item_registro_comida
  for each row execute function privado.tocar_actualizado_en();
create trigger registro_agua_actualizado_en before update on public.registro_agua
  for each row execute function privado.tocar_actualizado_en();

-- -----------------------------------------------------------------------------
-- 3. Qué alimento y qué receta puede usar cada socio (D4)
--    Un alimento global o el alimento personal del mismo socio en la misma cadena, no borrado;
--    una receta del mismo socio en la misma cadena, no borrada.
-- -----------------------------------------------------------------------------
create function privado.alimento_permitido(p_alimento uuid, p_usuario uuid, p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.alimento a
     where a.id = p_alimento and a.borrado_en is null
       and (a.ambito = 'global' or (a.usuario_id = p_usuario and a.gimnasio_id = p_gimnasio)));
$$;

create function privado.receta_permitida(p_receta uuid, p_usuario uuid, p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.receta r
     where r.id = p_receta and r.borrado_en is null and r.usuario_id = p_usuario and r.gimnasio_id = p_gimnasio);
$$;

-- -----------------------------------------------------------------------------
-- 4. Totales de la receta (D6): suma de ingredientes dividida por las porciones.
-- -----------------------------------------------------------------------------
create function privado.calcular_totales_receta() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_gramos numeric; v_kcal numeric; v_prot numeric; v_carb numeric; v_gras numeric;
begin
  -- Porciones fuera de rango: lo rechaza el check de la tabla.
  if new.porciones is null or new.porciones < 1 then
    return new;
  end if;
  select coalesce(sum(i.gramos), 0),
         coalesce(sum(a.kcal_100g * i.gramos / 100), 0),
         coalesce(sum(a.proteinas_100g * i.gramos / 100), 0),
         coalesce(sum(a.carbohidratos_100g * i.gramos / 100), 0),
         coalesce(sum(a.grasas_100g * i.gramos / 100), 0)
    into v_gramos, v_kcal, v_prot, v_carb, v_gras
    from public.ingrediente_receta i
    join public.alimento a on a.id = i.alimento_id
   where i.receta_id = new.id;
  new.gramos_porcion := round(v_gramos / new.porciones, 1);
  new.kcal_porcion := round(v_kcal / new.porciones, 1);
  new.proteinas_porcion_g := round(v_prot / new.porciones, 1);
  new.carbohidratos_porcion_g := round(v_carb / new.porciones, 1);
  new.grasas_porcion_g := round(v_gras / new.porciones, 1);
  return new;
end;
$$;

-- Al cambiar las porciones (o al pedir el recálculo desde los ingredientes) se recalculan los
-- totales. Los valores que mande el teléfono en esas columnas se ignoran.
create trigger receta_totales before insert or update on public.receta
  for each row execute function privado.calcular_totales_receta();

create function privado.validar_ingrediente_receta() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_receta public.receta;
begin
  select * into v_receta from public.receta r where r.id = new.receta_id;
  if tg_op = 'INSERT' or new.alimento_id <> old.alimento_id or new.receta_id <> old.receta_id then
    perform privado.exigir(privado.alimento_permitido(new.alimento_id, v_receta.usuario_id, v_receta.gimnasio_id),
                           'ALIMENTO_NO_PERMITIDO');
  end if;
  if tg_op = 'INSERT' or new.receta_id <> old.receta_id then
    perform privado.exigir(
      (select count(*) from public.ingrediente_receta i where i.receta_id = new.receta_id and i.id <> new.id) < 50,
      'DATOS_INVALIDOS');
  end if;
  return new;
end;
$$;
create trigger ingrediente_receta_validar before insert or update on public.ingrediente_receta
  for each row execute function privado.validar_ingrediente_receta();

-- Después de cada cambio de ingredientes, tocar la receta dispara receta_totales.
create function privado.recalcular_receta_por_ingrediente() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    update public.receta set porciones = porciones where id = old.receta_id;
  end if;
  if tg_op in ('INSERT', 'UPDATE') and (tg_op = 'INSERT' or new.receta_id <> old.receta_id) then
    update public.receta set porciones = porciones where id = new.receta_id;
  end if;
  return null;
end;
$$;
create trigger ingrediente_receta_recalcular after insert or update or delete on public.ingrediente_receta
  for each row execute function privado.recalcular_receta_por_ingrediente();

-- -----------------------------------------------------------------------------
-- 5. Snapshot de valores del ítem (D3, RN-NU-06)
--    Con alimento o receta, la base calcula gramos, nombre y valores, e ignora lo que mande el
--    teléfono. Solo recalcula si cambian alimento, receta, porción, cantidad o gramos; corregir
--    el alimento o la receta después no toca lo guardado.
--    Sin alimento ni receta (carga rápida, IA): nombre y kcal obligatorios, macros 0 si faltan.
-- -----------------------------------------------------------------------------
create function privado.calcular_item_comida() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_registro public.registro_comida;
  v_alimento public.alimento;
  v_receta public.receta;
  v_porcion_g numeric;
  v_factor numeric;
begin
  if tg_op = 'UPDATE'
     and (new.alimento_id, new.receta_id, new.porcion_id, new.cantidad_porciones, new.gramos, new.registro_id)
         is not distinct from
         (old.alimento_id, old.receta_id, old.porcion_id, old.cantidad_porciones, old.gramos, old.registro_id) then
    if new.alimento_id is not null or new.receta_id is not null then
      new.nombre := old.nombre;
      new.kcal := old.kcal;
      new.proteinas_g := old.proteinas_g;
      new.carbohidratos_g := old.carbohidratos_g;
      new.grasas_g := old.grasas_g;
    end if;
    return new;
  end if;

  select * into v_registro from public.registro_comida r where r.id = new.registro_id;

  if tg_op = 'INSERT' or new.registro_id <> old.registro_id then
    perform privado.exigir(
      (select count(*) from public.item_registro_comida i where i.registro_id = new.registro_id and i.id <> new.id) < 50,
      'DATOS_INVALIDOS');
  end if;

  if new.alimento_id is not null then
    if tg_op = 'INSERT' or new.alimento_id is distinct from old.alimento_id then
      perform privado.exigir(privado.alimento_permitido(new.alimento_id, v_registro.usuario_id, v_registro.gimnasio_id),
                             'ALIMENTO_NO_PERMITIDO');
    end if;
    select * into v_alimento from public.alimento a where a.id = new.alimento_id;
    if new.porcion_id is not null then
      select p.gramos into v_porcion_g from public.porcion_alimento p
       where p.id = new.porcion_id and p.alimento_id = new.alimento_id;
      perform privado.exigir(v_porcion_g is not null, 'PORCION_NO_PERMITIDA');
      perform privado.exigir(new.cantidad_porciones is not null, 'DATOS_INVALIDOS');
      new.gramos := round(new.cantidad_porciones * v_porcion_g, 1);
    end if;
    perform privado.exigir(new.gramos is not null, 'DATOS_INVALIDOS');
    v_factor := new.gramos / 100;
    new.nombre := v_alimento.nombre;
    new.kcal := round(v_alimento.kcal_100g * v_factor, 1);
    new.proteinas_g := round(v_alimento.proteinas_100g * v_factor, 1);
    new.carbohidratos_g := round(v_alimento.carbohidratos_100g * v_factor, 1);
    new.grasas_g := round(v_alimento.grasas_100g * v_factor, 1);
  elsif new.receta_id is not null then
    if tg_op = 'INSERT' or new.receta_id is distinct from old.receta_id then
      perform privado.exigir(privado.receta_permitida(new.receta_id, v_registro.usuario_id, v_registro.gimnasio_id),
                             'RECETA_NO_PERMITIDA');
    end if;
    perform privado.exigir(new.cantidad_porciones is not null, 'DATOS_INVALIDOS');
    select * into v_receta from public.receta r where r.id = new.receta_id;
    new.nombre := v_receta.nombre;
    new.gramos := round(new.cantidad_porciones * v_receta.gramos_porcion, 1);
    new.kcal := round(new.cantidad_porciones * v_receta.kcal_porcion, 1);
    new.proteinas_g := round(new.cantidad_porciones * v_receta.proteinas_porcion_g, 1);
    new.carbohidratos_g := round(new.cantidad_porciones * v_receta.carbohidratos_porcion_g, 1);
    new.grasas_g := round(new.cantidad_porciones * v_receta.grasas_porcion_g, 1);
  else
    perform privado.exigir(new.nombre is not null and new.kcal is not null, 'DATOS_INVALIDOS');
    new.proteinas_g := coalesce(new.proteinas_g, 0);
    new.carbohidratos_g := coalesce(new.carbohidratos_g, 0);
    new.grasas_g := coalesce(new.grasas_g, 0);
  end if;
  return new;
end;
$$;
create trigger item_registro_comida_calcular before insert or update on public.item_registro_comida
  for each row execute function privado.calcular_item_comida();

-- -----------------------------------------------------------------------------
-- 6. Comidas guardadas (D7): arreglo de 1 a 50 ítems con una de tres formas:
--    { alimentoId, gramos } | { alimentoId, porcionId, cantidadPorciones } | { recetaId, cantidadPorciones }
-- -----------------------------------------------------------------------------
create function privado.numero_en_rango(p_valor jsonb, p_maximo numeric) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_typeof(p_valor) = 'number' and (p_valor #>> '{}')::numeric > 0 and (p_valor #>> '{}')::numeric <= p_maximo;
$$;

create function privado.es_uuid(p_valor jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_typeof(p_valor) = 'string'
     and (p_valor #>> '{}') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
$$;

create function privado.validar_comida_guardada() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_item jsonb;
  v_claves text[];
begin
  perform privado.exigir(
    jsonb_typeof(new.items) = 'array' and jsonb_array_length(new.items) between 1 and 50, 'DATOS_INVALIDOS');
  for v_item in select value from jsonb_array_elements(new.items) loop
    perform privado.exigir(jsonb_typeof(v_item) = 'object', 'DATOS_INVALIDOS');
    v_claves := array(select k from jsonb_object_keys(v_item) as k order by k);
    if v_claves = array['alimentoId', 'gramos'] then
      perform privado.exigir(privado.es_uuid(v_item -> 'alimentoId') and privado.numero_en_rango(v_item -> 'gramos', 5000),
                             'DATOS_INVALIDOS');
    elsif v_claves = array['alimentoId', 'cantidadPorciones', 'porcionId'] then
      perform privado.exigir(privado.es_uuid(v_item -> 'alimentoId') and privado.es_uuid(v_item -> 'porcionId')
                             and privado.numero_en_rango(v_item -> 'cantidadPorciones', 100), 'DATOS_INVALIDOS');
      perform privado.exigir(exists (select 1 from public.porcion_alimento p
                                      where p.id = (v_item ->> 'porcionId')::uuid
                                        and p.alimento_id = (v_item ->> 'alimentoId')::uuid),
                             'PORCION_NO_PERMITIDA');
    elsif v_claves = array['cantidadPorciones', 'recetaId'] then
      perform privado.exigir(privado.es_uuid(v_item -> 'recetaId')
                             and privado.numero_en_rango(v_item -> 'cantidadPorciones', 100), 'DATOS_INVALIDOS');
      perform privado.exigir(privado.receta_permitida((v_item ->> 'recetaId')::uuid, new.usuario_id, new.gimnasio_id),
                             'RECETA_NO_PERMITIDA');
      continue;
    else
      perform privado.exigir(false, 'DATOS_INVALIDOS');
    end if;
    perform privado.exigir(privado.alimento_permitido((v_item ->> 'alimentoId')::uuid, new.usuario_id, new.gimnasio_id),
                           'ALIMENTO_NO_PERMITIDO');
  end loop;
  return new;
end;
$$;
create trigger comida_guardada_validar before insert or update of items on public.comida_guardada
  for each row execute function privado.validar_comida_guardada();

revoke all on function
  privado.alimento_permitido(uuid, uuid, uuid), privado.receta_permitida(uuid, uuid, uuid),
  privado.calcular_totales_receta(), privado.validar_ingrediente_receta(),
  privado.recalcular_receta_por_ingrediente(), privado.calcular_item_comida(),
  privado.numero_en_rango(jsonb, numeric), privado.es_uuid(jsonb), privado.validar_comida_guardada()
from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 7. RLS activado en todas las tablas nuevas (regla dura 1). Sin grants hasta la sección 8.
-- -----------------------------------------------------------------------------
alter table public.meta_nutricional enable row level security;
alter table public.meta_nutricional force row level security;
alter table public.alimento enable row level security;
alter table public.alimento force row level security;
alter table public.porcion_alimento enable row level security;
alter table public.porcion_alimento force row level security;
alter table public.receta enable row level security;
alter table public.receta force row level security;
alter table public.ingrediente_receta enable row level security;
alter table public.ingrediente_receta force row level security;
alter table public.comida_guardada enable row level security;
alter table public.comida_guardada force row level security;
alter table public.registro_comida enable row level security;
alter table public.registro_comida force row level security;
alter table public.item_registro_comida enable row level security;
alter table public.item_registro_comida force row level security;
alter table public.registro_agua enable row level security;
alter table public.registro_agua force row level security;

revoke all on public.meta_nutricional, public.alimento, public.porcion_alimento, public.receta,
  public.ingrediente_receta, public.comida_guardada, public.registro_comida, public.item_registro_comida,
  public.registro_agua from anon, authenticated;

-- -----------------------------------------------------------------------------
-- 8. Quién ve y escribe cada cosa (D4)
--    Titular: lo suyo, con membresía de socio activa en la cadena y el consentimiento
--    `registro_nutricional` vigente; escribe además solo con la cadena activa.
--    Retirar el consentimiento corta el acceso en la consulta siguiente, sin borrar nada.
--    Entrenador, admin de sede, jefe, superadmin y profesional: ninguna política les da filas
--    personales de nutrición (RN-GI-04). Las del profesional y el entrenador llegan en F2 (C-33).
--    Catálogo global: lo lee cualquiera con sesión; lo escribe el superadmin.
-- -----------------------------------------------------------------------------
create function privado.puede_ver_nutricion(p_usuario uuid, p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_usuario = (select auth.uid())
     and privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[])
     and privado.tiene_consentimiento(p_usuario, p_gimnasio, 'registro_nutricional');
$$;

create function privado.puede_escribir_nutricion(p_usuario uuid, p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select privado.gimnasio_activo(p_gimnasio) and privado.puede_ver_nutricion(p_usuario, p_gimnasio);
$$;

-- Alimentos: global para todos (escribe el superadmin); personal como el resto de los datos.
create function privado.puede_ver_alimento_fila(p_ambito public.ambito_alimento, p_usuario uuid, p_gimnasio uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select p_ambito = 'global' or privado.puede_ver_nutricion(p_usuario, p_gimnasio);
$$;

create function privado.puede_escribir_alimento_fila(p_ambito public.ambito_alimento, p_usuario uuid, p_gimnasio uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select case p_ambito
    when 'global' then privado.es_superadmin()
    else privado.puede_escribir_nutricion(p_usuario, p_gimnasio)
  end;
$$;

-- Las tablas hijas deciden por su padre.
create function privado.puede_ver_alimento(p_alimento uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select privado.puede_ver_alimento_fila(a.ambito, a.usuario_id, a.gimnasio_id)
                     from public.alimento a where a.id = p_alimento), false);
$$;

create function privado.puede_escribir_alimento(p_alimento uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select privado.puede_escribir_alimento_fila(a.ambito, a.usuario_id, a.gimnasio_id)
                     from public.alimento a where a.id = p_alimento), false);
$$;

create function privado.puede_ver_receta(p_receta uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select privado.puede_ver_nutricion(r.usuario_id, r.gimnasio_id)
                     from public.receta r where r.id = p_receta), false);
$$;

create function privado.puede_escribir_receta(p_receta uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select privado.puede_escribir_nutricion(r.usuario_id, r.gimnasio_id)
                     from public.receta r where r.id = p_receta), false);
$$;

create function privado.puede_ver_registro_comida(p_registro uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select privado.puede_ver_nutricion(r.usuario_id, r.gimnasio_id)
                     from public.registro_comida r where r.id = p_registro), false);
$$;

create function privado.puede_escribir_registro_comida(p_registro uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select privado.puede_escribir_nutricion(r.usuario_id, r.gimnasio_id)
                     from public.registro_comida r where r.id = p_registro), false);
$$;

revoke all on function
  privado.puede_ver_nutricion(uuid, uuid), privado.puede_escribir_nutricion(uuid, uuid),
  privado.puede_ver_alimento_fila(public.ambito_alimento, uuid, uuid),
  privado.puede_escribir_alimento_fila(public.ambito_alimento, uuid, uuid),
  privado.puede_ver_alimento(uuid), privado.puede_escribir_alimento(uuid),
  privado.puede_ver_receta(uuid), privado.puede_escribir_receta(uuid),
  privado.puede_ver_registro_comida(uuid), privado.puede_escribir_registro_comida(uuid)
from public, anon;
grant execute on function
  privado.puede_ver_nutricion(uuid, uuid), privado.puede_escribir_nutricion(uuid, uuid),
  privado.puede_ver_alimento_fila(public.ambito_alimento, uuid, uuid),
  privado.puede_escribir_alimento_fila(public.ambito_alimento, uuid, uuid),
  privado.puede_ver_alimento(uuid), privado.puede_escribir_alimento(uuid),
  privado.puede_ver_receta(uuid), privado.puede_escribir_receta(uuid),
  privado.puede_ver_registro_comida(uuid), privado.puede_escribir_registro_comida(uuid)
to authenticated;

-- Tablas personales con dueño y cadena.
create policy meta_nutricional_select on public.meta_nutricional for select to authenticated
  using (privado.puede_ver_nutricion(usuario_id, gimnasio_id));
create policy meta_nutricional_insert on public.meta_nutricional for insert to authenticated
  with check (origen <> 'profesional' and privado.puede_escribir_nutricion(usuario_id, gimnasio_id));
create policy meta_nutricional_update on public.meta_nutricional for update to authenticated
  using (privado.puede_escribir_nutricion(usuario_id, gimnasio_id))
  with check (origen <> 'profesional' and privado.puede_escribir_nutricion(usuario_id, gimnasio_id));
create policy meta_nutricional_delete on public.meta_nutricional for delete to authenticated
  using (privado.puede_escribir_nutricion(usuario_id, gimnasio_id));

create policy receta_select on public.receta for select to authenticated
  using (privado.puede_ver_nutricion(usuario_id, gimnasio_id));
create policy receta_insert on public.receta for insert to authenticated
  with check (privado.puede_escribir_nutricion(usuario_id, gimnasio_id));
create policy receta_update on public.receta for update to authenticated
  using (privado.puede_escribir_nutricion(usuario_id, gimnasio_id))
  with check (privado.puede_escribir_nutricion(usuario_id, gimnasio_id));

create policy comida_guardada_select on public.comida_guardada for select to authenticated
  using (privado.puede_ver_nutricion(usuario_id, gimnasio_id));
create policy comida_guardada_insert on public.comida_guardada for insert to authenticated
  with check (privado.puede_escribir_nutricion(usuario_id, gimnasio_id));
create policy comida_guardada_update on public.comida_guardada for update to authenticated
  using (privado.puede_escribir_nutricion(usuario_id, gimnasio_id))
  with check (privado.puede_escribir_nutricion(usuario_id, gimnasio_id));
create policy comida_guardada_delete on public.comida_guardada for delete to authenticated
  using (privado.puede_escribir_nutricion(usuario_id, gimnasio_id));

create policy registro_comida_select on public.registro_comida for select to authenticated
  using (privado.puede_ver_nutricion(usuario_id, gimnasio_id));
create policy registro_comida_insert on public.registro_comida for insert to authenticated
  with check (privado.puede_escribir_nutricion(usuario_id, gimnasio_id));
create policy registro_comida_update on public.registro_comida for update to authenticated
  using (privado.puede_escribir_nutricion(usuario_id, gimnasio_id))
  with check (privado.puede_escribir_nutricion(usuario_id, gimnasio_id));

create policy registro_agua_select on public.registro_agua for select to authenticated
  using (privado.puede_ver_nutricion(usuario_id, gimnasio_id));
create policy registro_agua_insert on public.registro_agua for insert to authenticated
  with check (privado.puede_escribir_nutricion(usuario_id, gimnasio_id));
create policy registro_agua_update on public.registro_agua for update to authenticated
  using (privado.puede_escribir_nutricion(usuario_id, gimnasio_id))
  with check (privado.puede_escribir_nutricion(usuario_id, gimnasio_id));
create policy registro_agua_delete on public.registro_agua for delete to authenticated
  using (privado.puede_escribir_nutricion(usuario_id, gimnasio_id));

-- Alimentos (global o personal).
create policy alimento_select on public.alimento for select to authenticated
  using (privado.puede_ver_alimento_fila(ambito, usuario_id, gimnasio_id));
create policy alimento_insert on public.alimento for insert to authenticated
  with check (privado.puede_escribir_alimento_fila(ambito, usuario_id, gimnasio_id));
create policy alimento_update on public.alimento for update to authenticated
  using (privado.puede_escribir_alimento_fila(ambito, usuario_id, gimnasio_id))
  with check (privado.puede_escribir_alimento_fila(ambito, usuario_id, gimnasio_id));

-- Tablas hijas.
create policy porcion_alimento_select on public.porcion_alimento for select to authenticated
  using (privado.puede_ver_alimento(alimento_id));
create policy porcion_alimento_insert on public.porcion_alimento for insert to authenticated
  with check (privado.puede_escribir_alimento(alimento_id));
create policy porcion_alimento_update on public.porcion_alimento for update to authenticated
  using (privado.puede_escribir_alimento(alimento_id))
  with check (privado.puede_escribir_alimento(alimento_id));
create policy porcion_alimento_delete on public.porcion_alimento for delete to authenticated
  using (privado.puede_escribir_alimento(alimento_id));

create policy ingrediente_receta_select on public.ingrediente_receta for select to authenticated
  using (privado.puede_ver_receta(receta_id));
create policy ingrediente_receta_insert on public.ingrediente_receta for insert to authenticated
  with check (privado.puede_escribir_receta(receta_id));
create policy ingrediente_receta_update on public.ingrediente_receta for update to authenticated
  using (privado.puede_escribir_receta(receta_id))
  with check (privado.puede_escribir_receta(receta_id));
create policy ingrediente_receta_delete on public.ingrediente_receta for delete to authenticated
  using (privado.puede_escribir_receta(receta_id));

-- Los ítems de IA los crea el servicio de análisis de fotos (C-27), no el teléfono.
create policy item_registro_comida_select on public.item_registro_comida for select to authenticated
  using (privado.puede_ver_registro_comida(registro_id));
create policy item_registro_comida_insert on public.item_registro_comida for insert to authenticated
  with check (origen <> 'ia' and privado.puede_escribir_registro_comida(registro_id));
create policy item_registro_comida_update on public.item_registro_comida for update to authenticated
  using (privado.puede_escribir_registro_comida(registro_id))
  with check (privado.puede_escribir_registro_comida(registro_id));
create policy item_registro_comida_delete on public.item_registro_comida for delete to authenticated
  using (privado.puede_escribir_registro_comida(registro_id));

-- Grants por columna: titular y cadena solo al crear; totales y snapshot calculados por la base;
-- sin delete donde hay borrado lógico (alimento, receta, registro_comida).
grant select, delete on public.meta_nutricional to authenticated;
grant insert (id, usuario_id, gimnasio_id, vigente_desde, tipo_dia, kcal, proteinas_g, carbohidratos_g, grasas_g,
              agua_ml, objetivo, origen, parametros)
  on public.meta_nutricional to authenticated;
grant update (vigente_desde, tipo_dia, kcal, proteinas_g, carbohidratos_g, grasas_g, agua_ml, objetivo, origen, parametros)
  on public.meta_nutricional to authenticated;

grant select on public.alimento to authenticated;
grant insert (id, ambito, usuario_id, gimnasio_id, nombre, marca, categoria, kcal_100g, proteinas_100g,
              carbohidratos_100g, grasas_100g, fibra_100g, azucares_100g, sodio_mg_100g, fuente, fuente_ref,
              codigo_barras, verificado)
  on public.alimento to authenticated;
grant update (nombre, marca, categoria, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fibra_100g,
              azucares_100g, sodio_mg_100g, fuente_ref, codigo_barras, verificado, borrado_en)
  on public.alimento to authenticated;

grant select, delete on public.porcion_alimento to authenticated;
grant insert (id, alimento_id, nombre, gramos) on public.porcion_alimento to authenticated;
grant update (nombre, gramos) on public.porcion_alimento to authenticated;

grant select on public.receta to authenticated;
grant insert (id, usuario_id, gimnasio_id, nombre, porciones) on public.receta to authenticated;
grant update (nombre, porciones, borrado_en) on public.receta to authenticated;

grant select, delete on public.ingrediente_receta to authenticated;
grant insert (id, receta_id, alimento_id, gramos) on public.ingrediente_receta to authenticated;
grant update (alimento_id, gramos) on public.ingrediente_receta to authenticated;

grant select, delete on public.comida_guardada to authenticated;
grant insert (id, usuario_id, gimnasio_id, nombre, items) on public.comida_guardada to authenticated;
grant update (nombre, items) on public.comida_guardada to authenticated;

grant select on public.registro_comida to authenticated;
grant insert (id, usuario_id, gimnasio_id, fecha_local, momento, momento_nombre, hora_local, nota)
  on public.registro_comida to authenticated;
grant update (fecha_local, momento, momento_nombre, hora_local, nota, borrado_en)
  on public.registro_comida to authenticated;

grant select, delete on public.item_registro_comida to authenticated;
grant insert (id, registro_id, alimento_id, receta_id, porcion_id, cantidad_porciones, gramos, origen,
              nombre, kcal, proteinas_g, carbohidratos_g, grasas_g)
  on public.item_registro_comida to authenticated;
grant update (alimento_id, receta_id, porcion_id, cantidad_porciones, gramos, origen,
              nombre, kcal, proteinas_g, carbohidratos_g, grasas_g)
  on public.item_registro_comida to authenticated;

grant select, delete on public.registro_agua to authenticated;
grant insert (id, usuario_id, gimnasio_id, fecha_local, ml) on public.registro_agua to authenticated;
grant update (fecha_local, ml) on public.registro_agua to authenticated;

-- -----------------------------------------------------------------------------
-- 9. Metas: déficit bloqueado para menores (RN-NU-08, D5) y autor de la edición.
--    Vale en la base, también para funciones del servidor. La autorización del tutor no lo
--    habilita; en F1 no hay ninguna habilitación (la del profesional llega con C-33, acá mismo).
--    Sin fecha de nacimiento en la cadena tampoco se permite.
-- -----------------------------------------------------------------------------
create function privado.validar_meta_nutricional() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_nacimiento date;
begin
  if tg_op = 'UPDATE' then
    new.editada_por := coalesce((select auth.uid()), new.editada_por);
  end if;

  if new.objetivo = 'bajar_grasa'
     and (tg_op = 'INSERT'
          or (old.objetivo, old.usuario_id, old.gimnasio_id) is distinct from ('bajar_grasa', new.usuario_id, new.gimnasio_id)) then
    select pc.fecha_nacimiento into v_nacimiento
      from public.perfil_cadena pc
     where pc.usuario_id = new.usuario_id and pc.gimnasio_id = new.gimnasio_id;
    perform privado.exigir(v_nacimiento is not null, 'FALTA_FECHA_NACIMIENTO');
    perform privado.exigir(extract(year from age(current_date, v_nacimiento)) >= 18, 'OBJETIVO_NO_PERMITIDO_MENOR');
  end if;
  return new;
end;
$$;
revoke all on function privado.validar_meta_nutricional() from public, anon, authenticated;

create trigger meta_nutricional_validar before insert or update on public.meta_nutricional
  for each row execute function privado.validar_meta_nutricional();
