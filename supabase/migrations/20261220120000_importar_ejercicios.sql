-- =============================================================================
-- C-10 seed-biblioteca-ejercicios (BAJO, plan aprobado por el usuario el 2026-12-08)
--   D3  carga idempotente de la biblioteca global de ejercicios y de las plantillas generales,
--       por clave y solo para la service role. No revive lo que dio de baja el superadmin, no toca la
--       foto ni cambia el tipo de un ejercicio existente (el historial de series depende de él).
-- Diseño: openspec/changes/c-10-seed-biblioteca-ejercicios/design.md
-- =============================================================================

-- p_ejercicios: [{ clave, nombre, equipamiento, musculoPrimario, musculosSecundarios[], tipo,
--                  instrucciones, erroresComunes }]
-- Devuelve: { insertados, actualizados, sinCambios, omitidos: [clave], tipoDistinto: [clave] }
create function public.importar_ejercicios(p_ejercicios jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_item jsonb;
  v_clave text;
  v_secundarios public.musculo[];
  v_actual public.ejercicio;
  v_filas integer;
  v_insertados integer := 0;
  v_actualizados integer := 0;
  v_sin_cambios integer := 0;
  v_omitidos jsonb := '[]';
  v_tipo_distinto jsonb := '[]';
begin
  if p_ejercicios is null or jsonb_typeof(p_ejercicios) <> 'array' then
    raise exception 'LOTE_INVALIDO' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_ejercicios) > 500 then
    raise exception 'LOTE_DEMASIADO_GRANDE' using errcode = 'P0001';
  end if;
  if (select count(distinct x ->> 'clave') <> count(*) from jsonb_array_elements(p_ejercicios) x) then
    raise exception 'CLAVE_REPETIDA' using errcode = 'P0001';
  end if;

  for v_item in select value from jsonb_array_elements(p_ejercicios) loop
    v_clave := v_item ->> 'clave';
    v_secundarios := coalesce(
      array(select jsonb_array_elements_text(coalesce(v_item -> 'musculosSecundarios', '[]')))::public.musculo[], '{}');

    select * into v_actual from public.ejercicio e where e.clave = v_clave;

    if v_actual.id is null then
      insert into public.ejercicio (ambito, clave, nombre, equipamiento, musculo_primario, musculos_secundarios,
                                    tipo, instrucciones, errores_comunes)
      values ('global', v_clave, v_item ->> 'nombre', (v_item ->> 'equipamiento')::public.equipamiento,
              (v_item ->> 'musculoPrimario')::public.musculo, v_secundarios,
              (v_item ->> 'tipo')::public.tipo_ejercicio, v_item ->> 'instrucciones', v_item ->> 'erroresComunes');
      v_insertados := v_insertados + 1;
      continue;
    end if;

    -- Dado de baja por el superadmin: queda como está.
    if v_actual.borrado_en is not null then
      v_omitidos := v_omitidos || to_jsonb(v_clave);
      continue;
    end if;

    -- El tipo no cambia: se informa para que lo decida una persona.
    if v_actual.tipo is distinct from (v_item ->> 'tipo')::public.tipo_ejercicio then
      v_tipo_distinto := v_tipo_distinto || to_jsonb(v_clave);
    end if;

    -- `media_path`, `tipo` y `borrado_en` no se tocan.
    update public.ejercicio e
       set nombre = v_item ->> 'nombre',
           equipamiento = (v_item ->> 'equipamiento')::public.equipamiento,
           musculo_primario = (v_item ->> 'musculoPrimario')::public.musculo,
           musculos_secundarios = v_secundarios,
           instrucciones = v_item ->> 'instrucciones',
           errores_comunes = v_item ->> 'erroresComunes'
     where e.id = v_actual.id
       and (e.nombre, e.equipamiento, e.musculo_primario, e.musculos_secundarios, e.instrucciones, e.errores_comunes)
           is distinct from
           (v_item ->> 'nombre', (v_item ->> 'equipamiento')::public.equipamiento,
            (v_item ->> 'musculoPrimario')::public.musculo, v_secundarios,
            v_item ->> 'instrucciones', v_item ->> 'erroresComunes');
    get diagnostics v_filas = row_count;
    if v_filas > 0 then
      v_actualizados := v_actualizados + 1;
    else
      v_sin_cambios := v_sin_cambios + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'insertados', v_insertados, 'actualizados', v_actualizados, 'sinCambios', v_sin_cambios,
    'omitidos', v_omitidos, 'tipoDistinto', v_tipo_distinto);
end;
$$;

-- p_plantillas: [{ clave, nombre, notas?, orden, ejercicios: [{ clave, orden, grupoSuperserie?, seriesObjetivo?,
--                  pesoObjetivoKg?, repsObjetivo?, repsMin?, repsMax?, duracionObjetivoS?, distanciaObjetivoM?,
--                  descansoS?, notas? }] }]
-- Devuelve: { insertadas, actualizadas, sinCambios, omitidas: [clave] }
create function public.importar_plantillas(p_plantillas jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_item jsonb;
  v_clave text;
  v_rutina public.rutina;
  v_faltante text;
  v_pedido jsonb;
  v_guardado jsonb;
  v_filas integer;
  v_cambio boolean;
  v_nueva boolean;
  v_insertadas integer := 0;
  v_actualizadas integer := 0;
  v_sin_cambios integer := 0;
  v_omitidas jsonb := '[]';
begin
  if p_plantillas is null or jsonb_typeof(p_plantillas) <> 'array' then
    raise exception 'LOTE_INVALIDO' using errcode = 'P0001';
  end if;
  if (select count(distinct x ->> 'clave') <> count(*) from jsonb_array_elements(p_plantillas) x) then
    raise exception 'CLAVE_REPETIDA' using errcode = 'P0001';
  end if;

  for v_item in select value from jsonb_array_elements(p_plantillas) loop
    v_clave := v_item ->> 'clave';

    -- Cada ejercicio tiene que estar en la biblioteca global y no estar dado de baja.
    select x ->> 'clave' into v_faltante
      from jsonb_array_elements(coalesce(v_item -> 'ejercicios', '[]')) x
     where not exists (select 1 from public.ejercicio e
                        where e.clave = x ->> 'clave' and e.ambito = 'global' and e.borrado_en is null)
     limit 1;
    if v_faltante is not null then
      raise exception 'EJERCICIO_INEXISTENTE: %', v_faltante using errcode = 'P0001';
    end if;

    -- Los ejercicios pedidos, con el mismo formato que los guardados, para comparar.
    select coalesce(jsonb_agg(jsonb_build_object(
             'ejercicio', e.id, 'orden', (x ->> 'orden')::integer,
             'grupo', (x ->> 'grupoSuperserie')::smallint, 'series', (x ->> 'seriesObjetivo')::smallint,
             'peso', (x ->> 'pesoObjetivoKg')::numeric(6, 2), 'reps', (x ->> 'repsObjetivo')::smallint,
             'repsMin', (x ->> 'repsMin')::smallint, 'repsMax', (x ->> 'repsMax')::smallint,
             'duracion', (x ->> 'duracionObjetivoS')::integer, 'distancia', (x ->> 'distanciaObjetivoM')::numeric(9, 2),
             'descanso', (x ->> 'descansoS')::smallint, 'notas', x ->> 'notas')
           order by (x ->> 'orden')::integer, n), '[]')
      into v_pedido
      from jsonb_array_elements(coalesce(v_item -> 'ejercicios', '[]')) with ordinality as t(x, n)
      join public.ejercicio e on e.clave = x ->> 'clave';

    select * into v_rutina from public.rutina r where r.clave = v_clave;

    if v_rutina.id is null then
      insert into public.rutina (propietario, clave, nombre, notas, es_plantilla, orden)
      values ('plataforma', v_clave, v_item ->> 'nombre', v_item ->> 'notas', true, (v_item ->> 'orden')::integer)
      returning * into v_rutina;
      v_nueva := true;
      v_cambio := true;
    elsif v_rutina.borrado_en is not null then
      -- Dada de baja por el superadmin: queda como está.
      v_omitidas := v_omitidas || to_jsonb(v_clave);
      continue;
    else
      update public.rutina r
         set nombre = v_item ->> 'nombre', notas = v_item ->> 'notas', orden = (v_item ->> 'orden')::integer
       where r.id = v_rutina.id
         and (r.nombre, r.notas, r.orden) is distinct from
             (v_item ->> 'nombre', v_item ->> 'notas', (v_item ->> 'orden')::integer);
      get diagnostics v_filas = row_count;
      v_nueva := false;
      v_cambio := v_filas > 0;
    end if;

    select coalesce(jsonb_agg(jsonb_build_object(
             'ejercicio', d.ejercicio_id, 'orden', d.orden, 'grupo', d.grupo_superserie, 'series', d.series_objetivo,
             'peso', d.peso_objetivo_kg, 'reps', d.reps_objetivo, 'repsMin', d.reps_min, 'repsMax', d.reps_max,
             'duracion', d.duracion_objetivo_s, 'distancia', d.distancia_objetivo_m, 'descanso', d.descanso_s,
             'notas', d.notas)
           order by d.orden, d.creado_en, d.id), '[]')
      into v_guardado
      from public.ejercicio_de_rutina d where d.rutina_id = v_rutina.id;

    -- Ninguna tabla apunta a ejercicio_de_rutina y las copias de los socios son rutinas aparte:
    -- reemplazar las filas de la plantilla no cambia nada más.
    if v_guardado is distinct from v_pedido then
      delete from public.ejercicio_de_rutina d where d.rutina_id = v_rutina.id;
      insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, orden, grupo_superserie, series_objetivo,
                                              peso_objetivo_kg, reps_objetivo, reps_min, reps_max,
                                              duracion_objetivo_s, distancia_objetivo_m, descanso_s, notas)
      select v_rutina.id, (p ->> 'ejercicio')::uuid, (p ->> 'orden')::integer, (p ->> 'grupo')::smallint,
             (p ->> 'series')::smallint, (p ->> 'peso')::numeric, (p ->> 'reps')::smallint,
             (p ->> 'repsMin')::smallint, (p ->> 'repsMax')::smallint, (p ->> 'duracion')::integer,
             (p ->> 'distancia')::numeric, (p ->> 'descanso')::smallint, p ->> 'notas'
        from jsonb_array_elements(v_pedido) p;
      v_cambio := true;
    end if;

    if v_nueva then
      v_insertadas := v_insertadas + 1;
    elsif v_cambio then
      v_actualizadas := v_actualizadas + 1;
    else
      v_sin_cambios := v_sin_cambios + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'insertadas', v_insertadas, 'actualizadas', v_actualizadas, 'sinCambios', v_sin_cambios, 'omitidas', v_omitidas);
end;
$$;

revoke all on function public.importar_ejercicios(jsonb), public.importar_plantillas(jsonb) from public, anon, authenticated;
grant execute on function public.importar_ejercicios(jsonb), public.importar_plantillas(jsonb) to service_role;
