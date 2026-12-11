-- =============================================================================
-- C-39 panel-plantillas-asignacion-rutinas
-- Guardar y borrar rutinas desde el panel, asignar una rutina o plantilla a varios socios
-- (todo o nada) y listar las asignaciones del alcance de un administrador.
-- Diseño: openspec/changes/c-39-panel-plantillas-asignacion-rutinas/design.md (D1 a D3).
-- Sin tablas nuevas: valen la RLS, los triggers y los permisos de C-12.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Nombre visible de una persona en una cadena (D2): nombre y la inicial del apellido.
--    Solo la usan las funciones de este archivo; no se expone a los clientes.
-- -----------------------------------------------------------------------------
create function privado.nombre_visible(p_usuario uuid, p_gimnasio uuid) returns text
language sql stable security definer set search_path = '' as $$
  select btrim(pc.nombre)
         || coalesce(' ' || upper(left(nullif(btrim(pc.apellido), ''), 1)) || '.', '')
    from public.perfil_cadena pc
   where pc.usuario_id = p_usuario
     and pc.gimnasio_id = p_gimnasio
     and nullif(btrim(pc.nombre), '') is not null;
$$;

revoke all on function privado.nombre_visible(uuid, uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. Guardar una rutina del panel (D1)
--    p_tipo: plantilla_gimnasio (jefe y admins de sede), plantilla_entrenador o para_asignar
--    (el entrenador). security invoker: la RLS y los triggers de C-12 validan permisos,
--    ejercicios permitidos y el tope de 50. El tipo de una rutina existente no cambia.
-- -----------------------------------------------------------------------------
create function public.guardar_rutina_panel(
  p_rutina uuid, p_gimnasio uuid, p_tipo text, p_nombre text, p_notas text, p_ejercicios jsonb
) returns uuid
language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_ejercicios jsonb := coalesce(p_ejercicios, '[]'::jsonb);
  v_propietario public.propietario_rutina;
  v_plantilla boolean;
  v_rutina public.rutina;
  v_id uuid;
begin
  perform privado.exigir(p_tipo in ('plantilla_gimnasio', 'plantilla_entrenador', 'para_asignar'), 'DATOS_INVALIDOS');
  v_propietario := case p_tipo when 'plantilla_gimnasio' then 'gimnasio' else 'entrenador' end;
  v_plantilla := p_tipo <> 'para_asignar';

  perform privado.exigir(case v_propietario
    when 'gimnasio' then privado.es_miembro(p_gimnasio, array['jefe_admin', 'admin_sede']::public.rol_membresia[])
    else privado.es_miembro(p_gimnasio, array['entrenador']::public.rol_membresia[])
  end, 'SIN_PERMISO');
  perform privado.exigir_cadena_activa(p_gimnasio);
  perform privado.exigir(jsonb_typeof(v_ejercicios) = 'array', 'DATOS_INVALIDOS');

  if p_rutina is null then
    insert into public.rutina (propietario, gimnasio_id, usuario_id, nombre, notas, es_plantilla)
    values (v_propietario, p_gimnasio, case v_propietario when 'entrenador' then v_uid end,
            btrim(p_nombre), nullif(btrim(p_notas), ''), v_plantilla)
    returning public.rutina.id into v_id;
  else
    -- La que la persona ve, de esa cadena y de ese tipo; ver no alcanza para editarla.
    select * into v_rutina from public.rutina r
     where r.id = p_rutina
       and r.gimnasio_id = p_gimnasio
       and r.propietario = v_propietario
       and r.es_plantilla = v_plantilla
       and r.borrado_en is null;
    perform privado.exigir(found, 'RUTINA_INEXISTENTE');
    perform privado.exigir(
      privado.puede_escribir_rutina_fila(v_rutina.propietario, v_rutina.gimnasio_id, v_rutina.usuario_id), 'SIN_PERMISO');

    update public.rutina r set nombre = btrim(p_nombre), notas = nullif(btrim(p_notas), '')
     where r.id = v_rutina.id;
    v_id := v_rutina.id;

    delete from public.ejercicio_de_rutina d where d.rutina_id = v_id;
  end if;

  insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, orden, grupo_superserie, series_objetivo,
    peso_objetivo_kg, reps_objetivo, reps_min, reps_max, duracion_objetivo_s, distancia_objetivo_m, descanso_s, notas)
  select v_id, x.ejercicio_id, t.n::integer, x.grupo_superserie, x.series_objetivo, x.peso_objetivo_kg,
         x.reps_objetivo, x.reps_min, x.reps_max, x.duracion_objetivo_s, x.distancia_objetivo_m, x.descanso_s,
         nullif(btrim(x.notas), '')
    from jsonb_array_elements(v_ejercicios) with ordinality as t(elemento, n)
   cross join lateral jsonb_to_record(t.elemento) as x(
      ejercicio_id uuid, grupo_superserie smallint, series_objetivo smallint, peso_objetivo_kg numeric,
      reps_objetivo smallint, reps_min smallint, reps_max smallint, duracion_objetivo_s integer,
      distancia_objetivo_m numeric, descanso_s smallint, notas text)
   order by t.n;

  return v_id;
end;
$$;

revoke all on function public.guardar_rutina_panel(uuid, uuid, text, text, text, jsonb) from public, anon;
grant execute on function public.guardar_rutina_panel(uuid, uuid, text, text, text, jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- 3. Asignar a varios socios (D1, D2). Todo o nada: cualquier error revierte la llamada entera.
--    Una plantilla (general, del gimnasio o de un entrenador de la cadena) se copia a una rutina
--    para asignar de quien asigna, una por socio, "<plantilla> · <nombre visible>". Una rutina
--    para asignar propia se asigna tal cual. security definer: lee plantillas y nombres que la
--    RLS no le muestra al entrenador, y los permisos se verifican acá mismo.
-- -----------------------------------------------------------------------------
create function public.asignar_rutina(p_rutina uuid, p_gimnasio uuid, p_socios uuid[])
returns table (socio_id uuid, rutina_id uuid, asignacion_id uuid)
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := privado.usuario_actual();
  v_socios uuid[] := array(select distinct s from unnest(p_socios) as s where s is not null);
  v_origen public.rutina;
  v_socio uuid;
  v_sufijo text;
  v_rutina uuid;
  v_asignacion uuid;
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio, array['entrenador']::public.rol_membresia[]), 'SIN_PERMISO');
  perform privado.exigir_cadena_activa(p_gimnasio);
  perform privado.exigir(coalesce(cardinality(v_socios), 0) between 1 and 50, 'DATOS_INVALIDOS');

  select * into v_origen from public.rutina r
   where r.id = p_rutina
     and r.borrado_en is null
     and (r.propietario = 'plataforma'
          or (r.gimnasio_id = p_gimnasio and (
                r.propietario = 'gimnasio'
                or (r.propietario = 'entrenador' and (r.es_plantilla or r.usuario_id = v_uid)))));
  perform privado.exigir(found, 'RUTINA_INEXISTENTE');

  -- Primero se valida a todos, así el error nombra al primer socio que no se puede asignar.
  foreach v_socio in array v_socios loop
    if not privado.es_entrenador_de(v_socio, p_gimnasio) then
      raise exception 'SOCIO_NO_ASIGNABLE' using errcode = 'P0001', detail = v_socio::text;
    end if;
    if exists (
      select 1 from public.asignacion_rutina a
        join public.rutina r on r.id = a.rutina_id
       where a.socio_id = v_socio
         and a.activa
         and a.entrenador_id = v_uid
         and r.borrado_en is null
         and (r.id = v_origen.id or (v_origen.es_plantilla and r.origen_rutina_id = v_origen.id))
    ) then
      raise exception 'YA_ASIGNADA' using errcode = 'P0001', detail = v_socio::text;
    end if;
  end loop;

  foreach v_socio in array v_socios loop
    if v_origen.es_plantilla then
      v_sufijo := ' · ' || coalesce(privado.nombre_visible(v_socio, p_gimnasio), 'Socio');
      insert into public.rutina (propietario, gimnasio_id, usuario_id, nombre, notas, es_plantilla, origen_rutina_id)
      values ('entrenador', p_gimnasio, v_uid,
              btrim(left(v_origen.nombre, 80 - length(v_sufijo))) || v_sufijo,
              v_origen.notas, false, v_origen.id)
      returning id into v_rutina;

      insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, orden, grupo_superserie, series_objetivo,
        peso_objetivo_kg, reps_objetivo, reps_min, reps_max, duracion_objetivo_s, distancia_objetivo_m, descanso_s, notas)
      select v_rutina, d.ejercicio_id, d.orden, d.grupo_superserie, d.series_objetivo, d.peso_objetivo_kg,
             d.reps_objetivo, d.reps_min, d.reps_max, d.duracion_objetivo_s, d.distancia_objetivo_m, d.descanso_s, d.notas
        from public.ejercicio_de_rutina d
        join public.ejercicio e on e.id = d.ejercicio_id
       where d.rutina_id = v_origen.id and e.borrado_en is null
       order by d.orden, d.id;
    else
      v_rutina := v_origen.id;
    end if;

    insert into public.asignacion_rutina (gimnasio_id, rutina_id, entrenador_id, socio_id)
    values (p_gimnasio, v_rutina, v_uid, v_socio)
    returning id into v_asignacion;

    socio_id := v_socio;
    rutina_id := v_rutina;
    asignacion_id := v_asignacion;
    return next;
  end loop;
end;
$$;

revoke all on function public.asignar_rutina(uuid, uuid, uuid[]) from public, anon;
grant execute on function public.asignar_rutina(uuid, uuid, uuid[]) to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Borrar una rutina del panel (D1): borrado lógico. Si es una rutina para asignar, en el
--    mismo paso se desactivan sus asignaciones (el trigger de C-12 pone desactivada_en).
--    security invoker: la RLS de C-12 decide qué ve y qué escribe cada uno.
-- -----------------------------------------------------------------------------
create function public.borrar_rutina_panel(p_rutina uuid) returns void
language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_rutina public.rutina;
begin
  perform privado.usuario_actual();
  select * into v_rutina from public.rutina r
   where r.id = p_rutina
     and r.propietario in ('gimnasio', 'entrenador')
     and r.borrado_en is null;
  perform privado.exigir(found, 'RUTINA_INEXISTENTE');
  perform privado.exigir(
    privado.puede_escribir_rutina_fila(v_rutina.propietario, v_rutina.gimnasio_id, v_rutina.usuario_id), 'SIN_PERMISO');
  perform privado.exigir_cadena_activa(v_rutina.gimnasio_id);

  if v_rutina.propietario = 'entrenador' and not v_rutina.es_plantilla then
    update public.asignacion_rutina a set activa = false where a.rutina_id = v_rutina.id and a.activa;
  end if;
  update public.rutina r set borrado_en = now() where r.id = v_rutina.id;
end;
$$;

revoke all on function public.borrar_rutina_panel(uuid) from public, anon;
grant execute on function public.borrar_rutina_panel(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 5. Asignaciones de la cadena para los administradores (D3). Solo lectura y solo activas.
--    El Jefe ve toda la cadena; el admin de sede, las de los socios de sus sedes.
--    Sin datos de entrenamientos, medidas ni alimentación (RN-GI-04).
-- -----------------------------------------------------------------------------
create function public.asignaciones_de_mi_alcance(
  p_gimnasio uuid, p_entrenador uuid default null, p_sede uuid default null
)
returns table (asignacion_id uuid, rutina_id uuid, rutina_nombre text, entrenador_id uuid, entrenador_nombre text,
               socio_id uuid, socio_nombre text, sedes jsonb, asignada_en timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_todo boolean;
begin
  perform privado.usuario_actual();
  perform privado.exigir(privado.gestiona_cadena(p_gimnasio), 'SIN_PERMISO');
  v_todo := privado.es_superadmin() or privado.es_miembro(p_gimnasio, array['jefe_admin']::public.rol_membresia[]);

  return query
    select a.id, a.rutina_id, r.nombre, a.entrenador_id,
           privado.nombre_visible(a.entrenador_id, p_gimnasio),
           a.socio_id, privado.nombre_visible(a.socio_id, p_gimnasio),
           coalesce((
             select jsonb_agg(jsonb_build_object('id', s.id, 'nombre', s.nombre) order by s.nombre)
               from public.membresia_sede ms join public.sede s on s.id = ms.sede_id
              where ms.membresia_id = m.id and ms.baja_en is null), '[]'::jsonb),
           a.asignada_en
      from public.asignacion_rutina a
      join public.rutina r on r.id = a.rutina_id
      join public.membresia m on m.usuario_id = a.socio_id and m.gimnasio_id = p_gimnasio and m.rol = 'socio'
     where a.gimnasio_id = p_gimnasio
       and a.activa
       and (p_entrenador is null or a.entrenador_id = p_entrenador)
       and (v_todo or exists (
             select 1 from public.membresia_sede ms
              where ms.membresia_id = m.id and ms.baja_en is null
                and privado.alcanza_sede(ms.sede_id, array['admin_sede']::public.rol_membresia[])))
       and (p_sede is null or exists (
             select 1 from public.membresia_sede ms
              where ms.membresia_id = m.id and ms.sede_id = p_sede and ms.baja_en is null))
     order by a.asignada_en desc, a.id;
end;
$$;

revoke all on function public.asignaciones_de_mi_alcance(uuid, uuid, uuid) from public, anon;
grant execute on function public.asignaciones_de_mi_alcance(uuid, uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 6. Rutinas del panel (D3): lo que la persona del staff ve, con cantidad de ejercicios, los
--    primeros nombres, el autor y las asignaciones activas. security invoker: la RLS de C-12
--    decide qué rutinas, ejercicios y asignaciones se ven. Nunca rutinas propias de socios, y las
--    rutinas para asignar solo de quien llama (la administración las ve en "Asignaciones").
-- -----------------------------------------------------------------------------
create function public.rutinas_del_panel(p_gimnasio uuid)
returns table (id uuid, propietario public.propietario_rutina, es_plantilla boolean, usuario_id uuid, nombre text,
               notas text, origen_nombre text, cantidad integer, primeros text[], autor text, asignadas integer,
               actualizado_en timestamptz)
language plpgsql stable security invoker set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := privado.usuario_actual();
begin
  perform privado.exigir(privado.es_superadmin()
    or privado.es_miembro(p_gimnasio, array['jefe_admin', 'admin_sede', 'entrenador']::public.rol_membresia[]), 'SIN_PERMISO');

  return query
    select r.id, r.propietario, r.es_plantilla, r.usuario_id, r.nombre, r.notas, o.nombre,
           (select count(*)::integer from public.ejercicio_de_rutina d where d.rutina_id = r.id),
           array(select e.nombre from public.ejercicio_de_rutina d join public.ejercicio e on e.id = d.ejercicio_id
                  where d.rutina_id = r.id order by d.orden, d.id limit 3),
           case when r.propietario = 'entrenador' then privado.nombre_de_entrenador(r.usuario_id, p_gimnasio) end,
           (select count(*)::integer from public.asignacion_rutina a where a.rutina_id = r.id and a.activa),
           r.actualizado_en
      from public.rutina r
      left join public.rutina o on o.id = r.origen_rutina_id
     where r.borrado_en is null
       and (r.propietario = 'plataforma'
            or (r.gimnasio_id = p_gimnasio and (
                  r.propietario = 'gimnasio'
                  or (r.propietario = 'entrenador' and (r.es_plantilla or r.usuario_id = v_uid)))))
     order by r.orden, r.nombre, r.id;
end;
$$;

revoke all on function public.rutinas_del_panel(uuid) from public, anon;
grant execute on function public.rutinas_del_panel(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 7. Asignaciones del entrenador (D3): las suyas en la cadena, activas e inactivas. security
--    definer: el nombre visible del socio se muestra aunque haya retirado el consentimiento.
-- -----------------------------------------------------------------------------
create function public.mis_asignaciones(p_gimnasio uuid)
returns table (asignacion_id uuid, rutina_id uuid, rutina_nombre text, socio_id uuid, socio_nombre text,
               activa boolean, asignada_en timestamptz, desactivada_en timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := privado.usuario_actual();
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio, array['entrenador']::public.rol_membresia[]), 'SIN_PERMISO');

  return query
    select a.id, a.rutina_id, r.nombre, a.socio_id, privado.nombre_visible(a.socio_id, p_gimnasio),
           a.activa, a.asignada_en, a.desactivada_en
      from public.asignacion_rutina a
      join public.rutina r on r.id = a.rutina_id
     where a.gimnasio_id = p_gimnasio
       and a.entrenador_id = v_uid
     order by a.activa desc, a.asignada_en desc, a.id;
end;
$$;

revoke all on function public.mis_asignaciones(uuid) from public, anon;
grant execute on function public.mis_asignaciones(uuid) to authenticated;
