-- =============================================================================
-- C-15 (mobile-offline-sqlite-outbox), design D11: "Anterior" desde el servidor.
-- Para cada ejercicio que el socio entrenó en la cadena, las series de la última sesión terminada
-- y no borrada que lo incluyó (RN-EN-02, RN-EN-03). La usa el teléfono para llenar su caché al abrir
-- la app con conexión (teléfono nuevo, reinstalación o entrenos hechos en otro dispositivo).
--
-- Mismo criterio que la caché del teléfono: solo series completadas, sin calentamientos ni borradas,
-- renumeradas en orden. security invoker: además del filtro por auth.uid(), aplica el RLS de C-14.
-- =============================================================================

create function public.ultimas_series_por_ejercicio(p_gimnasio uuid)
returns table (ejercicio_id uuid, entrenamiento_id uuid, inicio timestamptz, series jsonb)
language sql stable security invoker set search_path = '' as $$
  select distinct on (d.ejercicio_id)
         d.ejercicio_id, e.id, e.inicio, v.series
    from public.entrenamiento e
    join public.ejercicio_de_entrenamiento d on d.entrenamiento_id = e.id
    cross join lateral (
      select jsonb_agg(jsonb_build_object(
               'numero', s.n, 'tipoSerie', s.tipo_serie, 'pesoKg', s.peso_kg, 'reps', s.reps,
               'duracionS', s.duracion_s, 'distanciaM', s.distancia_m, 'rpe', s.rpe, 'rir', s.rir)
             order by s.n) as series
        from (select r.*, row_number() over (order by r.numero, r.id) as n
                from public.serie_registrada r
               where r.ejercicio_entrenamiento_id = d.id
                 and r.completada
                 and r.borrada_en is null
                 and r.tipo_serie <> 'calentamiento') s
    ) v
   where e.usuario_id = (select auth.uid())
     and e.gimnasio_id = p_gimnasio
     and e.borrado_en is null
     and e.fin is not null
     and v.series is not null
   order by d.ejercicio_id, e.inicio desc, d.orden;
$$;

revoke all on function public.ultimas_series_por_ejercicio(uuid) from public, anon;
grant execute on function public.ultimas_series_por_ejercicio(uuid) to authenticated;
