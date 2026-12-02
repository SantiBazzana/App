-- C-13 mobile-rutinas: guardar una rutina completa del socio y leer las rutinas de la app con
-- el nombre del entrenador (design.md D4 y D10).

-- -----------------------------------------------------------------------------
-- 1. Nombre visible del entrenador (D10)
--    Nombre y la inicial del apellido ("Elena E."), tal como figura en esa cadena.
--    Solo para miembros activos de la cadena y solo de quien es o fue entrenador ahí.
-- -----------------------------------------------------------------------------
create function privado.nombre_de_entrenador(p_entrenador uuid, p_gimnasio uuid) returns text
language sql stable security definer set search_path = '' as $$
  select btrim(pc.nombre)
         || coalesce(' ' || upper(left(nullif(btrim(pc.apellido), ''), 1)) || '.', '')
    from public.perfil_cadena pc
   where pc.usuario_id = p_entrenador
     and pc.gimnasio_id = p_gimnasio
     and nullif(btrim(pc.nombre), '') is not null
     and (select auth.uid()) is not null
     and privado.es_miembro(p_gimnasio)
     and exists (select 1 from public.membresia m
                  where m.usuario_id = p_entrenador and m.gimnasio_id = p_gimnasio and m.rol = 'entrenador');
$$;

revoke all on function privado.nombre_de_entrenador(uuid, uuid) from public, anon;
grant execute on function privado.nombre_de_entrenador(uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Rutinas de la app (D10)
--    security invoker: la RLS de C-12 decide qué rutinas y qué ejercicios se ven.
-- -----------------------------------------------------------------------------
create function public.rutinas_de_la_app(p_gimnasio uuid)
returns table (
  id uuid,
  propietario public.propietario_rutina,
  gimnasio_id uuid,
  autor_id uuid,
  autor_nombre text,
  es_plantilla boolean,
  carpeta_id uuid,
  nombre text,
  notas text,
  orden integer,
  origen_rutina_id uuid,
  asignada boolean,
  asignada_en timestamptz,
  cantidad_ejercicios integer,
  resumen text[],
  actualizado_en timestamptz
)
language sql stable security invoker set search_path = '' as $$
  select r.id, r.propietario, r.gimnasio_id, r.usuario_id,
         case when r.propietario = 'entrenador' then privado.nombre_de_entrenador(r.usuario_id, r.gimnasio_id) end,
         r.es_plantilla, r.carpeta_id, r.nombre, r.notas, r.orden, r.origen_rutina_id,
         a.asignada_en is not null, a.asignada_en,
         coalesce(d.cantidad, 0), coalesce(d.resumen, '{}'::text[]),
         r.actualizado_en
    from public.rutina r
    left join lateral (
      select max(x.asignada_en) as asignada_en
        from public.asignacion_rutina x
       where x.rutina_id = r.id and x.socio_id = (select auth.uid()) and x.activa
    ) a on true
    left join lateral (
      select count(*)::integer as cantidad,
             (array_agg(e.nombre order by dr.orden, dr.id))[1:2] as resumen
        from public.ejercicio_de_rutina dr
        join public.ejercicio e on e.id = dr.ejercicio_id
       where dr.rutina_id = r.id
    ) d on true
   where r.borrado_en is null
     and (r.gimnasio_id = p_gimnasio or r.propietario = 'plataforma')
   order by r.orden, r.creado_en, r.id;
$$;

revoke all on function public.rutinas_de_la_app(uuid) from public, anon;
grant execute on function public.rutinas_de_la_app(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 3. Guardar la rutina completa (D4)
--    security invoker: valen la RLS y los triggers de C-12 (ejercicio permitido, tope de 50).
--    Una sola llamada: si algo falla, la transacción no deja cambios a medias.
-- -----------------------------------------------------------------------------
create function public.guardar_rutina(
  p_rutina uuid, p_gimnasio uuid, p_nombre text, p_notas text, p_ejercicios jsonb
) returns uuid
language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_ejercicios jsonb := coalesce(p_ejercicios, '[]'::jsonb);
  v_id uuid;
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[]), 'SIN_PERMISO');
  perform privado.exigir_cadena_activa(p_gimnasio);
  perform privado.exigir(jsonb_typeof(v_ejercicios) = 'array', 'DATOS_INVALIDOS');

  if p_rutina is null then
    insert into public.rutina (propietario, gimnasio_id, usuario_id, nombre, notas, es_plantilla)
    values ('socio', p_gimnasio, v_uid, btrim(p_nombre), nullif(btrim(p_notas), ''), false)
    returning public.rutina.id into v_id;
  else
    update public.rutina r
       set nombre = btrim(p_nombre), notas = nullif(btrim(p_notas), '')
     where r.id = p_rutina
       and r.propietario = 'socio'
       and r.usuario_id = v_uid
       and r.gimnasio_id = p_gimnasio
       and r.borrado_en is null
    returning r.id into v_id;
    perform privado.exigir(v_id is not null, 'RUTINA_INEXISTENTE');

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

revoke all on function public.guardar_rutina(uuid, uuid, text, text, jsonb) from public, anon;
grant execute on function public.guardar_rutina(uuid, uuid, text, text, jsonb) to authenticated;
