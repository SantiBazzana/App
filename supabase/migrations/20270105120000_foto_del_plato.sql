-- C-29 mobile-foto-plato-ia-confirmacion (aprobado por el usuario el 2026-12-14)
--   D3  foto_comida guarda el día y el momento elegidos, y si se descartó
--   D4  confirmar_comida_ia: única vía para crear ítems `ia`, todo junto o nada
--   D5  una foto por comida: la segunda suma los ítems y queda descartada
--   D7  fotos_por_revisar y los análisis en la bandeja
-- Descartar no borra la fila: borrarla se lleva sus análisis y devolvería la cuota diaria. La app
-- borra el archivo y la limpieza de C-27 (24 h sin comida) borra la fila.
-- Diseño: openspec/changes/c-29-mobile-foto-plato-ia-confirmacion/design.md

-- -----------------------------------------------------------------------------
-- 1. Columnas (D3)
-- -----------------------------------------------------------------------------
alter table public.foto_comida
  add column fecha_local date check (fecha_local between date '2000-01-01' and current_date + 1),
  add column momento public.momento_comida,
  add column descartada_en timestamptz;
grant insert (fecha_local, momento) on public.foto_comida to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Confirmar (D4, D5, RN-IA-05)
-- -----------------------------------------------------------------------------
-- p_items: 1 a 50 de
--   { alimentoId, gramos, confianza? }                      valores de la base (los calcula el trigger)
--   { nombre, gramos, kcal, proteinas?, carbohidratos?, grasas?, confianza }   estimado por la IA
-- Con `confianza` el ítem es `ia`; sin ella, lo sumó el socio (`manual`).
-- Errores (P0001): FOTO_AJENA, SIN_ACCESO_NUTRICION, FOTO_NO_DISPONIBLE, ANALISIS_NO_LISTO,
--   DATOS_INVALIDOS, ALIMENTO_NO_PERMITIDO.
create function public.confirmar_comida_ia(p_foto uuid, p_fecha date, p_momento public.momento_comida, p_items jsonb)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_foto public.foto_comida;
  v_registro uuid;
  v_item jsonb;
  v_vincular boolean;
begin
  select * into v_foto from public.foto_comida f where f.id = p_foto and f.usuario_id = v_uid for update;
  perform privado.exigir(found, 'FOTO_AJENA');
  perform privado.exigir(privado.puede_escribir_nutricion(v_uid, v_foto.gimnasio_id), 'SIN_ACCESO_NUTRICION');
  perform privado.exigir(v_foto.registro_id is null and v_foto.descartada_en is null, 'FOTO_NO_DISPONIBLE');
  perform privado.exigir(
    exists (select 1 from public.analisis_ia a where a.foto_id = p_foto and a.estado = 'ok'), 'ANALISIS_NO_LISTO');
  perform privado.exigir(
    p_fecha is not null and p_momento is not null and jsonb_typeof(p_items) = 'array', 'DATOS_INVALIDOS');
  perform privado.exigir(jsonb_array_length(p_items) between 1 and 50, 'DATOS_INVALIDOS');

  -- El mismo lock que agregar_a_comida: no se crean dos comidas del mismo momento.
  perform pg_advisory_xact_lock(hashtextextended(concat_ws('|', v_uid, v_foto.gimnasio_id, p_fecha, p_momento), 0));
  select r.id into v_registro from public.registro_comida r
   where r.usuario_id = v_uid and r.gimnasio_id = v_foto.gimnasio_id and r.fecha_local = p_fecha
     and r.momento = p_momento and r.borrado_en is null
   order by r.creado_en
   limit 1;
  if v_registro is null then
    insert into public.registro_comida (usuario_id, gimnasio_id, fecha_local, momento)
    values (v_uid, v_foto.gimnasio_id, p_fecha, p_momento)
    returning id into v_registro;
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    perform privado.exigir(jsonb_typeof(v_item) = 'object' and v_item ->> 'gramos' is not null, 'DATOS_INVALIDOS');
    if v_item ->> 'alimentoId' is not null then
      -- Nombre y valores salen de la base (trigger de C-20), que también valida el alimento.
      insert into public.item_registro_comida (registro_id, alimento_id, gramos, origen, confianza_ia)
      values (v_registro, (v_item ->> 'alimentoId')::uuid, (v_item ->> 'gramos')::numeric,
              case when v_item ->> 'confianza' is null then 'manual' else 'ia' end::public.origen_item_comida,
              (v_item ->> 'confianza')::numeric);
    else
      perform privado.exigir(
        nullif(btrim(v_item ->> 'nombre'), '') is not null and v_item ->> 'kcal' is not null
        and v_item ->> 'confianza' is not null, 'DATOS_INVALIDOS');
      insert into public.item_registro_comida
        (registro_id, gramos, origen, confianza_ia, nombre, kcal, proteinas_g, carbohidratos_g, grasas_g)
      values (v_registro, (v_item ->> 'gramos')::numeric, 'ia', (v_item ->> 'confianza')::numeric,
              btrim(v_item ->> 'nombre'), (v_item ->> 'kcal')::numeric,
              coalesce((v_item ->> 'proteinas')::numeric, 0), coalesce((v_item ->> 'carbohidratos')::numeric, 0),
              coalesce((v_item ->> 'grasas')::numeric, 0));
    end if;
  end loop;

  v_vincular := not exists (select 1 from public.foto_comida f where f.registro_id = v_registro);
  if v_vincular then
    update public.foto_comida set registro_id = v_registro where id = p_foto;
  else
    update public.foto_comida set descartada_en = now() where id = p_foto;
  end if;

  return jsonb_build_object(
    'registroId', v_registro,
    'fotoVinculada', v_vincular,
    'archivoABorrar', case when v_vincular then null else v_foto.storage_path end);
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Descartar: devuelve la ruta del archivo que la app borra de Storage
-- -----------------------------------------------------------------------------
create function public.descartar_foto_comida(p_foto uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_foto public.foto_comida;
begin
  select * into v_foto from public.foto_comida f where f.id = p_foto and f.usuario_id = v_uid for update;
  perform privado.exigir(found, 'FOTO_AJENA');
  perform privado.exigir(privado.puede_ver_nutricion(v_uid, v_foto.gimnasio_id), 'SIN_ACCESO_NUTRICION');
  perform privado.exigir(v_foto.registro_id is null, 'FOTO_NO_DISPONIBLE');
  update public.foto_comida set descartada_en = coalesce(descartada_en, now()) where id = p_foto;
  return v_foto.storage_path;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. Fotos por revisar (D7): bajo la RLS del titular; 24 h, el plazo de la limpieza
-- -----------------------------------------------------------------------------
create function public.fotos_por_revisar(p_gimnasio uuid)
returns table (foto_id uuid, fecha_local date, momento public.momento_comida, storage_path text,
               estado text, creado_en timestamptz)
language sql stable security invoker set search_path = '' as $$
  select f.id, f.fecha_local, f.momento, f.storage_path, a.estado::text, f.creado_en
    from public.foto_comida f
    cross join lateral (
      select x.estado from public.analisis_ia x where x.foto_id = f.id order by x.creado_en desc, x.id limit 1) a
   where f.usuario_id = (select auth.uid()) and f.gimnasio_id = p_gimnasio
     and f.registro_id is null and f.descartada_en is null
     and f.creado_en >= now() - interval '24 hours'
     and a.estado <> 'error'
   order by f.creado_en desc;
$$;

revoke all on function public.confirmar_comida_ia(uuid, date, public.momento_comida, jsonb),
  public.descartar_foto_comida(uuid), public.fotos_por_revisar(uuid) from public, anon;
grant execute on function public.confirmar_comida_ia(uuid, date, public.momento_comida, jsonb),
  public.descartar_foto_comida(uuid), public.fotos_por_revisar(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 5. Bandeja (D7): incluye los análisis terminados
-- -----------------------------------------------------------------------------
drop function public.mis_notificaciones(uuid, timestamptz, uuid, integer);
create function public.mis_notificaciones(
  p_gimnasio uuid, p_antes_creado timestamptz default null, p_antes_id uuid default null, p_limite integer default 20
)
returns table (
  id uuid, tipo text, titulo text, cuerpo text, texto text, autor_nombre text, autor_apellido text,
  semana date, entrenamiento_id uuid, creada_en timestamptz, leida_en timestamptz,
  analisis_id uuid, analisis_ok boolean
)
language sql stable security definer set search_path = '' as $$
  select n.id, n.tipo::text, a.titulo, a.cuerpo, c.texto,
         coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'), coalesce(pc.apellido, u.raw_user_meta_data ->> 'apellido'),
         n.semana, c.entrenamiento_id, n.creada_en, n.leida_en,
         n.analisis_id, case when n.analisis_id is null then null else ai.estado = 'ok' end
    from public.notificacion n
    left join public.aviso a on a.id = n.aviso_id
    left join public.comentario c on c.id = n.comentario_id
    left join public.analisis_ia ai on ai.id = n.analisis_id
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
revoke all on function public.mis_notificaciones(uuid, timestamptz, uuid, integer) from public, anon;
grant execute on function public.mis_notificaciones(uuid, timestamptz, uuid, integer) to authenticated;

create or replace function public.notificaciones_sin_leer(p_gimnasio uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from public.notificacion n
   where n.usuario_id = (select auth.uid()) and n.gimnasio_id = p_gimnasio and n.leida_en is null
     and n.creada_en >= now() - interval '60 days' and privado.es_miembro(p_gimnasio);
$$;
