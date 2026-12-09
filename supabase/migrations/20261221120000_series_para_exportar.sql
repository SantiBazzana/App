-- =============================================================================
-- C-19 (exportar-historial-csv), design D1: series del historial propio para exportar en CSV.
--
-- Lectura de solo lectura para la app del socio. security invoker: además del filtro por
-- auth.uid() y la cadena pedida, pasa por el RLS de C-14 (mismo patrón que entrenamientos_para_progreso
-- de C-18). Una fila por serie completada y no borrada (incluido el calentamiento) de entrenamientos
-- terminados y no borrados. El nombre sale del ejercicio actual: un ejercicio dado de baja (borrado
-- lógico) sigue visible para su dueño, así que no hace falta security definer.
--
-- Acá no hay fórmulas de dominio: la conversión de unidades y el formato los hace el teléfono con
-- packages/shared (historialACsv).
-- =============================================================================

create function public.series_para_exportar(p_gimnasio uuid)
returns table (
  entrenamiento_id uuid,
  inicio timestamptz,
  titulo text,
  ejercicio_orden smallint,
  ejercicio_nombre text,
  tipo_ejercicio public.tipo_ejercicio,
  numero smallint,
  tipo_serie public.tipo_serie,
  peso_kg numeric,
  reps smallint,
  duracion_s integer,
  distancia_m numeric,
  rpe numeric,
  rir smallint
)
language sql stable security invoker set search_path = '' as $$
  select e.id, e.inicio, e.titulo, d.orden, j.nombre, j.tipo,
         s.numero, s.tipo_serie, s.peso_kg, s.reps, s.duracion_s, s.distancia_m, s.rpe, s.rir
    from public.entrenamiento e
    join public.ejercicio_de_entrenamiento d on d.entrenamiento_id = e.id
    join public.ejercicio j on j.id = d.ejercicio_id
    join public.serie_registrada s on s.ejercicio_entrenamiento_id = d.id
   where e.usuario_id = (select auth.uid())
     and e.gimnasio_id = p_gimnasio
     and e.borrado_en is null
     and e.fin is not null
     and s.completada
     and s.borrada_en is null
   order by e.inicio, e.id, d.orden, s.numero, s.id;
$$;

revoke all on function public.series_para_exportar(uuid) from public, anon;
grant execute on function public.series_para_exportar(uuid) to authenticated;
