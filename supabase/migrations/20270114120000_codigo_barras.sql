-- =============================================================================
-- C-45 codigo-barras-open-food-facts (MEDIO, aprobado por el usuario el 2026-12-15)
--   D2  código canónico de 8 o 13 dígitos (la base valida el formato; el dígito verificador lo valida
--       packages/shared, así no se duplica el cálculo)
--   D3  buscar_por_codigo_barras: propio, después global; suma la métrica del día
--   D4  guardar_alimento_open_food_facts (solo servidor): global sin verificar, idempotente por código
--   D6  tope de 30 consultas cada 10 minutos por socio, sin guardar el código
--   D7  métricas anónimas de escaneo
--   D8  códigos cargados por 3 socios o más que no están en la base global (solo superadmin)
-- Diseño: openspec/changes/c-45-codigo-barras-open-food-facts/design.md
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. El código en el alimento propio y en el global (D2, D10)
-- -----------------------------------------------------------------------------
-- Un solo alimento propio activo por socio, cadena y código.
create unique index alimento_codigo_propio_uk on public.alimento (usuario_id, gimnasio_id, codigo_barras)
  where ambito = 'personal' and codigo_barras is not null and borrado_en is null;

-- p_alimento: { id?, nombre, marca?, kcal100g, ..., porcion, codigoBarras? }. Sin la clave codigoBarras el
-- código no se toca; con null se quita.
create or replace function public.guardar_alimento_personal(p_gimnasio uuid, p_alimento jsonb)
returns uuid
language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_id uuid;
  v_nombre text := nullif(btrim(p_alimento ->> 'nombre'), '');
  v_porcion_nombre text := nullif(btrim(p_alimento #>> '{porcion,nombre}'), '');
  v_porcion uuid;
  v_codigo text := nullif(btrim(p_alimento ->> 'codigoBarras'), '');
  v_tiene_codigo boolean := coalesce(p_alimento ? 'codigoBarras', false);
  v_destino uuid;
begin
  perform privado.exigir(
    jsonb_typeof(p_alimento) = 'object' and v_nombre is not null and v_porcion_nombre is not null
    and jsonb_typeof(p_alimento #> '{porcion,gramos}') = 'number'
    and jsonb_typeof(p_alimento -> 'kcal100g') = 'number' and jsonb_typeof(p_alimento -> 'proteinas100g') = 'number'
    and jsonb_typeof(p_alimento -> 'carbohidratos100g') = 'number' and jsonb_typeof(p_alimento -> 'grasas100g') = 'number'
    and (p_alimento ->> 'id' is null or privado.es_uuid(p_alimento -> 'id'))
    and (v_codigo is null or v_codigo ~ '^([0-9]{8}|[0-9]{13})$'),
    'DATOS_INVALIDOS');

  begin
    -- C-45: un solo alimento propio activo por código; guardar otro con ese código edita el que ya estaba.
    v_destino := (p_alimento ->> 'id')::uuid;
    if v_destino is null and v_codigo is not null then
      select a.id into v_destino from public.alimento a
       where a.ambito = 'personal' and a.usuario_id = auth.uid() and a.gimnasio_id = p_gimnasio
         and a.codigo_barras = v_codigo and a.borrado_en is null;
    end if;

    if v_destino is null then
      insert into public.alimento (ambito, usuario_id, gimnasio_id, fuente, nombre, marca, kcal_100g, proteinas_100g,
                                   carbohidratos_100g, grasas_100g, fibra_100g, azucares_100g, sodio_mg_100g, codigo_barras)
      values ('personal', auth.uid(), p_gimnasio, 'usuario', v_nombre, nullif(btrim(p_alimento ->> 'marca'), ''),
              (p_alimento ->> 'kcal100g')::numeric, (p_alimento ->> 'proteinas100g')::numeric,
              (p_alimento ->> 'carbohidratos100g')::numeric, (p_alimento ->> 'grasas100g')::numeric,
              (p_alimento ->> 'fibra100g')::numeric, (p_alimento ->> 'azucares100g')::numeric,
              (p_alimento ->> 'sodioMg100g')::numeric, v_codigo)
      returning id into v_id;
    else
      update public.alimento a
         set nombre = v_nombre, marca = nullif(btrim(p_alimento ->> 'marca'), ''),
             kcal_100g = (p_alimento ->> 'kcal100g')::numeric, proteinas_100g = (p_alimento ->> 'proteinas100g')::numeric,
             carbohidratos_100g = (p_alimento ->> 'carbohidratos100g')::numeric,
             grasas_100g = (p_alimento ->> 'grasas100g')::numeric, fibra_100g = (p_alimento ->> 'fibra100g')::numeric,
             azucares_100g = (p_alimento ->> 'azucares100g')::numeric,
             sodio_mg_100g = (p_alimento ->> 'sodioMg100g')::numeric,
             codigo_barras = case when v_tiene_codigo then v_codigo else a.codigo_barras end
       where a.id = v_destino and a.ambito = 'personal' and a.usuario_id = auth.uid()
         and a.gimnasio_id = p_gimnasio and a.borrado_en is null
      returning a.id into v_id;
      perform privado.exigir(v_id is not null, 'ALIMENTO_NO_PERMITIDO');
    end if;

    -- Una porción de referencia por alimento propio: se edita en el lugar, porque los ítems del
    -- diario pueden apuntarla (su snapshot no cambia).
    select p.id into v_porcion from public.porcion_alimento p
     where p.alimento_id = v_id order by p.creado_en, p.id limit 1;
    if v_porcion is null then
      insert into public.porcion_alimento (alimento_id, nombre, gramos)
      values (v_id, v_porcion_nombre, (p_alimento #>> '{porcion,gramos}')::numeric);
    else
      update public.porcion_alimento
         set nombre = v_porcion_nombre, gramos = (p_alimento #>> '{porcion,gramos}')::numeric
       where id = v_porcion;
    end if;
  exception
    when unique_violation then
      raise exception 'CODIGO_REPETIDO' using errcode = 'P0001';
    when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then
      raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
  end;
  return v_id;
end;
$$;

-- p_datos: ... codigoBarras? (misma regla: sin la clave no se toca, con null se quita).
create or replace function public.admin_plataforma_guardar_alimento(p_id uuid, p_datos jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_nombre text;
  v_marca text;
  v_categoria public.categoria_alimento;
  v_kcal numeric;
  v_prot numeric;
  v_carb numeric;
  v_gras numeric;
  v_fibra numeric;
  v_azuc numeric;
  v_sodio numeric;
  v_codigo text;
  v_tiene_codigo boolean;
  v_sinonimos text[];
  v_porciones jsonb;
  v_porcion jsonb;
  v_porcion_nombre text;
  v_porcion_gramos numeric;
  v_nombres text[] := '{}';
  v_id uuid := p_id;
begin
  perform privado.exigir_superadmin();
  perform privado.exigir(p_datos is not null and jsonb_typeof(p_datos) = 'object', 'DATOS_INVALIDOS');
  begin
    v_nombre := btrim(coalesce(p_datos ->> 'nombre', ''));
    v_marca := nullif(btrim(coalesce(p_datos ->> 'marca', '')), '');
    v_categoria := (p_datos ->> 'categoria')::public.categoria_alimento;
    v_kcal := (p_datos ->> 'kcal')::numeric;
    v_prot := (p_datos ->> 'proteinas')::numeric;
    v_carb := (p_datos ->> 'carbohidratos')::numeric;
    v_gras := (p_datos ->> 'grasas')::numeric;
    v_fibra := (p_datos ->> 'fibra')::numeric;
    v_azuc := (p_datos ->> 'azucares')::numeric;
    v_sodio := (p_datos ->> 'sodioMg')::numeric;
    v_codigo := nullif(btrim(coalesce(p_datos ->> 'codigoBarras', '')), '');
    v_tiene_codigo := coalesce(p_datos ? 'codigoBarras', false);
    v_sinonimos := coalesce(array(select jsonb_array_elements_text(coalesce(p_datos -> 'sinonimos', '[]'))), '{}');
    v_porciones := coalesce(p_datos -> 'porciones', '[]'::jsonb);
  exception when invalid_text_representation or invalid_parameter_value or datatype_mismatch
              or numeric_value_out_of_range or null_value_not_allowed then
    raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
  end;
  perform privado.exigir(
    length(v_nombre) between 1 and 120
    and (v_marca is null or length(v_marca) <= 80)
    and v_categoria is not null
    and v_kcal between 0 and 900
    and v_prot between 0 and 100 and v_carb between 0 and 100 and v_gras between 0 and 100
    and (v_fibra is null or v_fibra between 0 and 100)
    and (v_azuc is null or v_azuc between 0 and 100)
    and (v_sodio is null or v_sodio between 0 and 100000)
    and (v_codigo is null or v_codigo ~ '^([0-9]{8}|[0-9]{13})$')
    and privado.sinonimos_validos(v_sinonimos)
    and jsonb_typeof(v_porciones) = 'array' and jsonb_array_length(v_porciones) <= 20,
    'DATOS_INVALIDOS');

  -- Las porciones se validan antes de escribir nada.
  for v_porcion in select value from jsonb_array_elements(v_porciones) loop
    begin
      v_porcion_nombre := btrim(coalesce(v_porcion ->> 'nombre', ''));
      v_porcion_gramos := (v_porcion ->> 'gramos')::numeric;
    exception when invalid_text_representation or numeric_value_out_of_range then
      raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
    end;
    perform privado.exigir(length(v_porcion_nombre) between 1 and 40
      and v_porcion_gramos > 0 and v_porcion_gramos <= 5000
      and not (privado.normalizar(v_porcion_nombre) = any (v_nombres)), 'DATOS_INVALIDOS');
    v_nombres := v_nombres || privado.normalizar(v_porcion_nombre);
  end loop;

  if p_id is null then
    insert into public.alimento (ambito, nombre, marca, categoria, sinonimos, kcal_100g, proteinas_100g,
                                 carbohidratos_100g, grasas_100g, fibra_100g, azucares_100g, sodio_mg_100g,
                                 fuente, verificado, editado_en_plataforma, codigo_barras)
    values ('global', v_nombre, v_marca, v_categoria, v_sinonimos, v_kcal, v_prot, v_carb, v_gras, v_fibra,
            v_azuc, v_sodio, 'plataforma', false, true, v_codigo)
    returning id into v_id;
  else
    perform 1 from public.alimento a
     where a.id = p_id and a.ambito = 'global' and a.borrado_en is null for update;
    perform privado.exigir(found, 'ALIMENTO_INEXISTENTE');
    update public.alimento
       set nombre = v_nombre, marca = v_marca, categoria = v_categoria, sinonimos = v_sinonimos,
           kcal_100g = v_kcal, proteinas_100g = v_prot, carbohidratos_100g = v_carb, grasas_100g = v_gras,
           fibra_100g = v_fibra, azucares_100g = v_azuc, sodio_mg_100g = v_sodio, editado_en_plataforma = true,
           codigo_barras = case when v_tiene_codigo then v_codigo else codigo_barras end
     where id = p_id;
  end if;

  -- Porciones por nombre sin acentos: se agregan o actualizan; las que ya no están se borran si nadie las usa.
  for v_porcion in select value from jsonb_array_elements(v_porciones) loop
    v_porcion_nombre := btrim(v_porcion ->> 'nombre');
    v_porcion_gramos := (v_porcion ->> 'gramos')::numeric;
    update public.porcion_alimento p set nombre = v_porcion_nombre, gramos = v_porcion_gramos
     where p.alimento_id = v_id and privado.normalizar(p.nombre) = privado.normalizar(v_porcion_nombre);
    if not found then
      insert into public.porcion_alimento (alimento_id, nombre, gramos) values (v_id, v_porcion_nombre, v_porcion_gramos);
    end if;
  end loop;
  delete from public.porcion_alimento p
   where p.alimento_id = v_id
     and not (privado.normalizar(p.nombre) = any (v_nombres))
     and not exists (select 1 from public.item_registro_comida i where i.porcion_id = p.id);

  perform privado.registrar_accion(case when p_id is null then 'crear_alimento_global' else 'editar_alimento_global' end,
    null, jsonb_build_object('alimentoId', v_id));
  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Tope y tablas (D6, D7)
-- -----------------------------------------------------------------------------
-- Deben valer lo mismo que TOPE_CONSULTAS_CODIGO_BARRAS y VENTANA_CONSULTAS_CODIGO_BARRAS_MINUTOS en
-- packages/shared (los comprueba un test).
create function privado.tope_consultas_codigo_barras() returns integer
language sql immutable set search_path = '' as $$ select 30 $$;
create function privado.ventana_consultas_codigo_barras() returns interval
language sql immutable set search_path = '' as $$ select interval '10 minutes' $$;
revoke all on function privado.tope_consultas_codigo_barras(), privado.ventana_consultas_codigo_barras() from public, anon;
grant execute on function privado.tope_consultas_codigo_barras(), privado.ventana_consultas_codigo_barras() to authenticated;

-- Cuántas veces consultó cada socio a Open Food Facts. No guarda el código ni el producto.
create table public.consulta_codigo_barras (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.perfil (id) on delete cascade,
  creado_en timestamptz not null default now()
);
create index consulta_codigo_barras_usuario_idx on public.consulta_codigo_barras (usuario_id, creado_en);
alter table public.consulta_codigo_barras enable row level security;
alter table public.consulta_codigo_barras force row level security;

-- Escaneos por día, origen y resultado. Sin socio, cadena ni código.
create table public.metrica_codigo_barras (
  fecha date not null default current_date,
  origen text not null check (origen in ('propio', 'base', 'open_food_facts')),
  resultado text not null check (resultado in ('completo', 'incompleto', 'no_encontrado')),
  cantidad bigint not null default 0 check (cantidad >= 0),
  primary key (fecha, origen, resultado)
);
alter table public.metrica_codigo_barras enable row level security;
alter table public.metrica_codigo_barras force row level security;
-- Sin políticas: ningún socio ni miembro de un gimnasio las lee; solo las RPC de abajo.

create function privado.sumar_metrica_codigo_barras(p_origen text, p_resultado text) returns void
language sql volatile security definer set search_path = '' as $$
  insert into public.metrica_codigo_barras (fecha, origen, resultado, cantidad)
  values (current_date, p_origen, p_resultado, 1)
  on conflict (fecha, origen, resultado) do update set cantidad = public.metrica_codigo_barras.cantidad + 1;
$$;
revoke all on function privado.sumar_metrica_codigo_barras(text, text) from public, anon, authenticated;

-- Para la Edge Function (service role): suma un escaneo resuelto en Open Food Facts.
create function public.registrar_metrica_codigo_barras(p_origen text, p_resultado text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir(p_origen in ('propio', 'base', 'open_food_facts')
    and p_resultado in ('completo', 'incompleto', 'no_encontrado'), 'DATOS_INVALIDOS');
  perform privado.sumar_metrica_codigo_barras(p_origen, p_resultado);
end;
$$;

-- Limpieza diaria del registro del tope: solo hace falta la última ventana.
create function privado.limpiar_consultas_codigo_barras() returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_borradas integer;
begin
  delete from public.consulta_codigo_barras where creado_en < now() - interval '1 day';
  get diagnostics v_borradas = row_count;
  return v_borradas;
end;
$$;
revoke all on function privado.limpiar_consultas_codigo_barras() from public, anon, authenticated;
select cron.schedule('limpiar-consultas-codigo-barras', '40 4 * * *', 'select privado.limpiar_consultas_codigo_barras()');

-- -----------------------------------------------------------------------------
-- 3. Buscar por código en la base (D3)
-- -----------------------------------------------------------------------------
-- Primero el alimento propio del socio en esa cadena; si no hay, el global (verificado antes). Es security
-- definer para sumar la métrica sin que el teléfono pueda inventarla; aplica las mismas condiciones que la
-- RLS de nutrición (socio activo de la cadena, con registro_nutricional vigente).
create function public.buscar_por_codigo_barras(p_gimnasio uuid, p_codigo text)
returns table (
  id uuid, nombre text, marca text, categoria public.categoria_alimento, ambito public.ambito_alimento,
  fuente public.fuente_alimento, verificado boolean, kcal_100g numeric, proteinas_100g numeric,
  carbohidratos_100g numeric, grasas_100g numeric, porciones jsonb, origen text
)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_codigo text := btrim(coalesce(p_codigo, ''));
  v_a public.alimento;
begin
  perform privado.exigir(v_uid is not null and privado.puede_escribir_nutricion(v_uid, p_gimnasio), 'SIN_PERMISO');
  perform privado.exigir(v_codigo ~ '^([0-9]{8}|[0-9]{13})$', 'CODIGO_INVALIDO');

  select a.* into v_a from public.alimento a
   where a.codigo_barras = v_codigo and a.borrado_en is null
     and ((a.ambito = 'personal' and a.usuario_id = v_uid and a.gimnasio_id = p_gimnasio) or a.ambito = 'global')
   order by (a.ambito = 'personal') desc, a.verificado desc, a.creado_en desc, a.id
   limit 1;
  if not found then
    return;
  end if;

  perform privado.sumar_metrica_codigo_barras(case when v_a.ambito = 'personal' then 'propio' else 'base' end, 'completo');
  id := v_a.id;
  nombre := v_a.nombre;
  marca := v_a.marca;
  categoria := v_a.categoria;
  ambito := v_a.ambito;
  fuente := v_a.fuente;
  verificado := v_a.verificado;
  kcal_100g := v_a.kcal_100g;
  proteinas_100g := v_a.proteinas_100g;
  carbohidratos_100g := v_a.carbohidratos_100g;
  grasas_100g := v_a.grasas_100g;
  porciones := coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nombre', p.nombre, 'gramos', p.gramos) order by p.gramos)
                           from public.porcion_alimento p where p.alimento_id = v_a.id), '[]');
  origen := case when v_a.ambito = 'personal' then 'propio' else 'base' end;
  return next;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. Solo servidor (service role): Edge Function buscar-codigo-barras (D4, D6)
-- -----------------------------------------------------------------------------
-- p_producto: { codigo, nombre, marca?, categoria, kcal100g, proteinas100g, carbohidratos100g, grasas100g,
--               fibra100g?, azucares100g?, sodioMg100g?, porcion?: { nombre, gramos } }
-- Idempotente por código. Devuelve el id (nuevo o el que ya estaba) o null si la superadministradora lo borró.
create function public.guardar_alimento_open_food_facts(p_producto jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_codigo text;
  v_nombre text;
  v_marca text;
  v_categoria public.categoria_alimento;
  v_kcal numeric;
  v_prot numeric;
  v_carb numeric;
  v_gras numeric;
  v_fibra numeric;
  v_azuc numeric;
  v_sodio numeric;
  v_porcion_nombre text;
  v_porcion_gramos numeric;
  v_id uuid;
  v_borrado timestamptz;
begin
  perform privado.exigir(p_producto is not null and jsonb_typeof(p_producto) = 'object', 'DATOS_INVALIDOS');
  begin
    v_codigo := p_producto ->> 'codigo';
    v_nombre := btrim(coalesce(p_producto ->> 'nombre', ''));
    v_marca := nullif(btrim(coalesce(p_producto ->> 'marca', '')), '');
    v_categoria := (p_producto ->> 'categoria')::public.categoria_alimento;
    v_kcal := (p_producto ->> 'kcal100g')::numeric;
    v_prot := (p_producto ->> 'proteinas100g')::numeric;
    v_carb := (p_producto ->> 'carbohidratos100g')::numeric;
    v_gras := (p_producto ->> 'grasas100g')::numeric;
    v_fibra := (p_producto ->> 'fibra100g')::numeric;
    v_azuc := (p_producto ->> 'azucares100g')::numeric;
    v_sodio := (p_producto ->> 'sodioMg100g')::numeric;
    v_porcion_nombre := nullif(btrim(coalesce(p_producto #>> '{porcion,nombre}', '')), '');
    v_porcion_gramos := (p_producto #>> '{porcion,gramos}')::numeric;
  exception when invalid_text_representation or invalid_parameter_value or datatype_mismatch
              or numeric_value_out_of_range or null_value_not_allowed then
    raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
  end;
  perform privado.exigir(
    v_codigo ~ '^([0-9]{8}|[0-9]{13})$'
    and length(v_nombre) between 1 and 120
    and (v_marca is null or length(v_marca) <= 80)
    and v_categoria is not null
    and v_kcal between 0 and 900
    and v_prot between 0 and 100 and v_carb between 0 and 100 and v_gras between 0 and 100
    and (v_fibra is null or v_fibra between 0 and 100)
    and (v_azuc is null or v_azuc between 0 and 100)
    and (v_sodio is null or v_sodio between 0 and 100000)
    and ((v_porcion_nombre is null and v_porcion_gramos is null)
         or (length(v_porcion_nombre) between 1 and 40 and v_porcion_gramos > 0 and v_porcion_gramos <= 5000)),
    'DATOS_INVALIDOS');

  perform pg_advisory_xact_lock(hashtextextended('open_food_facts|' || v_codigo, 0));
  select a.id, a.borrado_en into v_id, v_borrado from public.alimento a
   where a.fuente = 'open_food_facts' and a.fuente_ref = v_codigo;
  if found then
    return case when v_borrado is null then v_id else null end;
  end if;

  insert into public.alimento (ambito, nombre, marca, categoria, kcal_100g, proteinas_100g, carbohidratos_100g,
                               grasas_100g, fibra_100g, azucares_100g, sodio_mg_100g, fuente, fuente_ref,
                               codigo_barras, verificado)
  values ('global', v_nombre, v_marca, v_categoria, v_kcal, v_prot, v_carb, v_gras, v_fibra, v_azuc, v_sodio,
          'open_food_facts', v_codigo, v_codigo, false)
  returning id into v_id;
  if v_porcion_nombre is not null then
    insert into public.porcion_alimento (alimento_id, nombre, gramos) values (v_id, v_porcion_nombre, v_porcion_gramos);
  end if;
  return v_id;
end;
$$;

-- Registra una consulta a Open Food Facts del socio o la rechaza si pasó el tope. Chequea lo mismo que
-- reservar_analisis_ia: socio activo de la cadena, cadena activa y registro_nutricional vigente.
create function public.registrar_consulta_codigo_barras(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_consultas integer;
begin
  perform privado.exigir(
    p_usuario is not null
    and exists (select 1 from public.gimnasio g where g.id = p_gimnasio and g.estado = 'activo')
    and exists (select 1 from public.membresia m
                 where m.usuario_id = p_usuario and m.gimnasio_id = p_gimnasio
                   and m.rol = 'socio' and m.estado = 'activa')
    and privado.tiene_consentimiento(p_usuario, p_gimnasio, 'registro_nutricional'),
    'SIN_PERMISO');

  perform pg_advisory_xact_lock(hashtextextended('consulta_codigo_barras|' || p_usuario, 0));
  select count(*)::integer into v_consultas from public.consulta_codigo_barras c
   where c.usuario_id = p_usuario and c.creado_en > now() - privado.ventana_consultas_codigo_barras();
  perform privado.exigir(v_consultas < privado.tope_consultas_codigo_barras(), 'DEMASIADAS_CONSULTAS');
  insert into public.consulta_codigo_barras (usuario_id) values (p_usuario);
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Plataforma: métricas y códigos cargados por los socios (D7, D8)
-- -----------------------------------------------------------------------------
create function public.admin_plataforma_metricas_codigo_barras()
returns table (origen text, resultado text, cantidad bigint)
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  return query
  select m.origen, m.resultado, sum(m.cantidad)::bigint
    from public.metrica_codigo_barras m
   where m.fecha >= current_date - 29
   group by m.origen, m.resultado
   order by m.origen, m.resultado;
end;
$$;

-- Solo códigos que cargaron al menos 3 socios distintos y que no están en la base global. Nunca devuelve
-- quiénes los cargaron ni de qué cadena: nombre y marca más repetidos y la mediana de los valores.
create function public.admin_plataforma_codigos_pendientes()
returns table (codigo text, nombre text, marca text, kcal numeric, proteinas numeric, carbohidratos numeric,
               grasas numeric, socios bigint)
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  return query
  select a.codigo_barras,
         mode() within group (order by a.nombre),
         mode() within group (order by a.marca),
         round((percentile_cont(0.5) within group (order by a.kcal_100g))::numeric, 1),
         round((percentile_cont(0.5) within group (order by a.proteinas_100g))::numeric, 2),
         round((percentile_cont(0.5) within group (order by a.carbohidratos_100g))::numeric, 2),
         round((percentile_cont(0.5) within group (order by a.grasas_100g))::numeric, 2),
         count(distinct a.usuario_id)
    from public.alimento a
   where a.ambito = 'personal' and a.borrado_en is null and a.codigo_barras is not null
     and not exists (select 1 from public.alimento g
                      where g.ambito = 'global' and g.borrado_en is null and g.codigo_barras = a.codigo_barras)
   group by a.codigo_barras
  having count(distinct a.usuario_id) >= 3
   order by count(distinct a.usuario_id) desc, a.codigo_barras;
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. Permisos
-- -----------------------------------------------------------------------------
revoke all on function
  public.buscar_por_codigo_barras(uuid, text),
  public.admin_plataforma_metricas_codigo_barras(),
  public.admin_plataforma_codigos_pendientes()
  from public, anon;
grant execute on function
  public.buscar_por_codigo_barras(uuid, text),
  public.admin_plataforma_metricas_codigo_barras(),
  public.admin_plataforma_codigos_pendientes()
  to authenticated;

revoke all on function
  public.guardar_alimento_open_food_facts(jsonb),
  public.registrar_consulta_codigo_barras(uuid, uuid),
  public.registrar_metrica_codigo_barras(text, text)
  from public, anon, authenticated;
grant execute on function
  public.guardar_alimento_open_food_facts(jsonb),
  public.registrar_consulta_codigo_barras(uuid, uuid),
  public.registrar_metrica_codigo_barras(text, text)
  to service_role;
