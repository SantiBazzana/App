-- =============================================================================
-- C-32 informe-pdf-nutricion-entrenamiento (ALTO, aprobado por el usuario el 2026-12-15), design D1-D10
--
-- El enlace compartido y el informe PDF arman los datos con la misma función (D6), así no pueden
-- mostrar cosas distintas. El informe lo pide solo la Edge Function `generar-informe`.
-- =============================================================================

-- Lo que se comparte de un socio en una cadena, filtrado por rango y secciones. No revisa permisos:
-- eso lo hace quien la llama. Es el cuerpo que tenía `leer_enlace_compartido` (C-31, D2).
create function privado.datos_compartidos(p_usuario uuid, p_gimnasio uuid, p_desde date, p_hasta date, p_secciones text[])
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_zona text;
  v_nutricion boolean;
  v_r jsonb;
begin
  select g.zona_horaria into v_zona from public.gimnasio g where g.id = p_gimnasio;
  v_r := jsonb_build_object(
    'gimnasioId', p_gimnasio,
    'cadena', (select g.nombre from public.gimnasio g where g.id = p_gimnasio),
    'nombre', (select concat_ws(' ', pc.nombre, pc.apellido) from public.perfil_cadena pc
                where pc.usuario_id = p_usuario and pc.gimnasio_id = p_gimnasio),
    'desde', p_desde, 'hasta', p_hasta, 'secciones', to_jsonb(p_secciones));

  v_nutricion := privado.tiene_consentimiento(p_usuario, p_gimnasio, 'registro_nutricional');

  if v_nutricion and 'comidas' = any (p_secciones) then
    v_r := v_r || jsonb_build_object(
      'comidas', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'fecha', r.fecha_local, 'momento', r.momento, 'momentoNombre', r.momento_nombre,
                 'items', (select coalesce(jsonb_agg(jsonb_build_object(
                             'nombre', i.nombre, 'gramos', i.gramos, 'kcal', i.kcal, 'proteinasG', i.proteinas_g,
                             'carbohidratosG', i.carbohidratos_g, 'grasasG', i.grasas_g) order by i.creado_en, i.id), '[]'::jsonb)
                             from public.item_registro_comida i where i.registro_id = r.id))
               order by r.fecha_local desc, r.momento, r.creado_en), '[]'::jsonb)
          from public.registro_comida r
         where r.usuario_id = p_usuario and r.gimnasio_id = p_gimnasio and r.borrado_en is null
           and r.fecha_local between p_desde and p_hasta),
      'agua', (
        select coalesce(jsonb_agg(jsonb_build_object('fecha', a.fecha_local, 'ml', a.ml) order by a.fecha_local desc), '[]'::jsonb)
          from (select fecha_local, sum(ml) as ml from public.registro_agua
                 where usuario_id = p_usuario and gimnasio_id = p_gimnasio
                   and fecha_local between p_desde and p_hasta
                 group by fecha_local) a),
      -- Todas las que pueden estar vigentes en el rango: cuál rige cada día lo decide packages/shared.
      'metas', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'vigenteDesde', m.vigente_desde, 'tipoDia', m.tipo_dia, 'kcal', m.kcal, 'proteinasG', m.proteinas_g,
                 'carbohidratosG', m.carbohidratos_g, 'grasasG', m.grasas_g, 'aguaMl', m.agua_ml) order by m.vigente_desde), '[]'::jsonb)
          from public.meta_nutricional m
         where m.usuario_id = p_usuario and m.gimnasio_id = p_gimnasio and m.vigente_desde <= p_hasta),
      -- Para saber si un día fue de entreno aunque no se compartan los entrenamientos.
      'diasConEntreno', (
        select coalesce(jsonb_agg(distinct (e.inicio at time zone v_zona)::date), '[]'::jsonb)
          from public.entrenamiento e
         where e.usuario_id = p_usuario and e.gimnasio_id = p_gimnasio and e.borrado_en is null
           and e.fin is not null and (e.inicio at time zone v_zona)::date between p_desde and p_hasta));

    if 'fotos' = any (p_secciones) then
      v_r := v_r || jsonb_build_object('fotos', (
        select coalesce(jsonb_agg(jsonb_build_object('fecha', r.fecha_local, 'momento', r.momento, 'ruta', f.storage_path)
                 order by r.fecha_local desc, r.momento), '[]'::jsonb)
          from public.foto_comida f join public.registro_comida r on r.id = f.registro_id
         where f.usuario_id = p_usuario and f.gimnasio_id = p_gimnasio and f.descartada_en is null
           and r.borrado_en is null and r.fecha_local between p_desde and p_hasta));
    end if;
  end if;

  if 'peso' = any (p_secciones) then
    v_r := v_r || jsonb_build_object('peso', (
      select coalesce(jsonb_agg(jsonb_build_object('fecha', p.fecha, 'kg', p.kg) order by p.fecha), '[]'::jsonb)
        from (select distinct on ((e.inicio at time zone v_zona)::date)
                     (e.inicio at time zone v_zona)::date as fecha, e.peso_corporal_kg as kg
                from public.entrenamiento e
               where e.usuario_id = p_usuario and e.gimnasio_id = p_gimnasio and e.borrado_en is null
                 and e.fin is not null and e.peso_corporal_kg is not null
                 and (e.inicio at time zone v_zona)::date between p_desde and p_hasta
               order by (e.inicio at time zone v_zona)::date, e.inicio desc) p));
  end if;

  if 'entrenamientos' = any (p_secciones) then
    v_r := v_r || jsonb_build_object('entrenamientos', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'fecha', (e.inicio at time zone v_zona)::date, 'titulo', e.titulo,
               'duracionS', e.duracion_s, 'volumenKg', e.volumen_kg,
               'ejercicios', (
                 select coalesce(jsonb_agg(jsonb_build_object(
                          'nombre', j.nombre, 'tipo', j.tipo,
                          'series', (select coalesce(jsonb_agg(jsonb_build_object(
                                       'tipoSerie', s.tipo_serie, 'pesoKg', s.peso_kg, 'reps', s.reps,
                                       'duracionS', s.duracion_s, 'distanciaM', s.distancia_m) order by s.numero, s.id), '[]'::jsonb)
                                       from public.serie_registrada s
                                      where s.ejercicio_entrenamiento_id = d.id and s.completada
                                        and s.borrada_en is null and s.tipo_serie <> 'calentamiento'))
                        order by d.orden), '[]'::jsonb)
                   from public.ejercicio_de_entrenamiento d join public.ejercicio j on j.id = d.ejercicio_id
                  where d.entrenamiento_id = e.id))
             order by e.inicio desc), '[]'::jsonb)
        from public.entrenamiento e
       where e.usuario_id = p_usuario and e.gimnasio_id = p_gimnasio and e.borrado_en is null
         and e.fin is not null and (e.inicio at time zone v_zona)::date between p_desde and p_hasta));
  end if;

  return v_r;
end;
$$;
revoke all on function privado.datos_compartidos(uuid, uuid, date, date, text[]) from public, anon, authenticated;

create or replace function public.leer_enlace_compartido(p_token_hash text, p_origen_hash text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_e public.enlace_compartido;
begin
  delete from privado.intento_enlace where creado_en < now() - interval '1 day';
  if (select count(*) from privado.intento_enlace i
       where i.origen_hash = p_origen_hash and i.creado_en > now() - interval '10 minutes') >= 30 then
    return jsonb_build_object('resultado', 'DEMASIADOS_INTENTOS');
  end if;

  select e.* into v_e from public.enlace_compartido e
   where e.token_hash = p_token_hash and e.revocado_en is null and e.vence_en > now()
     and privado.tiene_consentimiento(e.usuario_id, e.gimnasio_id, 'compartir_profesional')
     and not privado.enlace_bloqueado_por_edad(e.usuario_id, e.gimnasio_id)
     and exists (select 1 from public.membresia m
                  where m.usuario_id = e.usuario_id and m.gimnasio_id = e.gimnasio_id and m.estado = 'activa')
     and exists (select 1 from public.gimnasio g where g.id = e.gimnasio_id and g.estado <> 'baja')
     for update of e;
  if not found then
    insert into privado.intento_enlace (origen_hash) values (p_origen_hash);
    return jsonb_build_object('resultado', 'NO_DISPONIBLE');
  end if;

  update public.enlace_compartido set accesos = accesos + 1, ultimo_acceso_en = now() where id = v_e.id;

  return jsonb_build_object('resultado', 'OK', 'venceEn', v_e.vence_en)
    || privado.datos_compartidos(v_e.usuario_id, v_e.gimnasio_id, v_e.desde, v_e.hasta, v_e.secciones);
end;
$$;

-- -----------------------------------------------------------------------------
-- Tope de informes por hora (D5). En privado: nadie de la API la alcanza.
-- -----------------------------------------------------------------------------
create table privado.pedido_informe (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.perfil (id) on delete cascade,
  gimnasio_id uuid not null references public.gimnasio (id) on delete cascade,
  creado_en timestamptz not null default clock_timestamp()
);
create index pedido_informe_idx on privado.pedido_informe (usuario_id, gimnasio_id, creado_en);
create index pedido_informe_gimnasio_idx on privado.pedido_informe (gimnasio_id);
revoke all on privado.pedido_informe from public, anon, authenticated;
alter table privado.pedido_informe enable row level security;
alter table privado.pedido_informe force row level security;

-- -----------------------------------------------------------------------------
-- Datos del informe (D3, D4, D5): solo la Edge Function, con el usuario ya validado contra Auth.
-- Con la cadena suspendida se puede: es lectura de los propios datos (SU-05).
-- -----------------------------------------------------------------------------
create function public.datos_informe(p_usuario uuid, p_gimnasio uuid, p_desde date, p_hasta date, p_secciones text[])
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_secciones text[];
  v_gimnasio public.gimnasio;
begin
  select g.* into v_gimnasio from public.gimnasio g
   where g.id = p_gimnasio and g.estado <> 'baja'
     and exists (select 1 from public.membresia m
                  where m.usuario_id = p_usuario and m.gimnasio_id = g.id and m.estado = 'activa');
  perform privado.exigir(found, 'NO_ES_MIEMBRO');
  perform privado.exigir(privado.tiene_consentimiento(p_usuario, p_gimnasio, 'compartir_profesional'), 'SIN_CONSENTIMIENTO');
  perform privado.exigir(
    exists (select 1 from public.perfil_cadena pc
             where pc.usuario_id = p_usuario and pc.gimnasio_id = p_gimnasio and pc.fecha_nacimiento is not null),
    'FALTA_FECHA_NACIMIENTO');
  perform privado.exigir(not privado.enlace_bloqueado_por_edad(p_usuario, p_gimnasio), 'REQUIERE_AUTORIZACION_TUTOR');

  select coalesce(array_agg(distinct s order by s), '{}') into v_secciones from unnest(p_secciones) s;
  perform privado.exigir(
    cardinality(v_secciones) >= 1
    and v_secciones <@ array['comidas', 'fotos', 'peso', 'entrenamientos']
    and (not ('fotos' = any (v_secciones)) or 'comidas' = any (v_secciones)), 'SECCIONES_INVALIDAS');
  -- Hasta 92 días, contando los dos extremos.
  perform privado.exigir(
    p_desde is not null and p_hasta is not null and p_hasta >= p_desde and p_hasta - p_desde <= 91
    and p_hasta <= privado.dia_cadena(p_gimnasio), 'RANGO_INVALIDO');

  delete from privado.pedido_informe where creado_en < now() - interval '1 day';
  -- Dos pedidos simultáneos no se saltean el tope.
  perform pg_advisory_xact_lock(hashtextextended(concat_ws('|', 'informe', p_usuario, p_gimnasio), 0));
  perform privado.exigir(
    (select count(*) from privado.pedido_informe i
      where i.usuario_id = p_usuario and i.gimnasio_id = p_gimnasio and i.creado_en > now() - interval '1 hour') < 5,
    'DEMASIADOS_PEDIDOS');
  insert into privado.pedido_informe (usuario_id, gimnasio_id) values (p_usuario, p_gimnasio);

  return privado.datos_compartidos(p_usuario, p_gimnasio, p_desde, p_hasta, v_secciones)
    || jsonb_build_object(
         'color', v_gimnasio.color_acento,
         'zonaHoraria', v_gimnasio.zona_horaria,
         'sinNutricion', 'comidas' = any (v_secciones)
           and not privado.tiene_consentimiento(p_usuario, p_gimnasio, 'registro_nutricional'));
end;
$$;
revoke all on function public.datos_informe(uuid, uuid, date, date, text[]) from public, anon, authenticated;
grant execute on function public.datos_informe(uuid, uuid, date, date, text[]) to service_role;
