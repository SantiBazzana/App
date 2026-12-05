-- =============================================================================
-- C-18 (mobile-progreso-estadisticas), design D2: historial propio para el progreso.
--
-- Dos lecturas de solo lectura para la app del socio. security invoker: además del filtro por
-- auth.uid() y la cadena pedida, pasan por el RLS de C-14 (mismo patrón que
-- ultimas_series_por_ejercicio). Solo cuentan series completadas, no borradas y que no son de
-- calentamiento (RN-EN-05), de entrenamientos terminados y no borrados.
--
-- Acá no se agrega ninguna fórmula de dominio: el volumen sale de entrenamiento.volumen_kg (calculado
-- por el servidor en C-14) y lo demás son sumas y conteos. Las métricas por sesión (1RM, mejor serie)
-- las calcula el teléfono con packages/shared sobre las series crudas.
-- =============================================================================

create function public.entrenamientos_para_progreso(p_gimnasio uuid)
returns table (
  id uuid,
  titulo text,
  inicio timestamptz,
  fin timestamptz,
  duracion_s integer,
  volumen_kg numeric,
  reps bigint,
  series bigint,
  ejercicios jsonb
)
language sql stable security invoker set search_path = '' as $$
  select e.id, e.titulo, e.inicio, e.fin, e.duracion_s, e.volumen_kg,
         coalesce(sum(x.reps), 0)::bigint,
         coalesce(sum(x.series), 0)::bigint,
         coalesce(jsonb_agg(jsonb_build_object('ejercicioId', x.ejercicio_id, 'series', x.series) order by x.orden)
                    filter (where x.series > 0), '[]'::jsonb)
    from public.entrenamiento e
    left join lateral (
      select d.ejercicio_id, d.orden,
             count(s.id) as series,
             coalesce(sum(s.reps), 0) as reps
        from public.ejercicio_de_entrenamiento d
        left join public.serie_registrada s
          on s.ejercicio_entrenamiento_id = d.id
         and s.completada
         and s.borrada_en is null
         and s.tipo_serie <> 'calentamiento'
       where d.entrenamiento_id = e.id
       group by d.id, d.ejercicio_id, d.orden
    ) x on true
   where e.usuario_id = (select auth.uid())
     and e.gimnasio_id = p_gimnasio
     and e.borrado_en is null
     and e.fin is not null
   group by e.id
   order by e.inicio;
$$;

create function public.series_de_ejercicio(p_gimnasio uuid, p_ejercicio uuid)
returns table (
  entrenamiento_id uuid,
  inicio timestamptz,
  tipo_ejercicio public.tipo_ejercicio,
  peso_corporal_kg numeric,
  series jsonb
)
language sql stable security invoker set search_path = '' as $$
  select e.id, e.inicio, j.tipo, e.peso_corporal_kg, v.series
    from public.entrenamiento e
    join public.ejercicio_de_entrenamiento d on d.entrenamiento_id = e.id
    join public.ejercicio j on j.id = d.ejercicio_id
    cross join lateral (
      select jsonb_agg(jsonb_build_object(
               'tipoSerie', s.tipo_serie, 'pesoKg', s.peso_kg, 'reps', s.reps,
               'duracionS', s.duracion_s, 'distanciaM', s.distancia_m)
             order by s.numero, s.id) as series
        from public.serie_registrada s
       where s.ejercicio_entrenamiento_id = d.id
         and s.completada
         and s.borrada_en is null
         and s.tipo_serie <> 'calentamiento'
    ) v
   where e.usuario_id = (select auth.uid())
     and e.gimnasio_id = p_gimnasio
     and d.ejercicio_id = p_ejercicio
     and e.borrado_en is null
     and e.fin is not null
     and v.series is not null
   order by e.inicio, d.orden;
$$;

revoke all on function public.entrenamientos_para_progreso(uuid) from public, anon;
grant execute on function public.entrenamientos_para_progreso(uuid) to authenticated;
revoke all on function public.series_de_ejercicio(uuid, uuid) from public, anon;
grant execute on function public.series_de_ejercicio(uuid, uuid) to authenticated;
