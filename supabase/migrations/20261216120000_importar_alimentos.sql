-- =============================================================================
-- C-21 import-alimentos-argenfoods-usda (MEDIO, plan aprobado por el usuario el 2026-12-07)
--   D5  sinónimos del alimento, con índice para la búsqueda de C-23.
--   D4  carga en lote idempotente por (fuente, fuente_ref), solo para la service role: no toca
--       lo que decidió el superadmin (verificado, baja) y nunca borra porciones (el historial las usa).
-- Diseño: openspec/changes/c-21-import-alimentos-argenfoods-usda/design.md
-- =============================================================================

-- -----------------------------------------------------------------------------
-- D5: sinónimos
-- -----------------------------------------------------------------------------
create function privado.sinonimos_validos(p_sinonimos text[]) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select p_sinonimos is not null
     and coalesce(cardinality(p_sinonimos), 0) <= 10
     and not exists (select 1 from unnest(p_sinonimos) s where s is null or length(btrim(s)) not between 1 and 60);
$$;

-- Texto normalizado de los sinónimos, para el índice trigram (array_to_string no es immutable).
create function privado.texto_sinonimos(p_sinonimos text[]) returns text
language sql immutable parallel safe set search_path = '' as $$
  select privado.normalizar(array_to_string(p_sinonimos, ' '));
$$;

alter table public.alimento
  add column sinonimos text[] not null default '{}'
  constraint alimento_sinonimos_validos check (privado.sinonimos_validos(sinonimos));

create index alimento_sinonimos_trgm_idx on public.alimento
  using gin (privado.texto_sinonimos(sinonimos) extensions.gin_trgm_ops);

-- Las mismas reglas que el resto de las columnas del alimento (políticas de C-20).
grant insert (sinonimos), update (sinonimos) on public.alimento to authenticated;

-- -----------------------------------------------------------------------------
-- D4: carga en lote
-- -----------------------------------------------------------------------------
-- p_alimentos: [{ fuente, fuenteRef, nombre, categoria, sinonimos[], kcal, proteinas, carbohidratos,
--                 grasas, fibra?, azucares?, sodioMg?, porciones: [{ nombre, gramos }] }]
-- Devuelve: { insertados, actualizados, sinCambios, porcionesNuevas, porcionesActualizadas,
--             porcionesAusentes: [{ fuenteRef, porcion }] }
create function public.importar_alimentos(p_alimentos jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_item jsonb;
  v_porcion jsonb;
  v_fuente public.fuente_alimento;
  v_ref text;
  v_sinonimos text[];
  v_id uuid;
  v_porcion_id uuid;
  v_gramos numeric;
  v_filas integer;
  v_insertados integer := 0;
  v_actualizados integer := 0;
  v_sin_cambios integer := 0;
  v_porciones_nuevas integer := 0;
  v_porciones_actualizadas integer := 0;
  v_ausentes jsonb := '[]';
begin
  if p_alimentos is null or jsonb_typeof(p_alimentos) <> 'array' then
    raise exception 'LOTE_INVALIDO' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_alimentos) > 500 then
    raise exception 'LOTE_DEMASIADO_GRANDE' using errcode = 'P0001';
  end if;

  for v_item in select value from jsonb_array_elements(p_alimentos) loop
    -- Solo las fuentes del catálogo global que carga este importador (C-21: sin ARGENFOODS).
    if coalesce(v_item ->> 'fuente', '') not in ('usda', 'plataforma') then
      raise exception 'FUENTE_NO_PERMITIDA' using errcode = 'P0001';
    end if;
    v_fuente := (v_item ->> 'fuente')::public.fuente_alimento;
    v_ref := nullif(btrim(v_item ->> 'fuenteRef'), '');
    if v_ref is null then
      raise exception 'FALTA_REFERENCIA' using errcode = 'P0001';
    end if;
    v_sinonimos := coalesce(array(select jsonb_array_elements_text(coalesce(v_item -> 'sinonimos', '[]'))), '{}');

    select a.id into v_id from public.alimento a where a.fuente = v_fuente and a.fuente_ref = v_ref;

    if v_id is null then
      insert into public.alimento (ambito, nombre, categoria, sinonimos, kcal_100g, proteinas_100g,
                                   carbohidratos_100g, grasas_100g, fibra_100g, azucares_100g, sodio_mg_100g,
                                   fuente, fuente_ref, verificado)
      values ('global', v_item ->> 'nombre', (v_item ->> 'categoria')::public.categoria_alimento, v_sinonimos,
              (v_item ->> 'kcal')::numeric, (v_item ->> 'proteinas')::numeric, (v_item ->> 'carbohidratos')::numeric,
              (v_item ->> 'grasas')::numeric, (v_item ->> 'fibra')::numeric, (v_item ->> 'azucares')::numeric,
              (v_item ->> 'sodioMg')::numeric, v_fuente, v_ref, true)
      returning id into v_id;
      v_insertados := v_insertados + 1;
    else
      -- `verificado` y `borrado_en` son decisiones del superadmin: no se tocan.
      update public.alimento a
         set nombre = v_item ->> 'nombre',
             categoria = (v_item ->> 'categoria')::public.categoria_alimento,
             sinonimos = v_sinonimos,
             kcal_100g = (v_item ->> 'kcal')::numeric,
             proteinas_100g = (v_item ->> 'proteinas')::numeric,
             carbohidratos_100g = (v_item ->> 'carbohidratos')::numeric,
             grasas_100g = (v_item ->> 'grasas')::numeric,
             fibra_100g = (v_item ->> 'fibra')::numeric,
             azucares_100g = (v_item ->> 'azucares')::numeric,
             sodio_mg_100g = (v_item ->> 'sodioMg')::numeric
       where a.id = v_id
         and (a.nombre, a.categoria, a.sinonimos, a.kcal_100g, a.proteinas_100g, a.carbohidratos_100g,
              a.grasas_100g, a.fibra_100g, a.azucares_100g, a.sodio_mg_100g)
             is distinct from
             (v_item ->> 'nombre', (v_item ->> 'categoria')::public.categoria_alimento, v_sinonimos,
              (v_item ->> 'kcal')::numeric(5, 1), (v_item ->> 'proteinas')::numeric(5, 2),
              (v_item ->> 'carbohidratos')::numeric(5, 2), (v_item ->> 'grasas')::numeric(5, 2),
              (v_item ->> 'fibra')::numeric(5, 2), (v_item ->> 'azucares')::numeric(5, 2),
              (v_item ->> 'sodioMg')::numeric(8, 1));
      get diagnostics v_filas = row_count;
      if v_filas > 0 then
        v_actualizados := v_actualizados + 1;
      else
        v_sin_cambios := v_sin_cambios + 1;
      end if;
    end if;

    -- Porciones por nombre sin acentos: se agregan o se actualizan los gramos; nunca se borran.
    for v_porcion in select value from jsonb_array_elements(coalesce(v_item -> 'porciones', '[]')) loop
      v_gramos := (v_porcion ->> 'gramos')::numeric;
      select p.id into v_porcion_id from public.porcion_alimento p
       where p.alimento_id = v_id and privado.normalizar(p.nombre) = privado.normalizar(v_porcion ->> 'nombre');
      if v_porcion_id is null then
        insert into public.porcion_alimento (alimento_id, nombre, gramos)
        values (v_id, btrim(v_porcion ->> 'nombre'), v_gramos);
        v_porciones_nuevas := v_porciones_nuevas + 1;
      else
        update public.porcion_alimento p set gramos = v_gramos
         where p.id = v_porcion_id and p.gramos is distinct from v_gramos::numeric(6, 1);
        get diagnostics v_filas = row_count;
        v_porciones_actualizadas := v_porciones_actualizadas + v_filas;
      end if;
    end loop;

    v_ausentes := v_ausentes || coalesce((
      select jsonb_agg(jsonb_build_object('fuenteRef', v_ref, 'porcion', p.nombre) order by p.nombre)
        from public.porcion_alimento p
       where p.alimento_id = v_id
         and privado.normalizar(p.nombre) not in (
           select privado.normalizar(x ->> 'nombre')
             from jsonb_array_elements(coalesce(v_item -> 'porciones', '[]')) x)), '[]');
  end loop;

  return jsonb_build_object(
    'insertados', v_insertados, 'actualizados', v_actualizados, 'sinCambios', v_sin_cambios,
    'porcionesNuevas', v_porciones_nuevas, 'porcionesActualizadas', v_porciones_actualizadas,
    'porcionesAusentes', v_ausentes);
end;
$$;

revoke all on function public.importar_alimentos(jsonb) from public, anon, authenticated;
grant execute on function public.importar_alimentos(jsonb) to service_role;
revoke all on function privado.sinonimos_validos(text[]), privado.texto_sinonimos(text[]) from public, anon;
grant execute on function privado.sinonimos_validos(text[]), privado.texto_sinonimos(text[]) to authenticated, service_role;
