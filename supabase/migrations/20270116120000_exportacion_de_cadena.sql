-- C-54 (D6): lo que el gimnasio se lleva al irse. Solo la superadministradora, con la cadena en baja.
-- Nada de entrenamientos, series, comidas, medidas, fotos ni consentimientos (RN-TE-02, regla dura 4):
-- de las personas salen solo nombre, email, rol, sedes y fecha de alta, y las métricas son conteos.

update storage.buckets set allowed_mime_types = array['application/json', 'application/zip'] where id = 'exportaciones';

create function public.admin_plataforma_datos_cadena(p_gimnasio uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.gimnasio;
  v_personas jsonb;
  v_resultado jsonb;
begin
  v := privado.exigir_cadena_en_baja(p_gimnasio);

  select coalesce(jsonb_agg(to_jsonb(p) order by p.nombre, p.email), '[]') into v_personas
    from (
      select coalesce(nullif(trim(concat_ws(' ',
               coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'),
               coalesce(pc.apellido, u.raw_user_meta_data ->> 'apellido'))), ''), '') as nombre,
             u.email::text as email, m.rol::text as rol,
             coalesce((select string_agg(distinct s.nombre, ', ') from public.membresia_sede ms
                         join public.sede s on s.id = ms.sede_id
                        where ms.membresia_id = m.id and ms.baja_en is null), '') as sedes,
             privado.dia_cadena(p_gimnasio, m.alta_en)::text as alta
        from public.membresia m
        join auth.users u on u.id = m.usuario_id
        left join public.perfil_cadena pc on pc.usuario_id = m.usuario_id and pc.gimnasio_id = m.gimnasio_id
       where m.gimnasio_id = p_gimnasio and m.estado = 'activa' and m.rol <> 'profesional'
    ) p;

  v_resultado := jsonb_build_object(
    'slug', v.slug,
    'sedes', (select coalesce(jsonb_agg(jsonb_build_object('nombre', s.nombre, 'direccion', s.direccion, 'estado', s.estado::text)
                                        order by s.nombre), '[]')
                from public.sede s where s.gimnasio_id = p_gimnasio),
    'personal', (select coalesce(jsonb_agg(e), '[]') from jsonb_array_elements(v_personas) e where e ->> 'rol' <> 'socio'),
    'socios', (select coalesce(jsonb_agg(e), '[]') from jsonb_array_elements(v_personas) e where e ->> 'rol' = 'socio'),
    'ejercicios', (select coalesce(jsonb_agg(jsonb_build_object('nombre', e.nombre, 'equipamiento', e.equipamiento::text,
                          'musculo_primario', e.musculo_primario::text, 'tipo', e.tipo::text, 'instrucciones', e.instrucciones)
                          order by e.nombre), '[]')
                     from public.ejercicio e
                    where e.gimnasio_id = p_gimnasio and e.usuario_id is null and e.borrado_en is null),
    'maquinas', (select coalesce(jsonb_agg(jsonb_build_object('nombre', m.nombre, 'sede', s.nombre, 'ubicacion', m.ubicacion)
                                           order by s.nombre, m.nombre), '[]')
                   from public.maquina m left join public.sede s on s.id = m.sede_id
                  where m.gimnasio_id = p_gimnasio and m.borrado_en is null),
    'rutinas', (select coalesce(jsonb_agg(jsonb_build_object('rutina', r.nombre, 'orden', er.orden, 'ejercicio', e.nombre,
                        'series', er.series_objetivo, 'repeticiones', er.reps_objetivo, 'peso_kg', er.peso_objetivo_kg,
                        'descanso_s', er.descanso_s, 'notas', er.notas) order by r.nombre, er.orden), '[]')
                  from public.rutina r
                  join public.ejercicio_de_rutina er on er.rutina_id = r.id
                  join public.ejercicio e on e.id = er.ejercicio_id
                 where r.gimnasio_id = p_gimnasio and r.usuario_id is null and r.es_plantilla and r.borrado_en is null),
    'desafios', (select coalesce(jsonb_agg(jsonb_build_object('titulo', d.titulo, 'descripcion', d.descripcion,
                         'tipo', d.tipo::text, 'objetivo', d.objetivo, 'inicio', d.inicio, 'fin', d.fin) order by d.inicio), '[]')
                   from public.desafio d where d.gimnasio_id = p_gimnasio and d.borrado_en is null),
    'metricas', (
      select coalesce(jsonb_agg(jsonb_build_object('mes', to_char(x.mes, 'YYYY-MM'), 'sede', x.sede, 'altas', x.altas,
                      'entrenamientos', x.entrenamientos, 'socios_que_entrenaron', x.socios) order by x.mes, x.sede), '[]')
        from (
          select mes.mes, s.nombre as sede,
                 (select count(distinct ms.membresia_id) from public.membresia_sede ms
                    join public.membresia m on m.id = ms.membresia_id and m.rol = 'socio'
                   where ms.sede_id = s.id and date_trunc('month', privado.dia_cadena(p_gimnasio, ms.alta_en)) = mes.mes) as altas,
                 count(e.id) as entrenamientos, count(distinct e.usuario_id) as socios
            from generate_series(
                   date_trunc('month', privado.dia_cadena(p_gimnasio, now())::timestamp) - interval '11 months',
                   date_trunc('month', privado.dia_cadena(p_gimnasio, now())::timestamp), interval '1 month') as mes(mes)
            cross join public.sede s
            left join public.entrenamiento e
              on e.sede_id = s.id and e.borrado_en is null
             and date_trunc('month', privado.dia_cadena(p_gimnasio, e.inicio)::timestamp) = mes.mes
           where s.gimnasio_id = p_gimnasio
           group by mes.mes, s.id, s.nombre
        ) x));

  perform privado.registrar_accion('exportar_cadena', p_gimnasio,
    jsonb_build_object('personas', jsonb_array_length(v_personas),
                       'sedes', jsonb_array_length(v_resultado -> 'sedes')));
  return v_resultado;
end;
$$;
revoke all on function public.admin_plataforma_datos_cadena(uuid) from public, anon;
grant execute on function public.admin_plataforma_datos_cadena(uuid) to authenticated;
