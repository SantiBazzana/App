-- =============================================================================
-- C-22 — Guardado de los objetivos nutricionales desde la app (design D4).
--
-- Una función que guarda en una sola transacción la configuración de metas de un día
-- (una meta "todos" o el par entreno/descanso) y los datos de perfil del cuestionario.
-- Lo guardado ese mismo día se reemplaza; lo de días anteriores queda como historial.
--
-- security invoker: corre con los permisos del socio. Pasa por el RLS de `meta_nutricional`
-- (titular, socio de la cadena, consentimiento vigente; C-20), por el de `perfil_cadena`
-- (C-51) y por el trigger que bloquea "bajar grasa" a menores. No salta ningún control.
-- =============================================================================

create function public.guardar_metas_nutricionales(
  p_gimnasio uuid,
  p_fecha_local date,
  p_config jsonb,
  p_perfil jsonb default '{}'::jsonb
) returns void
language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_usuario uuid := (select auth.uid());
  v_metas jsonb := p_config -> 'metas';
  v_tipos text[];
begin
  perform privado.exigir(v_usuario is not null, 'SIN_SESION');
  -- Socio de la cadena, cadena activa y consentimiento vigente (mismo criterio que el RLS).
  perform privado.exigir(privado.puede_escribir_nutricion(v_usuario, p_gimnasio), 'SIN_ACCESO_NUTRICION');
  -- La fecha la manda el teléfono (fecha local); se tolera un día por la zona horaria.
  perform privado.exigir(p_fecha_local between current_date - 1 and current_date + 1, 'FECHA_INVALIDA');
  -- En F1 el socio guarda metas calculadas o manuales; nunca de un profesional.
  perform privado.exigir(p_config ->> 'origen' in ('calculada', 'manual'), 'DATOS_INVALIDOS');
  perform privado.exigir(jsonb_typeof(v_metas) = 'array', 'DATOS_INVALIDOS');
  select array_agg(m ->> 'tipoDia' order by m ->> 'tipoDia') into v_tipos
    from jsonb_array_elements(v_metas) as m;
  perform privado.exigir(v_tipos = array['todos'] or v_tipos = array['descanso', 'entreno'], 'DATOS_INVALIDOS');

  -- Perfil: sexo y altura se actualizan; la fecha de nacimiento solo se carga si faltaba (design D6).
  update public.perfil_cadena as pc
     set sexo = coalesce((p_perfil ->> 'sexo')::public.sexo, pc.sexo),
         altura_cm = coalesce((p_perfil ->> 'alturaCm')::numeric, pc.altura_cm),
         fecha_nacimiento = coalesce(pc.fecha_nacimiento, (p_perfil ->> 'fechaNacimiento')::date)
   where pc.usuario_id = v_usuario
     and pc.gimnasio_id = p_gimnasio;

  delete from public.meta_nutricional
   where usuario_id = v_usuario
     and gimnasio_id = p_gimnasio
     and vigente_desde = p_fecha_local;

  insert into public.meta_nutricional (usuario_id, gimnasio_id, vigente_desde, tipo_dia, kcal, proteinas_g,
                                       carbohidratos_g, grasas_g, agua_ml, objetivo, origen, parametros)
  select v_usuario, p_gimnasio, p_fecha_local,
         (m ->> 'tipoDia')::public.tipo_dia,
         (m ->> 'kcal')::integer,
         (m ->> 'proteinasG')::numeric,
         (m ->> 'carbohidratosG')::numeric,
         (m ->> 'grasasG')::numeric,
         (m ->> 'aguaMl')::integer,
         (p_config ->> 'objetivo')::public.objetivo_nutricional,
         (p_config ->> 'origen')::public.origen_meta,
         p_config -> 'parametros'
    from jsonb_array_elements(v_metas) as m;
end;
$$;

revoke all on function public.guardar_metas_nutricionales(uuid, date, jsonb, jsonb) from public, anon;
grant execute on function public.guardar_metas_nutricionales(uuid, date, jsonb, jsonb) to authenticated;
