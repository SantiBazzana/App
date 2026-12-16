-- =============================================================================
-- C-55 parte 1: dietas del nutricionista de la cadena (CRÍTICO, aprobado por el usuario el 2026-12-16)
--
--   D6  dieta y dieta_item; un borrador y una publicada por socio.
--   D7  se guarda entera; `version` detecta dos pestañas (DIETA_CAMBIADA).
--   D8  la base congela nombre, kcal y macros con la misma cuenta del registro de comidas.
--   D9  las metas usan origen `profesional` y comparten el cuerpo con el profesional externo.
--   D10 al terminar el vínculo se borra el borrador; la publicada queda para el socio.
--   D11 avisos sin contenido.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Valores de un alimento para una cantidad (una sola cuenta para el diario y la dieta)
-- -----------------------------------------------------------------------------
create function privado.valores_de_alimento(a public.alimento, p_gramos numeric)
returns table (kcal numeric, proteinas_g numeric, carbohidratos_g numeric, grasas_g numeric)
language sql immutable set search_path = '' as $$
  select round(a.kcal_100g * p_gramos / 100, 1), round(a.proteinas_100g * p_gramos / 100, 1),
         round(a.carbohidratos_100g * p_gramos / 100, 1), round(a.grasas_100g * p_gramos / 100, 1)
$$;

-- -----------------------------------------------------------------------------
-- 2. Tablas
-- -----------------------------------------------------------------------------
create table public.dieta (
  id uuid primary key default gen_random_uuid(),
  socio_id uuid not null references public.perfil (id) on delete cascade,
  gimnasio_id uuid not null references public.gimnasio (id),
  autor_id uuid references public.perfil (id) on delete set null,
  nombre text not null check (nombre = btrim(nombre) and length(nombre) between 1 and 80),
  indicaciones text check (indicaciones is null or length(indicaciones) between 1 and 1000),
  estado text not null check (estado in ('borrador', 'publicada', 'archivada')),
  version integer not null check (version > 0),
  publicada_en timestamptz,
  creada_en timestamptz not null default now(),
  actualizada_en timestamptz not null default now()
);
create unique index dieta_borrador_uq on public.dieta (socio_id, gimnasio_id) where estado = 'borrador';
create unique index dieta_publicada_uq on public.dieta (socio_id, gimnasio_id) where estado = 'publicada';
create index dieta_socio_idx on public.dieta (socio_id, gimnasio_id);
create index dieta_gimnasio_idx on public.dieta (gimnasio_id);
create index dieta_autor_idx on public.dieta (autor_id) where autor_id is not null;

create table public.dieta_item (
  id uuid primary key default gen_random_uuid(),
  dieta_id uuid not null references public.dieta (id) on delete cascade,
  dia smallint not null check (dia between 1 and 7),
  momento public.momento_comida not null,
  orden smallint not null,
  alimento_id uuid references public.alimento (id) on delete set null,
  porcion_id uuid references public.porcion_alimento (id) on delete set null,
  porcion_nombre text,
  cantidad_porciones numeric(6, 2) check (cantidad_porciones > 0 and cantidad_porciones <= 100),
  gramos numeric(6, 1) check (gramos > 0 and gramos <= 5000),
  cantidad_texto text check (cantidad_texto is null or length(cantidad_texto) between 1 and 40),
  nombre text not null check (nombre = btrim(nombre) and length(nombre) between 1 and 120),
  kcal numeric(7, 1) check (kcal between 0 and 10000),
  proteinas_g numeric(6, 1) check (proteinas_g between 0 and 1000),
  carbohidratos_g numeric(6, 1) check (carbohidratos_g between 0 and 1000),
  grasas_g numeric(6, 1) check (grasas_g between 0 and 1000),
  nota text check (nota is null or length(nota) between 1 and 140)
);
create index dieta_item_dieta_idx on public.dieta_item (dieta_id, dia, momento, orden);
create index dieta_item_alimento_idx on public.dieta_item (alimento_id) where alimento_id is not null;
create index dieta_item_porcion_idx on public.dieta_item (porcion_id) where porcion_id is not null;

alter table public.dieta enable row level security;
alter table public.dieta force row level security;
alter table public.dieta_item enable row level security;
alter table public.dieta_item force row level security;
revoke all on public.dieta, public.dieta_item from anon, authenticated;
grant select on public.dieta, public.dieta_item to authenticated;

-- El socio lee lo publicado con las mismas condiciones que el resto de su nutrición. Nadie más.
create policy dieta_socio on public.dieta for select to authenticated
  using (estado = 'publicada' and privado.puede_ver_nutricion(socio_id, gimnasio_id));
create policy dieta_item_socio on public.dieta_item for select to authenticated
  using (exists (select 1 from public.dieta d where d.id = dieta_id and d.estado = 'publicada'
                    and privado.puede_ver_nutricion(d.socio_id, d.gimnasio_id)));

-- D10: el borrador es del nutricionista; sin vínculo se descarta.
create function privado.borrar_borrador_sin_vinculo() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.dieta where socio_id = new.socio_id and gimnasio_id = new.gimnasio_id and estado = 'borrador';
  return null;
end;
$$;
create trigger vinculo_nutricionista_borra_borrador after update of terminado_en on public.vinculo_nutricionista
  for each row when (old.terminado_en is null and new.terminado_en is not null)
  execute function privado.borrar_borrador_sin_vinculo();

-- -----------------------------------------------------------------------------
-- 3. Ayudantes
-- -----------------------------------------------------------------------------
create function privado.exigir_mi_socio(p_gimnasio uuid, p_socio uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
begin
  perform privado.exigir(privado.nutricionista_de(p_socio, p_gimnasio) is not distinct from v_uid, 'SIN_PERMISO');
  return v_uid;
end;
$$;

create function privado.items_de_dieta(p_dieta uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'dia', i.dia, 'momento', i.momento, 'alimentoId', i.alimento_id, 'porcionId', i.porcion_id,
           'porcionNombre', i.porcion_nombre, 'porcionGramos', p.gramos, 'cantidadPorciones', i.cantidad_porciones,
           'gramos', i.gramos, 'cantidadTexto', i.cantidad_texto, 'nombre', i.nombre, 'kcal', i.kcal,
           'proteinasG', i.proteinas_g, 'carbohidratosG', i.carbohidratos_g, 'grasasG', i.grasas_g, 'nota', i.nota)
         order by i.dia, i.momento, i.orden), '[]'::jsonb)
    from public.dieta_item i
    left join public.porcion_alimento p on p.id = i.porcion_id
   where i.dieta_id = p_dieta
$$;

create function privado.avisar_nutricion(p_socio uuid, p_gimnasio uuid, p_tipo public.tipo_notificacion) returns void
language sql volatile security definer set search_path = '' as $$
  insert into public.notificacion (usuario_id, gimnasio_id, tipo, push_estado)
  values (p_socio, p_gimnasio, p_tipo, privado.estado_push_inicial(p_socio, p_gimnasio, p_tipo))
$$;

-- -----------------------------------------------------------------------------
-- 4. El nutricionista
-- -----------------------------------------------------------------------------
create function public.mis_socios_nutricion(p_gimnasio uuid)
returns table (socio_id uuid, nombre text, apellido text, tiene_borrador boolean, publicada_en timestamptz,
               ultimo_registro date, desde timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio, array['nutricionista']::public.rol_membresia[]), 'SIN_PERMISO');
  return query
    select v.socio_id,
           coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'),
           coalesce(pc.apellido, u.raw_user_meta_data ->> 'apellido'),
           exists (select 1 from public.dieta d where d.socio_id = v.socio_id and d.gimnasio_id = p_gimnasio and d.estado = 'borrador'),
           (select d.publicada_en from public.dieta d
             where d.socio_id = v.socio_id and d.gimnasio_id = p_gimnasio and d.estado = 'publicada'),
           (select max(r.fecha_local) from public.registro_comida r
             where r.usuario_id = v.socio_id and r.gimnasio_id = p_gimnasio and r.borrado_en is null),
           v.creado_en
      from public.vinculo_nutricionista v
      join auth.users u on u.id = v.socio_id
      left join public.perfil_cadena pc on pc.usuario_id = v.socio_id and pc.gimnasio_id = v.gimnasio_id
     where v.gimnasio_id = p_gimnasio and v.nutricionista_id = v_uid and v.terminado_en is null
       and privado.nutricionista_de(v.socio_id, p_gimnasio) = v_uid
     order by 2, 3, 1;
end;
$$;

create function public.ficha_socio_nutricion(p_gimnasio uuid, p_socio uuid, p_dias integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_hoy date;
  v_desde date;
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

  return jsonb_build_object(
    'resultado', 'OK',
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
                           'carbohidratosG', i.carbohidratos_g, 'grasasG', i.grasas_g) order by i.creado_en, i.id), '[]'::jsonb)
                           from public.item_registro_comida i where i.registro_id = r.id))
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
end;
$$;

-- El borrador si lo hay; si no, la publicada como punto de partida; si no, vacío con versión 0.
create function public.dieta_para_editar(p_gimnasio uuid, p_socio uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  d public.dieta;
  p public.dieta;
begin
  perform privado.exigir_mi_socio(p_gimnasio, p_socio);
  select * into p from public.dieta x where x.socio_id = p_socio and x.gimnasio_id = p_gimnasio and x.estado = 'publicada';
  select * into d from public.dieta x where x.socio_id = p_socio and x.gimnasio_id = p_gimnasio and x.estado = 'borrador';
  if d.id is null then
    d := p;
  end if;
  return jsonb_build_object(
    'version', coalesce(d.version, 0),
    'esBorrador', coalesce(d.estado = 'borrador', false),
    'nombre', d.nombre, 'indicaciones', d.indicaciones,
    'items', privado.items_de_dieta(d.id),
    'publicada', case when p.id is null then null else jsonb_build_object('nombre', p.nombre, 'publicadaEn', p.publicada_en) end);
end;
$$;

create function public.guardar_dieta(p_gimnasio uuid, p_socio uuid, p_dieta jsonb, p_version integer) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.exigir_mi_socio(p_gimnasio, p_socio);
  v_nombre text := btrim(coalesce(p_dieta ->> 'nombre', ''));
  v_indicaciones text := nullif(btrim(coalesce(p_dieta ->> 'indicaciones', '')), '');
  v_items jsonb := p_dieta -> 'items';
  v_borrador public.dieta;
  v_actual integer;
  v_id uuid;
  v record;
  v_alimento public.alimento;
  v_porcion public.porcion_alimento;
  v_gramos numeric;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_socio::text || p_gimnasio::text, 55));
  perform privado.exigir(length(v_nombre) between 1 and 80 and coalesce(length(v_indicaciones), 0) <= 1000, 'DATOS_INVALIDOS');
  perform privado.exigir(jsonb_typeof(v_items) = 'array', 'DATOS_INVALIDOS');
  perform privado.exigir(jsonb_array_length(v_items) <= 300, 'DATOS_INVALIDOS');
  perform privado.exigir(not exists (
    select 1 from jsonb_array_elements(v_items) e group by e ->> 'dia', e ->> 'momento' having count(*) > 15), 'DATOS_INVALIDOS');

  select * into v_borrador from public.dieta x
   where x.socio_id = p_socio and x.gimnasio_id = p_gimnasio and x.estado = 'borrador' for update;
  v_actual := coalesce(v_borrador.version,
    (select x.version from public.dieta x where x.socio_id = p_socio and x.gimnasio_id = p_gimnasio and x.estado = 'publicada'), 0);
  perform privado.exigir(p_version is not distinct from v_actual, 'DIETA_CAMBIADA');

  if v_borrador.id is null then
    insert into public.dieta (socio_id, gimnasio_id, autor_id, nombre, indicaciones, estado, version)
    values (p_socio, p_gimnasio, v_uid, v_nombre, v_indicaciones, 'borrador', v_actual + 1)
    returning id into v_id;
  else
    v_id := v_borrador.id;
    update public.dieta set nombre = v_nombre, indicaciones = v_indicaciones, autor_id = v_uid,
           version = v_actual + 1, actualizada_en = now()
     where id = v_id;
    delete from public.dieta_item where dieta_id = v_id;
  end if;

  for v in select e, n from jsonb_array_elements(v_items) with ordinality as t(e, n) loop
    perform privado.exigir(coalesce((v.e ->> 'dia') ~ '^[1-7]$'
      and (v.e ->> 'momento') in ('desayuno', 'almuerzo', 'merienda', 'cena', 'colacion'), false), 'DATOS_INVALIDOS');
    if v.e ->> 'alimentoId' is not null then
      select * into v_alimento from public.alimento a
       where a.id = (v.e ->> 'alimentoId')::uuid and a.ambito = 'global' and a.borrado_en is null;
      perform privado.exigir(v_alimento.id is not null, 'ALIMENTO_NO_PERMITIDO');
      v_porcion := null;
      if v.e ->> 'porcionId' is not null then
        select * into v_porcion from public.porcion_alimento x
         where x.id = (v.e ->> 'porcionId')::uuid and x.alimento_id = v_alimento.id;
        perform privado.exigir(v_porcion.id is not null, 'PORCION_NO_PERMITIDA');
        v_gramos := round((v.e ->> 'cantidadPorciones')::numeric * v_porcion.gramos, 1);
      else
        v_gramos := (v.e ->> 'gramos')::numeric;
      end if;
      perform privado.exigir(coalesce(v_gramos > 0 and v_gramos <= 5000, false), 'DATOS_INVALIDOS');
      insert into public.dieta_item (dieta_id, dia, momento, orden, alimento_id, porcion_id, porcion_nombre,
        cantidad_porciones, gramos, nombre, kcal, proteinas_g, carbohidratos_g, grasas_g, nota)
      select v_id, (v.e ->> 'dia')::smallint, (v.e ->> 'momento')::public.momento_comida, v.n, v_alimento.id, v_porcion.id,
             v_porcion.nombre, case when v_porcion.id is null then null else (v.e ->> 'cantidadPorciones')::numeric end,
             v_gramos, v_alimento.nombre, x.kcal, x.proteinas_g, x.carbohidratos_g, x.grasas_g,
             nullif(btrim(coalesce(v.e ->> 'nota', '')), '')
        from privado.valores_de_alimento(v_alimento, v_gramos) x;
    else
      insert into public.dieta_item (dieta_id, dia, momento, orden, nombre, cantidad_texto, kcal, proteinas_g,
        carbohidratos_g, grasas_g, nota)
      values (v_id, (v.e ->> 'dia')::smallint, (v.e ->> 'momento')::public.momento_comida, v.n,
        btrim(coalesce(v.e ->> 'nombre', '')), nullif(btrim(coalesce(v.e ->> 'cantidadTexto', '')), ''),
        (v.e ->> 'kcal')::numeric, (v.e ->> 'proteinasG')::numeric, (v.e ->> 'carbohidratosG')::numeric,
        (v.e ->> 'grasasG')::numeric, nullif(btrim(coalesce(v.e ->> 'nota', '')), ''));
    end if;
  end loop;
  return v_actual + 1;
exception
  when check_violation or invalid_text_representation or numeric_value_out_of_range or not_null_violation then
    raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
end;
$$;

create function public.publicar_dieta(p_gimnasio uuid, p_socio uuid, p_version integer) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  d public.dieta;
begin
  perform privado.exigir_mi_socio(p_gimnasio, p_socio);
  perform pg_advisory_xact_lock(hashtextextended(p_socio::text || p_gimnasio::text, 55));
  select * into d from public.dieta x
   where x.socio_id = p_socio and x.gimnasio_id = p_gimnasio and x.estado = 'borrador' for update;
  perform privado.exigir(coalesce(d.version = p_version, false), 'DIETA_CAMBIADA');
  perform privado.exigir(exists (select 1 from public.dieta_item i where i.dieta_id = d.id), 'DIETA_VACIA');
  update public.dieta set estado = 'archivada' where socio_id = p_socio and gimnasio_id = p_gimnasio and estado = 'publicada';
  update public.dieta set estado = 'publicada', publicada_en = now(), actualizada_en = now() where id = d.id;
  perform privado.avisar_nutricion(p_socio, p_gimnasio, 'dieta');
end;
$$;

create function public.quitar_dieta(p_gimnasio uuid, p_socio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir_mi_socio(p_gimnasio, p_socio);
  update public.dieta set estado = 'archivada', actualizada_en = now()
   where socio_id = p_socio and gimnasio_id = p_gimnasio and estado = 'publicada';
  if found then
    perform privado.avisar_nutricion(p_socio, p_gimnasio, 'dieta');
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. El socio
-- -----------------------------------------------------------------------------
create function public.mi_dieta(p_gimnasio uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  d public.dieta;
begin
  perform privado.exigir(privado.puede_ver_nutricion(v_uid, p_gimnasio), 'SIN_PERMISO');
  select * into d from public.dieta x where x.socio_id = v_uid and x.gimnasio_id = p_gimnasio and x.estado = 'publicada';
  if d.id is null then
    return jsonb_build_object('dieta', null, 'seguimiento', false);
  end if;
  return jsonb_build_object(
    'seguimiento', coalesce(privado.nutricionista_de(v_uid, p_gimnasio) = d.autor_id, false),
    'dieta', jsonb_build_object(
      'nombre', d.nombre, 'indicaciones', d.indicaciones, 'publicadaEn', d.publicada_en,
      'autor', (select concat_ws(' ', coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'),
                                      coalesce(pc.apellido, u.raw_user_meta_data ->> 'apellido'))
                  from auth.users u
                  left join public.perfil_cadena pc on pc.usuario_id = u.id and pc.gimnasio_id = p_gimnasio
                 where u.id = d.autor_id),
      'items', privado.items_de_dieta(d.id)));
end;
$$;

create function public.quitar_mi_dieta(p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
begin
  perform privado.exigir(privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[]), 'NO_ES_MIEMBRO');
  update public.dieta set estado = 'archivada', actualizada_en = now()
   where socio_id = v_uid and gimnasio_id = p_gimnasio and estado = 'publicada';
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. Metas (D9): un solo cuerpo para el profesional externo y el nutricionista de la cadena
-- -----------------------------------------------------------------------------
create function privado.escribir_metas(p_socio uuid, p_gimnasio uuid, p_config jsonb, p_editor uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_metas jsonb := p_config -> 'metas';
  v_tipos text[];
  v_fecha date;
begin
  perform privado.exigir(coalesce(jsonb_typeof(v_metas) = 'array', false), 'DATOS_INVALIDOS');
  select array_agg(m ->> 'tipoDia' order by m ->> 'tipoDia') into v_tipos from jsonb_array_elements(v_metas) as m;
  perform privado.exigir(coalesce(v_tipos = array['todos'] or v_tipos = array['descanso', 'entreno'], false), 'DATOS_INVALIDOS');

  v_fecha := privado.dia_cadena(p_gimnasio);
  delete from public.meta_nutricional
   where usuario_id = p_socio and gimnasio_id = p_gimnasio and vigente_desde = v_fecha;
  insert into public.meta_nutricional (usuario_id, gimnasio_id, vigente_desde, tipo_dia, kcal, proteinas_g, carbohidratos_g,
                                       grasas_g, agua_ml, objetivo, origen, editada_por)
  select p_socio, p_gimnasio, v_fecha, (m ->> 'tipoDia')::public.tipo_dia, (m ->> 'kcal')::integer,
         (m ->> 'proteinasG')::numeric, (m ->> 'carbohidratosG')::numeric, (m ->> 'grasasG')::numeric,
         (m ->> 'aguaMl')::integer, (p_config ->> 'objetivo')::public.objetivo_nutricional, 'profesional', p_editor
    from jsonb_array_elements(v_metas) as m;
end;
$$;

create or replace function public.guardar_meta_profesional(p_acceso uuid, p_config jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  a public.acceso_profesional;
begin
  a := privado.acceso_del_profesional(p_acceso);
  perform privado.exigir(a.id is not null, 'ACCESO_NO_DISPONIBLE');
  perform privado.exigir(a.puede_editar_metas, 'SIN_PERMISO_METAS');
  perform privado.exigir(privado.gimnasio_activo(a.gimnasio_id), 'CADENA_SUSPENDIDA');
  perform privado.exigir(privado.tiene_consentimiento(a.socio_id, a.gimnasio_id, 'registro_nutricional'), 'SIN_CONSENTIMIENTO');
  perform privado.escribir_metas(a.socio_id, a.gimnasio_id, p_config, v_uid);

  insert into public.notificacion (usuario_id, gimnasio_id, tipo, acceso_profesional_id, motivo, push_estado)
  values (a.socio_id, a.gimnasio_id, 'meta_profesional', a.id, 'metas',
          privado.estado_push_inicial(a.socio_id, a.gimnasio_id, 'meta_profesional'));
end;
$$;

create function public.guardar_meta_nutricionista(p_gimnasio uuid, p_socio uuid, p_config jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.exigir_mi_socio(p_gimnasio, p_socio);
begin
  perform privado.escribir_metas(p_socio, p_gimnasio, p_config, v_uid);
  perform privado.avisar_nutricion(p_socio, p_gimnasio, 'meta_nutricionista');
end;
$$;

-- -----------------------------------------------------------------------------
-- 7. Avisos, registro de comidas y datos del titular (reemplazan versiones previas; lo nuevo dice C-55)
-- -----------------------------------------------------------------------------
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
  -- C-55: sin contenido ni referencia.
  or (tipo::text in ('dieta', 'meta_nutricionista') and aviso_id is null and comentario_id is null and semana is null
      and analisis_id is null and acceso_profesional_id is null and motivo is null));

create or replace function privado.estado_push_inicial(p_usuario uuid, p_gimnasio uuid, p_tipo public.tipo_notificacion)
returns public.estado_push
language sql stable security definer set search_path = '' as $$
  select case
    when (p_tipo::text in ('analisis_ia', 'meta_profesional', 'fin_de_servicio', 'dieta', 'meta_nutricionista')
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
                    case when r.tipo::text in ('fin_de_servicio', 'dieta', 'meta_nutricionista') then r.gimnasio_id end),  -- C-55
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

create or replace function privado.calcular_item_comida() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_registro public.registro_comida;
  v_alimento public.alimento;
  v_receta public.receta;
  v_porcion_g numeric;
begin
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

create or replace function privado.borrar_persona_en_cadena(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform set_config('app.borrando_titular', 'on', true);

  delete from public.foto_comida where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from privado.consumo_ia where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  -- C-55: sus dietas y vínculos; lo que armó como nutricionista queda sin autor.
  delete from public.dieta where socio_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.vinculo_nutricionista where (socio_id = p_usuario or nutricionista_id = p_usuario) and gimnasio_id = p_gimnasio;
  update public.dieta set autor_id = null where autor_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.registro_comida where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.registro_agua where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.meta_nutricional where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.comida_guardada where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.favorito_nutricion where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.receta where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.alimento where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  delete from public.perfil_social where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  delete from public.participacion_desafio where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.logro_usuario where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.record_personal where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.entrenamiento where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.asignacion_rutina where socio_id = p_usuario and gimnasio_id = p_gimnasio;
  update public.rutina set origen_rutina_id = null
   where origen_rutina_id in (select id from public.rutina where usuario_id = p_usuario and gimnasio_id = p_gimnasio)
     and usuario_id is distinct from p_usuario;
  delete from public.rutina where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.carpeta_rutina where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.ejercicio where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  delete from public.foto_progreso where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.medida_corporal where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.zona_medida where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  delete from public.enlace_compartido where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.acceso_profesional where (socio_id = p_usuario or profesional_id = p_usuario) and gimnasio_id = p_gimnasio;
  delete from public.invitacion_profesional where socio_id = p_usuario and gimnasio_id = p_gimnasio;
  update public.meta_nutricional set editada_por = null where editada_por = p_usuario and gimnasio_id = p_gimnasio;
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

create or replace function privado.borrar_contenido_cadena(p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_tabla text;
begin
  perform set_config('app.borrando_titular', 'on', true);
  delete from public.maquina_ejercicio me
   using public.maquina m where m.id = me.maquina_id and m.gimnasio_id = p_gimnasio;
  -- El orden respeta las claves foráneas. Si se suma una tabla con `gimnasio_id`, va acá
  -- (lo controla 700_baja_de_cadena.test.sql).
  foreach v_tabla in array array[
    'public.intento_codigo_tutor', 'public.pedido_autorizacion_tutor', 'public.autorizacion_tutor',
    'public.notificacion', 'public.aviso', 'public.dispositivo_push', 'public.preferencia_notificacion',
    'public.enlace_compartido', 'public.acceso_profesional', 'public.invitacion_profesional',
    'public.publicacion_social', 'public.seguimiento_social', 'public.bloqueo_social', 'public.perfil_social',
    'public.analisis_ia', 'public.foto_comida', 'privado.consumo_ia', 'privado.gasto_ia', 'privado.pedido_informe',
    'public.participacion_desafio', 'public.desafio', 'public.logro_usuario', 'public.record_personal',
    'public.entrenamiento', 'public.asignacion_rutina', 'public.rutina', 'public.carpeta_rutina', 'public.maquina',
    'public.dieta', 'public.vinculo_nutricionista', 'public.registro_comida', 'public.registro_agua', 'public.meta_nutricional', 'public.comida_guardada',
    'public.favorito_nutricion', 'public.receta', 'public.alimento', 'public.ejercicio',
    'public.foto_progreso', 'public.medida_corporal', 'public.zona_medida',
    'public.consentimiento', 'public.perfil_cadena', 'public.invitacion', 'public.lote_alta',
    'public.membresia', 'public.sede'
  ] loop
    execute format('delete from %s where gimnasio_id = $1', v_tabla) using p_gimnasio;
  end loop;
  perform set_config('app.borrando_titular', 'off', true);
end;
$$;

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
    ['vinculos_nutricionista', 'select id, nutricionista_id, creado_en, terminado_en, aperturas, ultimo_acceso_en from public.vinculo_nutricionista where socio_id = $1 and gimnasio_id = $2 order by creado_en'],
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
-- 8. Permisos de ejecución
-- -----------------------------------------------------------------------------
revoke all on function
  privado.valores_de_alimento(public.alimento, numeric), privado.borrar_borrador_sin_vinculo(),
  privado.exigir_mi_socio(uuid, uuid), privado.items_de_dieta(uuid),
  privado.avisar_nutricion(uuid, uuid, public.tipo_notificacion), privado.escribir_metas(uuid, uuid, jsonb, uuid)
  from public, anon, authenticated;
revoke all on function
  public.mis_socios_nutricion(uuid), public.ficha_socio_nutricion(uuid, uuid, integer), public.dieta_para_editar(uuid, uuid),
  public.guardar_dieta(uuid, uuid, jsonb, integer), public.publicar_dieta(uuid, uuid, integer), public.quitar_dieta(uuid, uuid),
  public.mi_dieta(uuid), public.quitar_mi_dieta(uuid), public.guardar_meta_nutricionista(uuid, uuid, jsonb)
  from public, anon;
grant execute on function
  public.mis_socios_nutricion(uuid), public.ficha_socio_nutricion(uuid, uuid, integer), public.dieta_para_editar(uuid, uuid),
  public.guardar_dieta(uuid, uuid, jsonb, integer), public.publicar_dieta(uuid, uuid, integer), public.quitar_dieta(uuid, uuid),
  public.mi_dieta(uuid), public.quitar_mi_dieta(uuid), public.guardar_meta_nutricionista(uuid, uuid, jsonb)
  to authenticated;
