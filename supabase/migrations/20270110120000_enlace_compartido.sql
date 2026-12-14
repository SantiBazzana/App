-- =============================================================================
-- C-31 compartir-enlace-solo-lectura (CRÍTICO, aprobado por el usuario el 2026-12-14), design D1-D9
--
-- El socio crea un enlace de solo lectura (rango, secciones y vencimiento) y solo se guarda el hash
-- del token. La página pública la sirve el servidor web con una única función, que revisa el enlace
-- en cada pedido y arma la respuesta ya filtrada.
-- =============================================================================

create table public.enlace_compartido (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfil (id) on delete cascade,
  gimnasio_id uuid not null references public.gimnasio (id),
  -- SHA-256 en hexadecimal del token: nunca en claro (RN-CO-04).
  token_hash text not null check (token_hash ~ '^[0-9a-f]{64}$'),
  desde date not null,
  hasta date not null,
  secciones text[] not null check (
    cardinality(secciones) >= 1
    and secciones <@ array['comidas', 'fotos', 'peso', 'entrenamientos']
    and (not ('fotos' = any (secciones)) or 'comidas' = any (secciones))),
  creado_en timestamptz not null default clock_timestamp(),
  vence_en timestamptz not null,
  revocado_en timestamptz,
  accesos integer not null default 0 check (accesos >= 0),
  ultimo_acceso_en timestamptz,
  check (hasta >= desde and hasta - desde <= 365)
);
create unique index enlace_compartido_token_uq on public.enlace_compartido (token_hash);
create index enlace_compartido_socio_idx on public.enlace_compartido (usuario_id, gimnasio_id, creado_en desc);
create index enlace_compartido_gimnasio_idx on public.enlace_compartido (gimnasio_id);

revoke all on public.enlace_compartido from anon, authenticated;
alter table public.enlace_compartido enable row level security;
alter table public.enlace_compartido force row level security;
-- Sin el hash, y solo lectura: crear y revocar van por función.
grant select (id, usuario_id, gimnasio_id, desde, hasta, secciones, creado_en, vence_en, revocado_en, accesos, ultimo_acceso_en)
  on public.enlace_compartido to authenticated;
create policy "enlace_compartido_propio" on public.enlace_compartido for select to authenticated
  using (usuario_id = (select auth.uid()));

-- Aperturas fallidas por origen (D8). En privado: nadie de la API la alcanza.
create table privado.intento_enlace (
  id bigint generated always as identity primary key,
  origen_hash text not null check (origen_hash ~ '^[0-9a-f]{64}$'),
  creado_en timestamptz not null default clock_timestamp()
);
create index intento_enlace_idx on privado.intento_enlace (origen_hash, creado_en);
revoke all on privado.intento_enlace from public, anon, authenticated;
alter table privado.intento_enlace enable row level security;
alter table privado.intento_enlace force row level security;

create function privado.revocar_enlaces(p_usuario uuid, p_gimnasio uuid) returns void
language sql volatile security definer set search_path = '' as $$
  update public.enlace_compartido set revocado_en = now()
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio and revocado_en is null;
$$;

-- Menor de 18 sin autorización del tutor vigente (D6). Sin fecha no se sabe: cuenta como bloqueado.
create function privado.enlace_bloqueado_por_edad(p_usuario uuid, p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select pc.fecha_nacimiento is null
        or (pc.tutor_autorizado_en is null and extract(year from age(current_date, pc.fecha_nacimiento)) < 18)
      from public.perfil_cadena pc where pc.usuario_id = p_usuario and pc.gimnasio_id = p_gimnasio), true);
$$;
revoke all on function privado.revocar_enlaces(uuid, uuid), privado.enlace_bloqueado_por_edad(uuid, uuid)
  from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Crear y revocar (D3, D4, D7)
-- -----------------------------------------------------------------------------
create function public.crear_enlace_compartido(p_gimnasio uuid, p_desde date, p_hasta date, p_secciones text[], p_dias integer)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_secciones text[];
  v_token text;
  v_id uuid;
  v_vence timestamptz;
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio), 'NO_ES_MIEMBRO');
  perform privado.exigir(privado.gimnasio_activo(p_gimnasio), 'CADENA_SUSPENDIDA');
  perform privado.exigir(privado.tiene_consentimiento(v_uid, p_gimnasio, 'compartir_profesional'), 'SIN_CONSENTIMIENTO');
  perform privado.exigir(
    exists (select 1 from public.perfil_cadena pc
             where pc.usuario_id = v_uid and pc.gimnasio_id = p_gimnasio and pc.fecha_nacimiento is not null),
    'FALTA_FECHA_NACIMIENTO');
  perform privado.exigir(not privado.enlace_bloqueado_por_edad(v_uid, p_gimnasio), 'REQUIERE_AUTORIZACION_TUTOR');

  select coalesce(array_agg(distinct s order by s), '{}') into v_secciones from unnest(p_secciones) s;
  perform privado.exigir(
    cardinality(v_secciones) >= 1
    and v_secciones <@ array['comidas', 'fotos', 'peso', 'entrenamientos']
    and (not ('fotos' = any (v_secciones)) or 'comidas' = any (v_secciones)), 'SECCIONES_INVALIDAS');
  perform privado.exigir(p_dias in (7, 15, 30), 'VENCIMIENTO_INVALIDO');
  perform privado.exigir(
    p_desde is not null and p_hasta is not null and p_hasta >= p_desde and p_hasta - p_desde <= 365
    and p_hasta <= privado.dia_cadena(p_gimnasio), 'RANGO_INVALIDO');

  -- Dos pedidos simultáneos no se saltean el tope.
  perform pg_advisory_xact_lock(hashtextextended(concat_ws('|', 'enlace', v_uid, p_gimnasio), 0));
  perform privado.exigir(
    (select count(*) from public.enlace_compartido e
      where e.usuario_id = v_uid and e.gimnasio_id = p_gimnasio and e.revocado_en is null and e.vence_en > now()) < 5,
    'DEMASIADOS_ENLACES');

  -- 32 bytes en base64url, sin relleno.
  v_token := rtrim(translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'), '=');
  v_vence := now() + make_interval(days => p_dias);
  insert into public.enlace_compartido (usuario_id, gimnasio_id, token_hash, desde, hasta, secciones, vence_en)
  values (v_uid, p_gimnasio, privado.sha256_hex(v_token), p_desde, p_hasta, v_secciones, v_vence)
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'token', v_token, 'venceEn', v_vence);
end;
$$;

-- Vale aunque la cadena esté suspendida o el consentimiento retirado: cortar siempre se puede.
create function public.revocar_enlace_compartido(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
begin
  update public.enlace_compartido set revocado_en = coalesce(revocado_en, now())
   where id = p_id and usuario_id = v_uid;
  perform privado.exigir(found, 'ENLACE_INEXISTENTE');
end;
$$;

revoke all on function public.crear_enlace_compartido(uuid, date, date, text[], integer),
  public.revocar_enlace_compartido(uuid) from public, anon;
grant execute on function public.crear_enlace_compartido(uuid, date, date, text[], integer),
  public.revocar_enlace_compartido(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Lectura pública (D2, D4, D5, D8): solo el servidor web. No lanza errores, para que
-- el intento fallido quede registrado.
-- -----------------------------------------------------------------------------
create function public.leer_enlace_compartido(p_token_hash text, p_origen_hash text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_e public.enlace_compartido;
  v_zona text;
  v_nutricion boolean;
  v_r jsonb;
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

  select g.zona_horaria into v_zona from public.gimnasio g where g.id = v_e.gimnasio_id;
  v_r := jsonb_build_object(
    'resultado', 'OK',
    'gimnasioId', v_e.gimnasio_id,
    'cadena', (select g.nombre from public.gimnasio g where g.id = v_e.gimnasio_id),
    'nombre', (select concat_ws(' ', pc.nombre, pc.apellido) from public.perfil_cadena pc
                where pc.usuario_id = v_e.usuario_id and pc.gimnasio_id = v_e.gimnasio_id),
    'desde', v_e.desde, 'hasta', v_e.hasta, 'venceEn', v_e.vence_en, 'secciones', to_jsonb(v_e.secciones));

  v_nutricion := privado.tiene_consentimiento(v_e.usuario_id, v_e.gimnasio_id, 'registro_nutricional');

  if v_nutricion and 'comidas' = any (v_e.secciones) then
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
         where r.usuario_id = v_e.usuario_id and r.gimnasio_id = v_e.gimnasio_id and r.borrado_en is null
           and r.fecha_local between v_e.desde and v_e.hasta),
      'agua', (
        select coalesce(jsonb_agg(jsonb_build_object('fecha', a.fecha_local, 'ml', a.ml) order by a.fecha_local desc), '[]'::jsonb)
          from (select fecha_local, sum(ml) as ml from public.registro_agua
                 where usuario_id = v_e.usuario_id and gimnasio_id = v_e.gimnasio_id
                   and fecha_local between v_e.desde and v_e.hasta
                 group by fecha_local) a),
      -- Todas las que pueden estar vigentes en el rango: cuál rige cada día lo decide packages/shared.
      'metas', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'vigenteDesde', m.vigente_desde, 'tipoDia', m.tipo_dia, 'kcal', m.kcal, 'proteinasG', m.proteinas_g,
                 'carbohidratosG', m.carbohidratos_g, 'grasasG', m.grasas_g, 'aguaMl', m.agua_ml) order by m.vigente_desde), '[]'::jsonb)
          from public.meta_nutricional m
         where m.usuario_id = v_e.usuario_id and m.gimnasio_id = v_e.gimnasio_id and m.vigente_desde <= v_e.hasta),
      -- Para saber si un día fue de entreno aunque no se compartan los entrenamientos.
      'diasConEntreno', (
        select coalesce(jsonb_agg(distinct (e.inicio at time zone v_zona)::date), '[]'::jsonb)
          from public.entrenamiento e
         where e.usuario_id = v_e.usuario_id and e.gimnasio_id = v_e.gimnasio_id and e.borrado_en is null
           and e.fin is not null and (e.inicio at time zone v_zona)::date between v_e.desde and v_e.hasta));

    if 'fotos' = any (v_e.secciones) then
      v_r := v_r || jsonb_build_object('fotos', (
        select coalesce(jsonb_agg(jsonb_build_object('fecha', r.fecha_local, 'momento', r.momento, 'ruta', f.storage_path)
                 order by r.fecha_local desc, r.momento), '[]'::jsonb)
          from public.foto_comida f join public.registro_comida r on r.id = f.registro_id
         where f.usuario_id = v_e.usuario_id and f.gimnasio_id = v_e.gimnasio_id and f.descartada_en is null
           and r.borrado_en is null and r.fecha_local between v_e.desde and v_e.hasta));
    end if;
  end if;

  if 'peso' = any (v_e.secciones) then
    v_r := v_r || jsonb_build_object('peso', (
      select coalesce(jsonb_agg(jsonb_build_object('fecha', p.fecha, 'kg', p.kg) order by p.fecha), '[]'::jsonb)
        from (select distinct on ((e.inicio at time zone v_zona)::date)
                     (e.inicio at time zone v_zona)::date as fecha, e.peso_corporal_kg as kg
                from public.entrenamiento e
               where e.usuario_id = v_e.usuario_id and e.gimnasio_id = v_e.gimnasio_id and e.borrado_en is null
                 and e.fin is not null and e.peso_corporal_kg is not null
                 and (e.inicio at time zone v_zona)::date between v_e.desde and v_e.hasta
               order by (e.inicio at time zone v_zona)::date, e.inicio desc) p));
  end if;

  if 'entrenamientos' = any (v_e.secciones) then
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
       where e.usuario_id = v_e.usuario_id and e.gimnasio_id = v_e.gimnasio_id and e.borrado_en is null
         and e.fin is not null and (e.inicio at time zone v_zona)::date between v_e.desde and v_e.hasta));
  end if;

  return v_r;
end;
$$;
revoke all on function public.leer_enlace_compartido(text, text) from public, anon, authenticated;
grant execute on function public.leer_enlace_compartido(text, text) to service_role;

-- -----------------------------------------------------------------------------
-- Cortes (D5): retirar el consentimiento, revocar al tutor o dar de baja la membresía
-- -----------------------------------------------------------------------------
create or replace function public.retirar_consentimiento(p_gimnasio uuid, p_tipo public.tipo_consentimiento)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
begin
  perform privado.exigir(p_tipo not in ('terminos', 'privacidad', 'autorizacion_tutor'), 'NO_SE_PUEDE_RETIRAR');
  update public.consentimiento c set retirado_en = now()
   where c.usuario_id = v_uid and c.gimnasio_id = p_gimnasio and c.tipo = p_tipo and c.retirado_en is null;
  if p_tipo = 'compartir_profesional' then
    perform privado.revocar_enlaces(v_uid, p_gimnasio);
  end if;
end;
$$;

create or replace function privado.revocar_tutor(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.autorizacion_tutor set revocada_en = now()
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio and revocada_en is null;
  update public.consentimiento set retirado_en = now()
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio and retirado_en is null
     and tipo in ('autorizacion_tutor', 'registro_nutricional', 'fotos_ia');
  perform privado.revocar_enlaces(p_usuario, p_gimnasio);
  update public.perfil_cadena set tutor_autorizado_en = null
   where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
end;
$$;

create function privado.revocar_enlaces_por_baja() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.membresia m
                  where m.usuario_id = new.usuario_id and m.gimnasio_id = new.gimnasio_id and m.estado = 'activa') then
    perform privado.revocar_enlaces(new.usuario_id, new.gimnasio_id);
  end if;
  return null;
end;
$$;
revoke all on function privado.revocar_enlaces_por_baja() from public, anon, authenticated;
create trigger membresia_baja_corta_enlaces after update of estado on public.membresia
  for each row when (new.estado = 'baja') execute function privado.revocar_enlaces_por_baja();

-- -----------------------------------------------------------------------------
-- Datos del titular: los enlaces se exportan sin hash y se borran.
-- -----------------------------------------------------------------------------
create or replace function public.exportar_datos_titular(p_usuario uuid, p_gimnasio uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_tablas constant text[][] := array[
    ['perfil_cadena', 'select * from public.perfil_cadena where usuario_id = $1 and gimnasio_id = $2'],
    ['membresias', 'select * from public.membresia where usuario_id = $1 and gimnasio_id = $2 order by alta_en'],
    ['consentimientos', 'select * from public.consentimiento where usuario_id = $1 and gimnasio_id = $2 order by otorgado_en'],
    ['entrenamientos', 'select * from public.entrenamiento where usuario_id = $1 and gimnasio_id = $2 order by inicio'],
    ['ejercicios_de_entrenamiento',
     'select ee.* from public.ejercicio_de_entrenamiento ee join public.entrenamiento e on e.id = ee.entrenamiento_id
       where e.usuario_id = $1 and e.gimnasio_id = $2 order by e.inicio, ee.orden'],
    ['series',
     'select s.* from public.serie_registrada s join public.ejercicio_de_entrenamiento ee on ee.id = s.ejercicio_entrenamiento_id
       join public.entrenamiento e on e.id = ee.entrenamiento_id
       where e.usuario_id = $1 and e.gimnasio_id = $2 order by e.inicio, ee.orden, s.numero'],
    ['comentarios',
     'select c.* from public.comentario c join public.entrenamiento e on e.id = c.entrenamiento_id
       where e.usuario_id = $1 and e.gimnasio_id = $2 order by c.creado_en'],
    ['records', 'select * from public.record_personal where usuario_id = $1 and gimnasio_id = $2 order by logrado_en'],
    ['rutinas', 'select * from public.rutina where usuario_id = $1 and gimnasio_id = $2 order by creado_en'],
    ['ejercicios_de_rutina',
     'select er.* from public.ejercicio_de_rutina er join public.rutina r on r.id = er.rutina_id
       where r.usuario_id = $1 and r.gimnasio_id = $2'],
    ['carpetas_rutina', 'select * from public.carpeta_rutina where usuario_id = $1 and gimnasio_id = $2'],
    ['ejercicios', 'select * from public.ejercicio where usuario_id = $1 and gimnasio_id = $2'],
    ['asignaciones_rutina', 'select * from public.asignacion_rutina where socio_id = $1 and gimnasio_id = $2'],
    ['metas_nutricionales', 'select * from public.meta_nutricional where usuario_id = $1 and gimnasio_id = $2 order by vigente_desde'],
    ['comidas', 'select * from public.registro_comida where usuario_id = $1 and gimnasio_id = $2 order by fecha_local, momento'],
    ['items_comida',
     'select i.* from public.item_registro_comida i join public.registro_comida r on r.id = i.registro_id
       where r.usuario_id = $1 and r.gimnasio_id = $2 order by r.fecha_local, r.momento, i.creado_en'],
    ['registros_agua', 'select * from public.registro_agua where usuario_id = $1 and gimnasio_id = $2 order by fecha_local'],
    ['alimentos', 'select * from public.alimento where usuario_id = $1 and gimnasio_id = $2'],
    ['porciones_alimento',
     'select p.* from public.porcion_alimento p join public.alimento a on a.id = p.alimento_id
       where a.usuario_id = $1 and a.gimnasio_id = $2'],
    ['recetas', 'select * from public.receta where usuario_id = $1 and gimnasio_id = $2'],
    ['ingredientes_receta',
     'select ir.* from public.ingrediente_receta ir join public.receta r on r.id = ir.receta_id
       where r.usuario_id = $1 and r.gimnasio_id = $2'],
    ['comidas_guardadas', 'select * from public.comida_guardada where usuario_id = $1 and gimnasio_id = $2'],
    ['favoritos_nutricion', 'select * from public.favorito_nutricion where usuario_id = $1 and gimnasio_id = $2'],
    ['participaciones_desafio',
     'select p.*, d.titulo as desafio from public.participacion_desafio p join public.desafio d on d.id = p.desafio_id
       where p.usuario_id = $1 and p.gimnasio_id = $2 order by p.creado_en'],
    ['logros', 'select * from public.logro_usuario where usuario_id = $1 and gimnasio_id = $2 order by obtenido_en'],
    ['preferencias_notificacion', 'select * from public.preferencia_notificacion where usuario_id = $1 and gimnasio_id = $2'],
    ['dispositivos_push', 'select id, usuario_id, gimnasio_id, plataforma, creado_en, ultimo_uso from public.dispositivo_push where usuario_id = $1 and gimnasio_id = $2'],
    ['notificaciones', 'select * from public.notificacion where usuario_id = $1 and gimnasio_id = $2 order by creada_en'],
    ['fotos_comida', 'select * from public.foto_comida where usuario_id = $1 and gimnasio_id = $2 order by creado_en'],
    ['analisis_ia', 'select * from public.analisis_ia where usuario_id = $1 and gimnasio_id = $2 order by creado_en'],
    ['pedidos_autorizacion_tutor',
     'select id, via, privado.enmascarar_email(email) as email, creado_en, vence_en, usado_en, autorizado
        from public.pedido_autorizacion_tutor where usuario_id = $1 and gimnasio_id = $2 order by creado_en'],
    ['autorizaciones_tutor',
     'select id, via, tutor_nombre, vinculo, otorgada_en, revocada_en
        from public.autorizacion_tutor where usuario_id = $1 and gimnasio_id = $2 order by otorgada_en'],
    ['enlaces_compartidos',
     'select id, desde, hasta, secciones, creado_en, vence_en, revocado_en, accesos, ultimo_acceso_en
        from public.enlace_compartido where usuario_id = $1 and gimnasio_id = $2 order by creado_en']
  ];
  v_resultado jsonb;
begin
  v_resultado := jsonb_build_object(
    'version', 1,
    'exportado_en', now(),
    'cadena', (select jsonb_build_object('id', g.id, 'nombre', g.nombre) from public.gimnasio g where g.id = p_gimnasio));
  for i in 1 .. array_length(v_tablas, 1) loop
    v_resultado := v_resultado || jsonb_build_object(v_tablas[i][1], privado.filas_json(v_tablas[i][2], p_usuario, p_gimnasio));
  end loop;
  return v_resultado;
end;
$$;

create or replace function public.borrar_datos_titular(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir(not (public.resumen_borrado_titular(p_usuario, p_gimnasio) ->> 'personal')::boolean,
                         'ROL_DE_PERSONAL');
  perform set_config('app.borrando_titular', 'on', true);

  -- Fotos de comida (sus análisis se van con ellas); los archivos los borra la Edge Function antes.
  delete from public.foto_comida where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from privado.consumo_ia where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  -- Nutrición (los ítems se van con su comida).
  delete from public.registro_comida where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.registro_agua where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.meta_nutricional where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.comida_guardada where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.favorito_nutricion where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  -- Recetas antes que alimentos (los ingredientes apuntan a los alimentos). Nadie más puede usarlos.
  delete from public.receta where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.alimento where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  -- Entrenamiento (ejercicios, series, récords y comentarios se van con el entrenamiento).
  delete from public.participacion_desafio where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.logro_usuario where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.record_personal where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.entrenamiento where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.asignacion_rutina where socio_id = p_usuario and gimnasio_id = p_gimnasio;
  -- Una rutina ajena copiada de una suya queda, sin el vínculo al original.
  update public.rutina set origen_rutina_id = null
   where origen_rutina_id in (select id from public.rutina where usuario_id = p_usuario and gimnasio_id = p_gimnasio)
     and usuario_id is distinct from p_usuario;
  delete from public.rutina where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.carpeta_rutina where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.ejercicio where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  -- Identidad en la cadena (las sedes se van con la membresía).
  delete from public.enlace_compartido where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.pedido_autorizacion_tutor where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.autorizacion_tutor where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.notificacion where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.dispositivo_push where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.preferencia_notificacion where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.consentimiento where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.perfil_cadena where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.membresia where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  perform set_config('app.borrando_titular', 'off', true);
end;
$$;
