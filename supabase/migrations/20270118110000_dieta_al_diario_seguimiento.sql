-- =============================================================================
-- C-55b diario-medidas-deficit (CRÍTICO, aprobado por el usuario el 2026-12-16)
--
--   D1/D2  cargar una comida de la dieta: origen `dieta`, valores congelados, solo desde la base.
--   D3     deshacer una carga.
--   D4/D5  secciones que el socio prende una por una para su nutricionista.
--   D6     la ficha trae solo lo prendido; medidas y fotos se comparten con C-33.
--   D7     «bajar grasa» a un menor lo habilita también el nutricionista de la cadena.
--   D8/D9  aviso sin contenido y exportación.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Diario
-- -----------------------------------------------------------------------------
-- Sin grant de insert ni update: solo las escribe cargar_comida_de_dieta.
alter table public.item_registro_comida
  add column carga_id uuid,
  add column dieta_dia smallint check (dieta_dia between 1 and 7),
  add column gramos_dieta numeric(7, 1);
create index item_registro_comida_carga_idx on public.item_registro_comida (carga_id) where carga_id is not null;

create or replace function privado.calcular_item_comida() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_registro public.registro_comida;
  v_alimento public.alimento;
  v_receta public.receta;
  v_porcion_g numeric;
begin
  -- C-55b: el origen «dieta» solo lo pone cargar_comida_de_dieta (carga_id no tiene grant).
  if new.origen = 'dieta' and ((tg_op = 'INSERT' and new.carga_id is null) or (tg_op = 'UPDATE' and old.origen <> 'dieta')) then
    raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE'
     and (new.alimento_id, new.receta_id, new.porcion_id, new.cantidad_porciones, new.gramos, new.registro_id)
         is not distinct from
         (old.alimento_id, old.receta_id, old.porcion_id, old.cantidad_porciones, old.gramos, old.registro_id) then
    if new.alimento_id is not null or new.receta_id is not null then
      new.nombre := old.nombre;
      new.kcal := old.kcal;
      new.proteinas_g := old.proteinas_g;
      new.carbohidratos_g := old.carbohidratos_g;
      new.grasas_g := old.grasas_g;
    end if;
    return new;
  end if;

  select * into v_registro from public.registro_comida r where r.id = new.registro_id;

  if tg_op = 'INSERT' or new.registro_id <> old.registro_id then
    perform privado.exigir(
      (select count(*) from public.item_registro_comida i where i.registro_id = new.registro_id and i.id <> new.id) < 50,
      'DATOS_INVALIDOS');
  end if;

  -- C-55b: lo cargado desde la dieta conserva los valores congelados que ya traía.
  if tg_op = 'INSERT' and new.carga_id is not null then
    return new;
  end if;

  if new.alimento_id is not null then
    if tg_op = 'INSERT' or new.alimento_id is distinct from old.alimento_id then
      perform privado.exigir(privado.alimento_permitido(new.alimento_id, v_registro.usuario_id, v_registro.gimnasio_id),
                             'ALIMENTO_NO_PERMITIDO');
    end if;
    select * into v_alimento from public.alimento a where a.id = new.alimento_id;
    if new.porcion_id is not null then
      select p.gramos into v_porcion_g from public.porcion_alimento p
       where p.id = new.porcion_id and p.alimento_id = new.alimento_id;
      perform privado.exigir(v_porcion_g is not null, 'PORCION_NO_PERMITIDA');
      perform privado.exigir(new.cantidad_porciones is not null, 'DATOS_INVALIDOS');
      new.gramos := round(new.cantidad_porciones * v_porcion_g, 1);
    end if;
    perform privado.exigir(new.gramos is not null, 'DATOS_INVALIDOS');
    new.nombre := v_alimento.nombre;
    select x.kcal, x.proteinas_g, x.carbohidratos_g, x.grasas_g
      into new.kcal, new.proteinas_g, new.carbohidratos_g, new.grasas_g
      from privado.valores_de_alimento(v_alimento, new.gramos) x;  -- C-55: la misma cuenta que la dieta
  elsif new.receta_id is not null then
    if tg_op = 'INSERT' or new.receta_id is distinct from old.receta_id then
      perform privado.exigir(privado.receta_permitida(new.receta_id, v_registro.usuario_id, v_registro.gimnasio_id),
                             'RECETA_NO_PERMITIDA');
    end if;
    perform privado.exigir(new.cantidad_porciones is not null, 'DATOS_INVALIDOS');
    select * into v_receta from public.receta r where r.id = new.receta_id;
    new.nombre := v_receta.nombre;
    new.gramos := round(new.cantidad_porciones * v_receta.gramos_porcion, 1);
    new.kcal := round(new.cantidad_porciones * v_receta.kcal_porcion, 1);
    new.proteinas_g := round(new.cantidad_porciones * v_receta.proteinas_porcion_g, 1);
    new.carbohidratos_g := round(new.cantidad_porciones * v_receta.carbohidratos_porcion_g, 1);
    new.grasas_g := round(new.cantidad_porciones * v_receta.grasas_porcion_g, 1);
  else
    perform privado.exigir(new.nombre is not null and new.kcal is not null, 'DATOS_INVALIDOS');
    new.proteinas_g := coalesce(new.proteinas_g, 0);
    new.carbohidratos_g := coalesce(new.carbohidratos_g, 0);
    new.grasas_g := coalesce(new.grasas_g, 0);
  end if;
  return new;
end;
$$;

create function public.cargar_comida_de_dieta(p_gimnasio uuid, p_dia integer, p_momento public.momento_comida,
                                              p_repetir boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_dieta uuid;
  v_hoy date;
  v_registro uuid;
  v_antes timestamptz;
  v_carga uuid := gen_random_uuid();
  v_cargados integer;
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[]), 'NO_ES_MIEMBRO');
  perform privado.exigir_cadena_activa(p_gimnasio);
  perform privado.exigir(p_momento is not null and coalesce(p_dia between 1 and 7, false), 'DATOS_INVALIDOS');
  -- Lo mismo que para agregar un alimento a mano: consentimiento, tutor y membresía.
  perform privado.exigir(privado.puede_escribir_nutricion(v_uid, p_gimnasio), 'SIN_CONSENTIMIENTO');
  select d.id into v_dieta from public.dieta d
   where d.socio_id = v_uid and d.gimnasio_id = p_gimnasio and d.estado = 'publicada';
  perform privado.exigir(v_dieta is not null, 'SIN_DIETA');
  perform privado.exigir(exists (select 1 from public.dieta_item i
                                  where i.dieta_id = v_dieta and i.dia = p_dia and i.momento = p_momento
                                    and i.alimento_id is not null), 'SIN_ITEMS');

  v_hoy := privado.dia_cadena(p_gimnasio);
  -- La misma llave que agregar_a_comida: dos toques no crean dos comidas.
  perform pg_advisory_xact_lock(hashtextextended(concat_ws('|', v_uid, p_gimnasio, v_hoy, p_momento), 0));
  select r.id into v_registro from public.registro_comida r
   where r.usuario_id = v_uid and r.gimnasio_id = p_gimnasio and r.fecha_local = v_hoy
     and r.momento = p_momento and r.borrado_en is null
   order by r.creado_en
   limit 1;

  select min(i.creado_en) into v_antes from public.item_registro_comida i
   where i.registro_id = v_registro and i.carga_id is not null and i.dieta_dia = p_dia;
  if v_antes is not null and not coalesce(p_repetir, false) then
    return jsonb_build_object('resultado', 'YA_CARGADA', 'cargadaEn', v_antes);
  end if;

  if v_registro is null then
    insert into public.registro_comida (usuario_id, gimnasio_id, fecha_local, momento)
    values (v_uid, p_gimnasio, v_hoy, p_momento)
    returning id into v_registro;
  end if;

  insert into public.item_registro_comida (registro_id, alimento_id, porcion_id, cantidad_porciones, gramos, origen,
                                           nombre, kcal, proteinas_g, carbohidratos_g, grasas_g,
                                           carga_id, dieta_dia, gramos_dieta, creado_en)
  select v_registro, i.alimento_id, i.porcion_id, i.cantidad_porciones, i.gramos, 'dieta',
         i.nombre, i.kcal, i.proteinas_g, i.carbohidratos_g, i.grasas_g,
         v_carga, p_dia, i.gramos, clock_timestamp()
    from public.dieta_item i
   where i.dieta_id = v_dieta and i.dia = p_dia and i.momento = p_momento and i.alimento_id is not null
   order by i.orden;
  get diagnostics v_cargados = row_count;

  return jsonb_build_object(
    'resultado', 'OK', 'cargaId', v_carga, 'cargados', v_cargados,
    'salteados', (select coalesce(jsonb_agg(i.nombre order by i.orden), '[]'::jsonb) from public.dieta_item i
                   where i.dieta_id = v_dieta and i.dia = p_dia and i.momento = p_momento and i.alimento_id is null));
end;
$$;

create function public.deshacer_carga_de_dieta(p_carga uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_borrados integer;
begin
  delete from public.item_registro_comida i
   using public.registro_comida r
   where i.carga_id = p_carga and r.id = i.registro_id and r.usuario_id = v_uid
     and r.fecha_local = privado.dia_cadena(r.gimnasio_id)
     and privado.puede_escribir_nutricion(r.usuario_id, r.gimnasio_id);
  get diagnostics v_borrados = row_count;
  perform privado.exigir(v_borrados > 0, 'CARGA_NO_DISPONIBLE');
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Secciones y déficit en el vínculo
-- -----------------------------------------------------------------------------
alter table public.vinculo_nutricionista
  add column secciones text[] not null default '{}'
    check (secciones <@ array['fotos', 'peso', 'medidas', 'fotos_progreso']),
  add column secciones_cambiadas_en timestamptz,
  add column deficit_habilitado_en timestamptz,
  add column deficit_habilitado_por uuid references public.perfil (id) on delete set null;

create function privado.limpiar_vinculo_terminado() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.deficit_habilitado_en := null;
  new.deficit_habilitado_por := null;
  return new;
end;
$$;
create trigger vinculo_nutricionista_limpia_deficit before update of terminado_en on public.vinculo_nutricionista
  for each row when (new.terminado_en is not null) execute function privado.limpiar_vinculo_terminado();

-- Versión del texto de `compartir_nutricionista` que habilita lo opcional (igual que packages/shared).
create function privado.version_nutricionista() returns text
language sql immutable set search_path = '' as $$ select '2026-12-provisorio-2'::text $$;

create function public.compartir_con_nutricionista(p_gimnasio uuid, p_secciones text[]) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  c_orden constant text[] := array['fotos', 'peso', 'medidas', 'fotos_progreso'];
  v public.vinculo_nutricionista;
  v_s text[];
  v_nuevas text[];
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[]), 'NO_ES_MIEMBRO');
  select * into v from public.vinculo_nutricionista x
   where x.socio_id = v_uid and x.gimnasio_id = p_gimnasio and x.terminado_en is null for update;
  perform privado.exigir(v.id is not null, 'SIN_NUTRICIONISTA');
  select coalesce(array_agg(s order by array_position(c_orden, s)), '{}') into v_s
    from (select distinct unnest(p_secciones) as s) u;
  perform privado.exigir(v_s <@ c_orden, 'SECCIONES_INVALIDAS');
  select coalesce(array_agg(s), '{}') into v_nuevas from unnest(v_s) as s where s <> all (v.secciones);

  -- Apagar siempre se puede; prender algo pide todo lo que lo habilita.
  if cardinality(v_nuevas) > 0 then
    perform privado.exigir_cadena_activa(p_gimnasio);
    perform privado.exigir(privado.nutricionista_de(v_uid, p_gimnasio) is not null, 'SIN_CONSENTIMIENTO');
    perform privado.exigir(exists (
      select 1 from public.consentimiento co
       where co.usuario_id = v_uid and co.gimnasio_id = p_gimnasio and co.tipo = 'compartir_nutricionista'
         and co.retirado_en is null and co.version_texto = privado.version_nutricionista()),
      'CONSENTIMIENTO_DESACTUALIZADO');
    perform privado.exigir(not ('fotos_progreso' = any (v_nuevas) and privado.es_menor(v_uid, p_gimnasio)),
                           'SECCIONES_INVALIDAS');
    perform privado.exigir(not (v_nuevas && array['medidas', 'fotos_progreso'])
                             or privado.tiene_consentimiento(v_uid, p_gimnasio, 'medidas_corporales'),
                           'SIN_CONSENTIMIENTO');
  end if;

  update public.vinculo_nutricionista
     set secciones = v_s,
         secciones_cambiadas_en = case when v_s is distinct from secciones then now() else secciones_cambiadas_en end
   where id = v.id;
end;
$$;

create or replace function public.mi_nutricionista(p_gimnasio uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[]), 'NO_ES_MIEMBRO');
  return jsonb_build_object(
    'disponibles', (select count(*) from public.nutricionistas_disponibles(p_gimnasio)),
    'vinculo', (
      select jsonb_build_object(
               'nutricionistaId', v.nutricionista_id,
               'nombre', coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'),
               'apellido', coalesce(pc.apellido, u.raw_user_meta_data ->> 'apellido'),
               'sedes', coalesce((select jsonb_agg(s.nombre order by s.nombre)
                                    from public.membresia m
                                    join public.membresia_sede ms on ms.membresia_id = m.id and ms.baja_en is null
                                    join public.sede s on s.id = ms.sede_id
                                   where m.usuario_id = v.nutricionista_id and m.gimnasio_id = p_gimnasio
                                     and m.rol = 'nutricionista'), '[]'::jsonb),
               'desde', v.creado_en,
               'ultimoAcceso', v.ultimo_acceso_en,
               'atiende', privado.atiende_a(v.nutricionista_id, v_uid, p_gimnasio),
               'secciones', to_jsonb(v.secciones),
               'deficitHabilitadoEn', v.deficit_habilitado_en)
        from public.vinculo_nutricionista v
        join auth.users u on u.id = v.nutricionista_id
        left join public.perfil_cadena pc on pc.usuario_id = v.nutricionista_id and pc.gimnasio_id = v.gimnasio_id
       where v.socio_id = v_uid and v.gimnasio_id = p_gimnasio and v.terminado_en is null));
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Datos compartidos (C-33 y C-55b)
-- -----------------------------------------------------------------------------
create function privado.medidas_de(p_usuario uuid, p_gimnasio uuid, p_desde date, p_hasta date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'fecha', m.fecha, 'pesoKg', m.peso_kg, 'grasaPct', m.grasa_pct, 'cinturaCm', m.cintura_cm,
           'caderaCm', m.cadera_cm, 'brazoCm', m.brazo_cm, 'piernaCm', m.pierna_cm,
           'zonas', (select coalesce(jsonb_agg(jsonb_build_object('nombre', z.nombre, 'tipo', z.tipo, 'valor', v.valor)
                                     order by z.orden, z.nombre), '[]'::jsonb)
                       from public.valor_zona_medida v join public.zona_medida z on z.id = v.zona_id
                      where v.medida_id = m.id)) order by m.fecha desc), '[]'::jsonb)
    from public.medida_corporal m
   where m.usuario_id = p_usuario and m.gimnasio_id = p_gimnasio and m.fecha between p_desde and p_hasta
$$;

create function privado.fotos_progreso_de(p_usuario uuid, p_gimnasio uuid, p_desde date, p_hasta date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('fecha', f.fecha, 'pose', f.pose, 'ruta', f.storage_path)
           order by f.fecha desc, f.pose), '[]'::jsonb)
    from public.foto_progreso f
   where f.usuario_id = p_usuario and f.gimnasio_id = p_gimnasio and f.confirmada_en is not null
     and f.fecha between p_desde and p_hasta
$$;

-- Un peso por día: el de la medición (si sus medidas siguen consentidas) o el del último entrenamiento.
create function privado.peso_de(p_usuario uuid, p_gimnasio uuid, p_desde date, p_hasta date, p_zona text,
                                p_con_medidas boolean) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('fecha', x.fecha, 'kg', x.kg) order by x.fecha), '[]'::jsonb)
    from (
      select distinct on (t.fecha) t.fecha, t.kg
        from (
          select m.fecha, m.peso_kg as kg, 1 as prioridad, m.fecha::timestamptz as cuando
            from public.medida_corporal m
           where p_con_medidas and m.usuario_id = p_usuario and m.gimnasio_id = p_gimnasio
             and m.peso_kg is not null and m.fecha between p_desde and p_hasta
          union all
          select (e.inicio at time zone p_zona)::date, e.peso_corporal_kg, 2, e.inicio
            from public.entrenamiento e
           where e.usuario_id = p_usuario and e.gimnasio_id = p_gimnasio and e.borrado_en is null
             and e.fin is not null and e.peso_corporal_kg is not null
             and (e.inicio at time zone p_zona)::date between p_desde and p_hasta
        ) t
       order by t.fecha, t.prioridad, t.cuando desc
    ) x
$$;

create or replace function public.ficha_socio_nutricion(p_gimnasio uuid, p_socio uuid, p_dias integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_hoy date;
  v_desde date;
  vin public.vinculo_nutricionista;
  v_cuerpo boolean;
  v_menor boolean;
  v_zona text;
  v_r jsonb;
begin
  perform privado.exigir(p_dias between 1 and 90, 'RANGO_INVALIDO');
  -- La misma respuesta para "no existe" y "no te eligió" (D4).
  if privado.nutricionista_de(p_socio, p_gimnasio) is distinct from v_uid then
    return jsonb_build_object('resultado', 'NO_DISPONIBLE');
  end if;
  update public.vinculo_nutricionista set aperturas = aperturas + 1, ultimo_acceso_en = now()
   where socio_id = p_socio and gimnasio_id = p_gimnasio and terminado_en is null;
  v_hoy := privado.dia_cadena(p_gimnasio);
  v_desde := v_hoy - (p_dias - 1);

  select * into vin from public.vinculo_nutricionista x
   where x.socio_id = p_socio and x.gimnasio_id = p_gimnasio and x.terminado_en is null;
  v_cuerpo := privado.tiene_consentimiento(p_socio, p_gimnasio, 'medidas_corporales');
  v_menor := privado.es_menor(p_socio, p_gimnasio);
  select g.zona_horaria into v_zona from public.gimnasio g where g.id = p_gimnasio;

  v_r := jsonb_build_object(
    'resultado', 'OK',
    'secciones', to_jsonb(vin.secciones),
    'deficitHabilitado', vin.deficit_habilitado_en is not null,
    'deficitHabilitadoEn', vin.deficit_habilitado_en,
    'tutorAutorizadoEn', case when v_menor then (select pc.tutor_autorizado_en from public.perfil_cadena pc
                                                  where pc.usuario_id = p_socio and pc.gimnasio_id = p_gimnasio) end,
    'hoy', v_hoy, 'desde', v_desde,
    'nombre', (select concat_ws(' ', pc.nombre, pc.apellido) from public.perfil_cadena pc
                where pc.usuario_id = p_socio and pc.gimnasio_id = p_gimnasio),
    'sedes', (select coalesce(jsonb_agg(distinct s.nombre), '[]'::jsonb)
                from public.membresia mn
                join public.membresia_sede sn on sn.membresia_id = mn.id and sn.baja_en is null
                join public.membresia_sede ss on ss.sede_id = sn.sede_id and ss.baja_en is null
                join public.membresia ms on ms.id = ss.membresia_id and ms.rol = 'socio'
                join public.sede s on s.id = sn.sede_id
               where mn.usuario_id = v_uid and mn.gimnasio_id = p_gimnasio and mn.rol = 'nutricionista'
                 and ms.usuario_id = p_socio),
    'esMenor', privado.es_menor(p_socio, p_gimnasio),
    'vinculoDesde', (select v.creado_en from public.vinculo_nutricionista v
                      where v.socio_id = p_socio and v.gimnasio_id = p_gimnasio and v.terminado_en is null),
    'comidas', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'fecha', r.fecha_local, 'momento', r.momento, 'momentoNombre', r.momento_nombre,
               'items', (select coalesce(jsonb_agg(jsonb_build_object(
                           'nombre', i.nombre, 'gramos', i.gramos, 'kcal', i.kcal, 'proteinasG', i.proteinas_g,
                           'carbohidratosG', i.carbohidratos_g, 'grasasG', i.grasas_g, 'origen', i.origen,
                           'conCambios', i.origen = 'dieta' and i.gramos is distinct from i.gramos_dieta) order by i.creado_en, i.id), '[]'::jsonb)
                           from public.item_registro_comida i where i.registro_id = r.id))
             || case when 'fotos' = any (vin.secciones) then coalesce((
                  select jsonb_build_object('fotoRuta', f.storage_path) from public.foto_comida f
                   where f.registro_id = r.id and f.usuario_id = p_socio and f.gimnasio_id = p_gimnasio
                     and f.descartada_en is null), '{}'::jsonb) else '{}'::jsonb end
             order by r.fecha_local desc, r.momento, r.creado_en), '[]'::jsonb)
        from public.registro_comida r
       where r.usuario_id = p_socio and r.gimnasio_id = p_gimnasio and r.borrado_en is null
         and r.fecha_local between v_desde and v_hoy),
    'agua', (
      select coalesce(jsonb_agg(jsonb_build_object('fecha', w.fecha_local, 'ml', w.ml) order by w.fecha_local desc), '[]'::jsonb)
        from (select fecha_local, sum(ml) as ml from public.registro_agua
               where usuario_id = p_socio and gimnasio_id = p_gimnasio and fecha_local between v_desde and v_hoy
               group by fecha_local) w),
    'metas', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'vigenteDesde', m.vigente_desde, 'tipoDia', m.tipo_dia, 'kcal', m.kcal, 'proteinasG', m.proteinas_g,
               'carbohidratosG', m.carbohidratos_g, 'grasasG', m.grasas_g, 'aguaMl', m.agua_ml,
               'objetivo', m.objetivo, 'origen', m.origen) order by m.vigente_desde), '[]'::jsonb)
        from public.meta_nutricional m
       where m.usuario_id = p_socio and m.gimnasio_id = p_gimnasio and m.vigente_desde <= v_hoy),
    'publicada', (select jsonb_build_object('nombre', d.nombre, 'publicadaEn', d.publicada_en)
                    from public.dieta d where d.socio_id = p_socio and d.gimnasio_id = p_gimnasio and d.estado = 'publicada'),
    'borrador', (select jsonb_build_object('nombre', d.nombre, 'actualizadaEn', d.actualizada_en)
                   from public.dieta d where d.socio_id = p_socio and d.gimnasio_id = p_gimnasio and d.estado = 'borrador'));

  -- C-55b: solo lo que el socio prendió. Lo apagado no viaja.
  if 'peso' = any (vin.secciones) then
    v_r := v_r || jsonb_build_object('peso', privado.peso_de(p_socio, p_gimnasio, v_desde, v_hoy, v_zona, v_cuerpo));
  end if;
  if v_cuerpo and 'medidas' = any (vin.secciones) then
    v_r := v_r || jsonb_build_object('medidas', privado.medidas_de(p_socio, p_gimnasio, v_desde, v_hoy));
  end if;
  if v_cuerpo and 'fotos_progreso' = any (vin.secciones) and not v_menor then
    v_r := v_r || jsonb_build_object('fotosProgreso', privado.fotos_progreso_de(p_socio, p_gimnasio, v_desde, v_hoy));
  end if;
  return v_r;
end;
$$;

create or replace function public.leer_diario_profesional(p_acceso uuid, p_desde date, p_hasta date) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  a public.acceso_profesional;
  v_desde date;
  v_hasta date;
  v_zona text;
  v_nutricion boolean;
  v_cuerpo boolean;
  v_menor boolean;
  v_r jsonb;
begin
  perform privado.exigir(p_desde is not null and p_hasta is not null and p_hasta >= p_desde and p_hasta - p_desde <= 365,
                         'RANGO_INVALIDO');
  a := privado.acceso_del_profesional(p_acceso);
  if a.id is null then
    return jsonb_build_object('resultado', 'NO_DISPONIBLE');
  end if;
  update public.acceso_profesional set accesos = accesos + 1, ultimo_acceso_en = now() where id = a.id;

  select g.zona_horaria into v_zona from public.gimnasio g where g.id = a.gimnasio_id;
  v_desde := greatest(p_desde, a.historial_desde);
  v_hasta := least(p_hasta, privado.dia_cadena(a.gimnasio_id));
  v_menor := privado.es_menor(a.socio_id, a.gimnasio_id);
  v_nutricion := privado.tiene_consentimiento(a.socio_id, a.gimnasio_id, 'registro_nutricional');
  v_cuerpo := privado.tiene_consentimiento(a.socio_id, a.gimnasio_id, 'medidas_corporales');

  v_r := jsonb_build_object(
    'resultado', 'OK',
    'accesoId', a.id, 'gimnasioId', a.gimnasio_id,
    'cadena', (select g.nombre from public.gimnasio g where g.id = a.gimnasio_id),
    'nombre', (select concat_ws(' ', pc.nombre, pc.apellido) from public.perfil_cadena pc
                where pc.usuario_id = a.socio_id and pc.gimnasio_id = a.gimnasio_id),
    'desde', v_desde, 'hasta', v_hasta, 'venceEn', a.vence_en, 'secciones', to_jsonb(a.secciones),
    'puedeEditarMetas', a.puede_editar_metas, 'esMenor', v_menor,
    'deficitHabilitado', a.deficit_habilitado_en is not null,
    'cadenaActiva', privado.gimnasio_activo(a.gimnasio_id));

  if v_nutricion and 'comidas' = any (a.secciones) then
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
         where r.usuario_id = a.socio_id and r.gimnasio_id = a.gimnasio_id and r.borrado_en is null
           and r.fecha_local between v_desde and v_hasta),
      'agua', (
        select coalesce(jsonb_agg(jsonb_build_object('fecha', w.fecha_local, 'ml', w.ml) order by w.fecha_local desc), '[]'::jsonb)
          from (select fecha_local, sum(ml) as ml from public.registro_agua
                 where usuario_id = a.socio_id and gimnasio_id = a.gimnasio_id and fecha_local between v_desde and v_hasta
                 group by fecha_local) w),
      'metas', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'vigenteDesde', m.vigente_desde, 'tipoDia', m.tipo_dia, 'kcal', m.kcal, 'proteinasG', m.proteinas_g,
                 'carbohidratosG', m.carbohidratos_g, 'grasasG', m.grasas_g, 'aguaMl', m.agua_ml,
                 'objetivo', m.objetivo, 'origen', m.origen) order by m.vigente_desde), '[]'::jsonb)
          from public.meta_nutricional m
         where m.usuario_id = a.socio_id and m.gimnasio_id = a.gimnasio_id and m.vigente_desde <= v_hasta),
      'diasConEntreno', (
        select coalesce(jsonb_agg(distinct (e.inicio at time zone v_zona)::date), '[]'::jsonb)
          from public.entrenamiento e
         where e.usuario_id = a.socio_id and e.gimnasio_id = a.gimnasio_id and e.borrado_en is null
           and e.fin is not null and (e.inicio at time zone v_zona)::date between v_desde and v_hasta));

    if 'fotos' = any (a.secciones) then
      v_r := v_r || jsonb_build_object('fotos', (
        select coalesce(jsonb_agg(jsonb_build_object('fecha', r.fecha_local, 'momento', r.momento, 'ruta', f.storage_path)
                 order by r.fecha_local desc, r.momento), '[]'::jsonb)
          from public.foto_comida f join public.registro_comida r on r.id = f.registro_id
         where f.usuario_id = a.socio_id and f.gimnasio_id = a.gimnasio_id and f.descartada_en is null
           and r.borrado_en is null and r.fecha_local between v_desde and v_hasta));
    end if;
  end if;

  if 'peso' = any (a.secciones) then
    v_r := v_r || jsonb_build_object('peso', (
      select coalesce(jsonb_agg(jsonb_build_object('fecha', p.fecha, 'kg', p.kg) order by p.fecha), '[]'::jsonb)
        from (select distinct on ((e.inicio at time zone v_zona)::date)
                     (e.inicio at time zone v_zona)::date as fecha, e.peso_corporal_kg as kg
                from public.entrenamiento e
               where e.usuario_id = a.socio_id and e.gimnasio_id = a.gimnasio_id and e.borrado_en is null
                 and e.fin is not null and e.peso_corporal_kg is not null
                 and (e.inicio at time zone v_zona)::date between v_desde and v_hasta
               order by (e.inicio at time zone v_zona)::date, e.inicio desc) p));
  end if;

  if 'entrenamientos' = any (a.secciones) then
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
       where e.usuario_id = a.socio_id and e.gimnasio_id = a.gimnasio_id and e.borrado_en is null
         and e.fin is not null and (e.inicio at time zone v_zona)::date between v_desde and v_hasta));
  end if;

  -- Medidas y fotos de progreso: RN-CO-06. Sin notas. Las fotos de un menor no existen (C-34).
  if v_cuerpo and 'medidas' = any (a.secciones) then
    v_r := v_r || jsonb_build_object('medidas', privado.medidas_de(a.socio_id, a.gimnasio_id, v_desde, v_hasta));
  end if;
  if v_cuerpo and 'fotos_progreso' = any (a.secciones) and not v_menor then
    v_r := v_r || jsonb_build_object('fotosProgreso', privado.fotos_progreso_de(a.socio_id, a.gimnasio_id, v_desde, v_hasta));
  end if;
  return v_r;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. «Bajar grasa» en menores (D7)
-- -----------------------------------------------------------------------------
-- Vale con un profesional externo vigente o con el nutricionista de la cadena vigente.
create or replace function privado.deficit_habilitado(p_usuario uuid, p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.acceso_profesional a
                  where a.socio_id = p_usuario and a.gimnasio_id = p_gimnasio
                    and a.puede_editar_metas and a.deficit_habilitado_en is not null
                    and privado.acceso_valido(a))
      or exists (select 1 from public.vinculo_nutricionista v
                  where v.socio_id = p_usuario and v.gimnasio_id = p_gimnasio and v.terminado_en is null
                    and v.deficit_habilitado_en is not null
                    and v.nutricionista_id = privado.nutricionista_de(p_usuario, p_gimnasio))
$$;

alter table public.notificacion drop constraint notificacion_referencia;
alter table public.notificacion add constraint notificacion_referencia check (
  (tipo::text = 'aviso' and aviso_id is not null and comentario_id is null and semana is null and analisis_id is null and acceso_profesional_id is null)
  or (tipo::text = 'comentario' and comentario_id is not null and aviso_id is null and semana is null and analisis_id is null and acceso_profesional_id is null)
  or (tipo::text = 'resumen' and semana is not null and aviso_id is null and comentario_id is null and analisis_id is null and acceso_profesional_id is null)
  or (tipo::text = 'analisis_ia' and analisis_id is not null and aviso_id is null and comentario_id is null and semana is null and acceso_profesional_id is null)
  or (tipo::text = 'meta_profesional' and acceso_profesional_id is not null and motivo is not null
      and aviso_id is null and comentario_id is null and semana is null and analisis_id is null)
  or (tipo::text = 'fin_de_servicio' and semana is not null and aviso_id is null and comentario_id is null
      and analisis_id is null and acceso_profesional_id is null)
  -- C-55 y C-55b: sin contenido ni referencia.
  or (tipo::text in ('dieta', 'meta_nutricionista', 'deficit_nutricionista') and aviso_id is null and comentario_id is null
      and semana is null and analisis_id is null and acceso_profesional_id is null and motivo is null));

create or replace function privado.estado_push_inicial(p_usuario uuid, p_gimnasio uuid, p_tipo public.tipo_notificacion)
returns public.estado_push
language sql stable security definer set search_path = '' as $$
  select case
    when (p_tipo::text in ('analisis_ia', 'meta_profesional', 'fin_de_servicio', 'dieta', 'meta_nutricionista', 'deficit_nutricionista')
          or coalesce((select case p_tipo::text when 'aviso' then pr.avisos when 'comentario' then pr.comentarios else pr.resumen end
                         from public.preferencia_notificacion pr where pr.usuario_id = p_usuario and pr.gimnasio_id = p_gimnasio), true))
         and exists (select 1 from public.dispositivo_push d where d.usuario_id = p_usuario and d.gimnasio_id = p_gimnasio)
    then 'pendiente'::public.estado_push else 'omitida'::public.estado_push end;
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
    select r.id, d.expo_token, r.tipo::text,
           case when r.tipo::text = 'fin_de_servicio' then g.nombre else a.titulo end,
           case when r.tipo::text = 'fin_de_servicio' then r.semana::text else a.cuerpo end,
           coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'),
           -- Siempre hay referencia: para el fin de servicio, la cadena.
           coalesce(r.aviso_id, r.comentario_id, r.analisis_id, r.acceso_profesional_id,
                    case when r.tipo::text in ('fin_de_servicio', 'dieta', 'meta_nutricionista', 'deficit_nutricionista') then r.gimnasio_id end),  -- C-55b
           case when r.analisis_id is null then null else ai.estado = 'ok' end
      from reclamadas r
      join public.dispositivo_push d on d.usuario_id = r.usuario_id and d.gimnasio_id = r.gimnasio_id
      join public.gimnasio g on g.id = r.gimnasio_id
      left join public.aviso a on a.id = r.aviso_id
      left join public.comentario c on c.id = r.comentario_id
      left join public.analisis_ia ai on ai.id = r.analisis_id
      left join auth.users u on u.id = c.autor_id
      left join public.perfil_cadena pc on pc.usuario_id = c.autor_id and pc.gimnasio_id = r.gimnasio_id;
end;
$$;

create function public.habilitar_deficit_menor_nutricionista(p_gimnasio uuid, p_socio uuid, p_habilitado boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.exigir_mi_socio(p_gimnasio, p_socio);
  v_cambios integer;
begin
  perform privado.exigir(privado.es_menor(p_socio, p_gimnasio), 'NO_ES_MENOR');
  update public.vinculo_nutricionista
     set deficit_habilitado_en = case when coalesce(p_habilitado, false) then now() end,
         deficit_habilitado_por = case when coalesce(p_habilitado, false) then v_uid end
   where socio_id = p_socio and gimnasio_id = p_gimnasio and terminado_en is null
     and (deficit_habilitado_en is not null) <> coalesce(p_habilitado, false);
  get diagnostics v_cambios = row_count;
  if v_cambios > 0 then
    perform privado.avisar_nutricion(p_socio, p_gimnasio, 'deficit_nutricionista');
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Datos del titular (D9)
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
    -- C-55: con quién compartió y las dietas que le publicaron (no los borradores).
    ['vinculos_nutricionista', 'select id, nutricionista_id, creado_en, terminado_en, aperturas, ultimo_acceso_en, secciones, secciones_cambiadas_en, deficit_habilitado_en from public.vinculo_nutricionista where socio_id = $1 and gimnasio_id = $2 order by creado_en'],
    ['dietas', 'select id, autor_id, nombre, indicaciones, estado, publicada_en from public.dieta where socio_id = $1 and gimnasio_id = $2 and publicada_en is not null order by publicada_en'],
    ['items_dieta', 'select i.* from public.dieta_item i join public.dieta d on d.id = i.dieta_id where d.socio_id = $1 and d.gimnasio_id = $2 and d.publicada_en is not null order by d.publicada_en, i.dia, i.momento, i.orden'],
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
    ['medidas_corporales', 'select * from public.medida_corporal where usuario_id = $1 and gimnasio_id = $2 order by fecha'],
    ['zonas_medida', 'select * from public.zona_medida where usuario_id = $1 and gimnasio_id = $2 order by orden'],
    ['valores_zona_medida',
     'select v.* from public.valor_zona_medida v join public.medida_corporal m on m.id = v.medida_id
       where m.usuario_id = $1 and m.gimnasio_id = $2 order by m.fecha'],
    ['fotos_progreso', 'select * from public.foto_progreso where usuario_id = $1 and gimnasio_id = $2 order by fecha, creada_en'],
    ['accesos_profesional',
     'select id, profesional_id, secciones, historial_desde, puede_editar_metas, deficit_habilitado_en, vence_en, revocado_en,
             accesos, ultimo_acceso_en, creado_en from public.acceso_profesional where socio_id = $1 and gimnasio_id = $2 order by creado_en'],
    ['invitaciones_profesional',
     'select id, email, secciones, historial_desde, puede_editar_metas, dias, vence_en, enviada_en, aceptada_en, revocada_en, creada_en
        from public.invitacion_profesional where socio_id = $1 and gimnasio_id = $2 order by creada_en'],
    ['perfil_social',
     'select id, alias, creado_en, (select count(*) from public.seguimiento_social s
          where s.gimnasio_id = ps.gimnasio_id and s.seguido_id = ps.usuario_id) as seguidores
        from public.perfil_social ps where ps.usuario_id = $1 and ps.gimnasio_id = $2'],
    ['publicaciones_sociales',
     'select tipo, datos, creado_en from public.publicacion_social where usuario_id = $1 and gimnasio_id = $2 order by creado_en'],
    ['siguiendo',
     'select ps.alias, s.creado_en from public.seguimiento_social s join public.perfil_social ps
        on ps.usuario_id = s.seguido_id and ps.gimnasio_id = s.gimnasio_id
       where s.seguidor_id = $1 and s.gimnasio_id = $2 order by s.creado_en'],
    ['bloqueados',
     'select ps.alias, b.creado_en from public.bloqueo_social b join public.perfil_social ps
        on ps.usuario_id = b.bloqueado_id and ps.gimnasio_id = b.gimnasio_id
       where b.bloqueador_id = $1 and b.gimnasio_id = $2 order by b.creado_en'],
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

-- -----------------------------------------------------------------------------
-- 6. Permisos
-- -----------------------------------------------------------------------------
revoke all on function
  privado.limpiar_vinculo_terminado(), privado.version_nutricionista(),
  privado.medidas_de(uuid, uuid, date, date), privado.fotos_progreso_de(uuid, uuid, date, date),
  privado.peso_de(uuid, uuid, date, date, text, boolean)
from public, anon, authenticated;

revoke all on function
  public.cargar_comida_de_dieta(uuid, integer, public.momento_comida, boolean),
  public.deshacer_carga_de_dieta(uuid), public.compartir_con_nutricionista(uuid, text[]),
  public.habilitar_deficit_menor_nutricionista(uuid, uuid, boolean)
from public, anon;
grant execute on function
  public.cargar_comida_de_dieta(uuid, integer, public.momento_comida, boolean),
  public.deshacer_carga_de_dieta(uuid), public.compartir_con_nutricionista(uuid, text[]),
  public.habilitar_deficit_menor_nutricionista(uuid, uuid, boolean)
to authenticated;
