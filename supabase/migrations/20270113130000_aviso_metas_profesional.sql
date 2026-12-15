-- C-33 invitar-profesional-externo (CRÍTICO, aprobado por el usuario el 2026-12-15): aviso al socio.
-- Cuando un profesional cambia las metas o habilita/quita «bajar grasa» a un menor, el socio recibe un aviso en la
-- bandeja y una push (Q2). Ninguno lleva los valores: solo quién cambió algo y qué.
--
-- Va en un archivo aparte: el valor nuevo de tipo_notificacion no se puede usar en la misma transacción que lo
-- crea, así que acá solo se compara como texto (igual que `analisis_ia`, C-28).
--   - `mis_notificaciones` conserva su forma: para este tipo `cuerpo` trae el motivo (`metas`, `deficit_habilitado`,
--     `deficit_quitado`) y `autor_nombre` el email del profesional. La app arma el texto.
--   - `push_pendientes` conserva su forma: `referencia_id` es el acceso.

alter type public.tipo_notificacion add value if not exists 'meta_profesional';

alter table public.notificacion
  add column acceso_profesional_id uuid references public.acceso_profesional (id) on delete cascade,
  add column motivo text check (motivo is null or motivo in ('metas', 'deficit_habilitado', 'deficit_quitado'));
create index notificacion_acceso_profesional_idx on public.notificacion (acceso_profesional_id) where acceso_profesional_id is not null;

alter table public.notificacion drop constraint notificacion_referencia;
alter table public.notificacion add constraint notificacion_referencia check (
  (tipo::text = 'aviso' and aviso_id is not null and comentario_id is null and semana is null and analisis_id is null and acceso_profesional_id is null)
  or (tipo::text = 'comentario' and comentario_id is not null and aviso_id is null and semana is null and analisis_id is null and acceso_profesional_id is null)
  or (tipo::text = 'resumen' and semana is not null and aviso_id is null and comentario_id is null and analisis_id is null and acceso_profesional_id is null)
  or (tipo::text = 'analisis_ia' and analisis_id is not null and aviso_id is null and comentario_id is null and semana is null and acceso_profesional_id is null)
  or (tipo::text = 'meta_profesional' and acceso_profesional_id is not null and motivo is not null
      and aviso_id is null and comentario_id is null and semana is null and analisis_id is null));

-- Como el del análisis, este aviso no tiene preferencia: es un cambio hecho por otra persona sobre tus datos.
create or replace function privado.estado_push_inicial(p_usuario uuid, p_gimnasio uuid, p_tipo public.tipo_notificacion)
returns public.estado_push
language sql stable security definer set search_path = '' as $$
  select case
    when (p_tipo::text in ('analisis_ia', 'meta_profesional')
          or coalesce((select case p_tipo::text when 'aviso' then pr.avisos when 'comentario' then pr.comentarios else pr.resumen end
                         from public.preferencia_notificacion pr where pr.usuario_id = p_usuario and pr.gimnasio_id = p_gimnasio), true))
         and exists (select 1 from public.dispositivo_push d where d.usuario_id = p_usuario and d.gimnasio_id = p_gimnasio)
    then 'pendiente'::public.estado_push else 'omitida'::public.estado_push end;
$$;

create or replace function public.mis_notificaciones(
  p_gimnasio uuid, p_antes_creado timestamptz default null, p_antes_id uuid default null, p_limite integer default 20
)
returns table (
  id uuid, tipo text, titulo text, cuerpo text, texto text, autor_nombre text, autor_apellido text,
  semana date, entrenamiento_id uuid, creada_en timestamptz, leida_en timestamptz,
  analisis_id uuid, analisis_ok boolean
)
language sql stable security definer set search_path = '' as $$
  select n.id, n.tipo::text, a.titulo, coalesce(a.cuerpo, n.motivo), c.texto,
         coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre', case when n.acceso_profesional_id is not null then privado.email_de(ap.profesional_id) end),
         coalesce(pc.apellido, u.raw_user_meta_data ->> 'apellido'),
         n.semana, c.entrenamiento_id, n.creada_en, n.leida_en,
         n.analisis_id, case when n.analisis_id is null then null else ai.estado = 'ok' end
    from public.notificacion n
    left join public.aviso a on a.id = n.aviso_id
    left join public.comentario c on c.id = n.comentario_id
    left join public.analisis_ia ai on ai.id = n.analisis_id
    left join public.acceso_profesional ap on ap.id = n.acceso_profesional_id
    left join auth.users u on u.id = c.autor_id
    left join public.perfil_cadena pc on pc.usuario_id = c.autor_id and pc.gimnasio_id = n.gimnasio_id
   where n.usuario_id = (select auth.uid())
     and n.gimnasio_id = p_gimnasio
     and n.creada_en >= now() - interval '60 days'
     and privado.es_miembro(p_gimnasio)
     and (p_antes_creado is null or (n.creada_en, n.id) < (p_antes_creado, p_antes_id))
   order by n.creada_en desc, n.id desc
   limit least(greatest(coalesce(p_limite, 20), 1), 50);
$$;

create or replace function public.push_pendientes(p_limite integer default 500)
returns table (
  notificacion_id uuid, expo_token text, tipo text, aviso_titulo text, aviso_cuerpo text,
  autor_nombre text, referencia_id uuid, analisis_ok boolean
)
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.notificacion n set push_estado = 'fallida'
   where n.push_estado = 'pendiente' and n.push_intentos >= 3
     and n.push_reclamada_en is not null and n.push_reclamada_en < now() - interval '5 minutes';
  update public.notificacion n set push_estado = 'omitida'
   where n.push_estado = 'pendiente'
     and not exists (select 1 from public.dispositivo_push d where d.usuario_id = n.usuario_id and d.gimnasio_id = n.gimnasio_id);

  return query
    with elegidas as (
      select n.id from public.notificacion n
       where n.push_estado = 'pendiente'
         and (n.push_reclamada_en is null or n.push_reclamada_en < now() - interval '5 minutes')
       order by n.creada_en
       limit least(greatest(coalesce(p_limite, 500), 1), 1000)
       for update skip locked),
    reclamadas as (
      update public.notificacion n set push_reclamada_en = now(), push_intentos = n.push_intentos + 1
        from elegidas e where n.id = e.id
      returning n.id, n.usuario_id, n.gimnasio_id, n.tipo, n.aviso_id, n.comentario_id, n.analisis_id, n.acceso_profesional_id, n.semana)
    select r.id, d.expo_token, r.tipo::text, a.titulo, a.cuerpo,
           coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'),
           coalesce(r.aviso_id, r.comentario_id, r.analisis_id, r.acceso_profesional_id),
           case when r.analisis_id is null then null else ai.estado = 'ok' end
      from reclamadas r
      join public.dispositivo_push d on d.usuario_id = r.usuario_id and d.gimnasio_id = r.gimnasio_id
      left join public.aviso a on a.id = r.aviso_id
      left join public.comentario c on c.id = r.comentario_id
      left join public.analisis_ia ai on ai.id = r.analisis_id
      left join auth.users u on u.id = c.autor_id
      left join public.perfil_cadena pc on pc.usuario_id = c.autor_id and pc.gimnasio_id = r.gimnasio_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Los dos cambios del profesional avisan al socio (los demás pasos son los de 20270113120000)
-- -----------------------------------------------------------------------------
create or replace function public.guardar_meta_profesional(p_acceso uuid, p_config jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  a public.acceso_profesional;
  v_metas jsonb := p_config -> 'metas';
  v_tipos text[];
  v_fecha date;
begin
  a := privado.acceso_del_profesional(p_acceso);
  perform privado.exigir(a.id is not null, 'ACCESO_NO_DISPONIBLE');
  perform privado.exigir(a.puede_editar_metas, 'SIN_PERMISO_METAS');
  perform privado.exigir(privado.gimnasio_activo(a.gimnasio_id), 'CADENA_SUSPENDIDA');
  perform privado.exigir(privado.tiene_consentimiento(a.socio_id, a.gimnasio_id, 'registro_nutricional'), 'SIN_CONSENTIMIENTO');
  perform privado.exigir(jsonb_typeof(v_metas) = 'array', 'DATOS_INVALIDOS');
  select array_agg(m ->> 'tipoDia' order by m ->> 'tipoDia') into v_tipos from jsonb_array_elements(v_metas) as m;
  perform privado.exigir(v_tipos = array['todos'] or v_tipos = array['descanso', 'entreno'], 'DATOS_INVALIDOS');

  v_fecha := privado.dia_cadena(a.gimnasio_id);
  delete from public.meta_nutricional
   where usuario_id = a.socio_id and gimnasio_id = a.gimnasio_id and vigente_desde = v_fecha;
  insert into public.meta_nutricional (usuario_id, gimnasio_id, vigente_desde, tipo_dia, kcal, proteinas_g, carbohidratos_g,
                                       grasas_g, agua_ml, objetivo, origen, editada_por)
  select a.socio_id, a.gimnasio_id, v_fecha, (m ->> 'tipoDia')::public.tipo_dia, (m ->> 'kcal')::integer,
         (m ->> 'proteinasG')::numeric, (m ->> 'carbohidratosG')::numeric, (m ->> 'grasasG')::numeric,
         (m ->> 'aguaMl')::integer, (p_config ->> 'objetivo')::public.objetivo_nutricional, 'profesional', v_uid
    from jsonb_array_elements(v_metas) as m;

  insert into public.notificacion (usuario_id, gimnasio_id, tipo, acceso_profesional_id, motivo, push_estado)
  values (a.socio_id, a.gimnasio_id, 'meta_profesional', a.id, 'metas',
          privado.estado_push_inicial(a.socio_id, a.gimnasio_id, 'meta_profesional'));
end;
$$;

create or replace function public.habilitar_deficit_menor(p_acceso uuid, p_habilitado boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  a public.acceso_profesional;
  v_antes boolean;
  v_ahora boolean := coalesce(p_habilitado, false);
begin
  a := privado.acceso_del_profesional(p_acceso);
  perform privado.exigir(a.id is not null, 'ACCESO_NO_DISPONIBLE');
  perform privado.exigir(a.puede_editar_metas, 'SIN_PERMISO_METAS');
  perform privado.exigir(privado.gimnasio_activo(a.gimnasio_id), 'CADENA_SUSPENDIDA');
  perform privado.exigir(privado.es_menor(a.socio_id, a.gimnasio_id), 'NO_ES_MENOR');
  v_antes := a.deficit_habilitado_en is not null;
  update public.acceso_profesional
     set deficit_habilitado_en = case when v_ahora then coalesce(deficit_habilitado_en, now()) end
   where id = a.id;

  -- Solo avisa cuando algo cambia: repetir lo mismo no vuelve a molestar al socio.
  if v_antes <> v_ahora then
    insert into public.notificacion (usuario_id, gimnasio_id, tipo, acceso_profesional_id, motivo, push_estado)
    values (a.socio_id, a.gimnasio_id, 'meta_profesional', a.id,
            case when v_ahora then 'deficit_habilitado' else 'deficit_quitado' end,
            privado.estado_push_inicial(a.socio_id, a.gimnasio_id, 'meta_profesional'));
  end if;
end;
$$;
