-- =============================================================================
-- C-44 superadmin-plataforma-ui (ALTO, propuesta aprobada por el usuario el 2026-12-13)
--   D1  Análisis con IA como interruptor por cadena (sin planes elegibles ni excepción por cadena).
--   D2  Estados con reglas y baja reversible (el borrado real es C-54).
--   D3  Catálogo global: ejercicios y alimentos con borrado lógico y marca de "editado en la plataforma".
--   D4  Auditoría de consentimientos de solo lectura.
-- Diseño: openspec/changes/c-44-superadmin-plataforma-ui/design.md
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Columnas y registro de acciones
-- -----------------------------------------------------------------------------
alter table public.gimnasio add column ia_habilitada boolean not null default false;
alter table public.gimnasio drop column limite_ia_diario;

-- Solo las escribe la plataforma: no se agregan a las columnas con permiso de escritura.
alter table public.ejercicio add column editado_en_plataforma boolean not null default false;
alter table public.alimento add column editado_en_plataforma boolean not null default false;

alter table public.accion_plataforma drop constraint accion_plataforma_accion_check;
alter table public.accion_plataforma add constraint accion_plataforma_accion_check check (accion in (
  'crear_cadena', 'cambiar_estado_cadena', 'cambiar_plan', 'actualizar_marca',
  'crear_sede', 'cerrar_sede', 'reabrir_sede',
  'alta_jefe_admin', 'baja_jefe_admin',
  'crear_invitacion', 'revocar_invitacion', 'alta_masiva', 'reenviar_invitaciones',
  'modulo_maquinas',
  'cambiar_ia', 'dar_de_baja_cadena', 'reactivar_cadena',
  'crear_ejercicio_global', 'editar_ejercicio_global', 'borrar_ejercicio_global',
  'crear_alimento_global', 'editar_alimento_global', 'verificar_alimento_global', 'borrar_alimento_global',
  'consultar_consentimientos'));

-- -----------------------------------------------------------------------------
-- 2. Cadenas: sin plan, con IA (D1)
-- -----------------------------------------------------------------------------
drop function public.admin_plataforma_crear_cadena(text, text, uuid);
drop function public.admin_plataforma_cambiar_plan(uuid, uuid);

create function public.admin_plataforma_crear_cadena(p_nombre text, p_slug text, p_ia boolean default false)
returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id uuid;
  v_slug text := lower(trim(coalesce(p_slug, '')));
  v_ia boolean := coalesce(p_ia, false);
begin
  perform privado.exigir_superadmin();
  perform privado.exigir(length(trim(coalesce(p_nombre, ''))) between 1 and 120, 'NOMBRE_INVALIDO');
  perform privado.exigir(v_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(v_slug) <= 60
                         and v_slug = trim(coalesce(p_slug, '')), 'SLUG_INVALIDO');
  perform privado.exigir(not exists (select 1 from public.gimnasio g where g.slug = v_slug), 'SLUG_EN_USO');

  insert into public.gimnasio (nombre, slug, ia_habilitada) values (trim(p_nombre), v_slug, v_ia)
  returning id into v_id;
  perform privado.registrar_accion('crear_cadena', v_id, jsonb_build_object('slug', v_slug, 'ia', v_ia));
  return v_id;
end;
$$;

-- Solo activa ⇄ suspendida. La baja y su reversión tienen operaciones propias (D2).
create or replace function public.admin_plataforma_cambiar_estado_cadena(p_gimnasio uuid, p_estado public.estado_gimnasio)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_anterior public.estado_gimnasio;
begin
  perform privado.exigir_superadmin();
  select g.estado into v_anterior from public.gimnasio g where g.id = p_gimnasio for update;
  perform privado.exigir(found, 'CADENA_INEXISTENTE');
  perform privado.exigir(
    p_estado in ('activo', 'suspendido') and v_anterior in ('activo', 'suspendido') and p_estado <> v_anterior,
    'ESTADO_INVALIDO');
  update public.gimnasio set estado = p_estado where id = p_gimnasio;
  perform privado.registrar_accion('cambiar_estado_cadena', p_gimnasio,
    jsonb_build_object('de', v_anterior, 'a', p_estado));
end;
$$;

create function public.admin_plataforma_cambiar_ia(p_gimnasio uuid, p_activo boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_anterior boolean;
begin
  perform privado.exigir_superadmin();
  perform privado.exigir(p_activo is not null, 'DATOS_INVALIDOS');
  select g.ia_habilitada into v_anterior from public.gimnasio g where g.id = p_gimnasio for update;
  perform privado.exigir(found, 'CADENA_INEXISTENTE');
  update public.gimnasio set ia_habilitada = p_activo where id = p_gimnasio;
  perform privado.registrar_accion('cambiar_ia', p_gimnasio, jsonb_build_object('de', v_anterior, 'a', p_activo));
end;
$$;

-- La baja deja la cadena en solo lectura (gimnasio_activo = false) y no borra nada.
create function public.admin_plataforma_dar_de_baja_cadena(p_gimnasio uuid, p_slug text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_slug text;
  v_anterior public.estado_gimnasio;
begin
  perform privado.exigir_superadmin();
  select g.slug, g.estado into v_slug, v_anterior from public.gimnasio g where g.id = p_gimnasio for update;
  perform privado.exigir(found, 'CADENA_INEXISTENTE');
  perform privado.exigir(v_anterior in ('activo', 'suspendido'), 'ESTADO_INVALIDO');
  perform privado.exigir(p_slug is not null and p_slug = v_slug, 'CONFIRMACION_INVALIDA');
  update public.gimnasio set estado = 'baja' where id = p_gimnasio;
  perform privado.registrar_accion('dar_de_baja_cadena', p_gimnasio, jsonb_build_object('de', v_anterior, 'a', 'baja'));
end;
$$;

create function public.admin_plataforma_reactivar_cadena(p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_anterior public.estado_gimnasio;
begin
  perform privado.exigir_superadmin();
  select g.estado into v_anterior from public.gimnasio g where g.id = p_gimnasio for update;
  perform privado.exigir(found, 'CADENA_INEXISTENTE');
  perform privado.exigir(v_anterior = 'baja', 'ESTADO_INVALIDO');
  update public.gimnasio set estado = 'activo' where id = p_gimnasio;
  perform privado.registrar_accion('reactivar_cadena', p_gimnasio, jsonb_build_object('de', 'baja', 'a', 'activo'));
end;
$$;

-- Lista para la pantalla de cadenas (incluye las dadas de baja: la pantalla las filtra).
drop function public.admin_plataforma_cadenas();
create function public.admin_plataforma_cadenas()
returns table (id uuid, nombre text, slug text, estado public.estado_gimnasio, ia_habilitada boolean,
               sedes integer, socios integer, jefes text[], creado_en timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  return query
    select g.id, g.nombre, g.slug, g.estado, g.ia_habilitada,
           (select count(*)::int from public.sede s where s.gimnasio_id = g.id),
           (select count(*)::int from public.membresia m
             where m.gimnasio_id = g.id and m.rol = 'socio' and m.estado = 'activa'),
           coalesce((select array_agg(j.nombre order by j.nombre)
                       from (select coalesce(nullif(trim(concat_ws(' ',
                                      coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'),
                                      coalesce(pc.apellido, u.raw_user_meta_data ->> 'apellido'))), ''), u.email::text) as nombre
                               from public.membresia m
                               join auth.users u on u.id = m.usuario_id
                               left join public.perfil_cadena pc on pc.usuario_id = m.usuario_id and pc.gimnasio_id = m.gimnasio_id
                              where m.gimnasio_id = g.id and m.rol = 'jefe_admin' and m.estado = 'activa') j), '{}'),
           g.creado_en
      from public.gimnasio g
     order by g.nombre;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Ejercicios globales (D3)
-- -----------------------------------------------------------------------------
-- p_datos: { nombre, equipamiento, musculoPrimario, musculosSecundarios[]?, tipo, instrucciones?, erroresComunes? }
create function public.admin_plataforma_guardar_ejercicio(p_id uuid, p_datos jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_nombre text;
  v_equipamiento public.equipamiento;
  v_primario public.musculo;
  v_secundarios public.musculo[];
  v_tipo public.tipo_ejercicio;
  v_instrucciones text;
  v_errores text;
  v_actual public.ejercicio;
  v_clave text;
  v_base text;
  v_n integer := 1;
  v_id uuid;
begin
  perform privado.exigir_superadmin();
  perform privado.exigir(p_datos is not null and jsonb_typeof(p_datos) = 'object', 'DATOS_INVALIDOS');
  begin
    v_nombre := btrim(coalesce(p_datos ->> 'nombre', ''));
    v_equipamiento := (p_datos ->> 'equipamiento')::public.equipamiento;
    v_primario := (p_datos ->> 'musculoPrimario')::public.musculo;
    v_tipo := (p_datos ->> 'tipo')::public.tipo_ejercicio;
    v_secundarios := coalesce(
      array(select jsonb_array_elements_text(coalesce(p_datos -> 'musculosSecundarios', '[]')))::public.musculo[], '{}');
  exception when invalid_text_representation or invalid_parameter_value or datatype_mismatch or null_value_not_allowed then
    raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
  end;
  v_instrucciones := nullif(btrim(coalesce(p_datos ->> 'instrucciones', '')), '');
  v_errores := nullif(btrim(coalesce(p_datos ->> 'erroresComunes', '')), '');
  perform privado.exigir(
    length(v_nombre) between 1 and 80
    and v_equipamiento is not null and v_primario is not null and v_tipo is not null
    and not (v_primario = any (v_secundarios))
    and privado.musculos_sin_repetir(v_secundarios)
    and (v_instrucciones is null or length(v_instrucciones) <= 4000)
    and (v_errores is null or length(v_errores) <= 4000),
    'DATOS_INVALIDOS');
  perform privado.exigir(
    not exists (select 1 from public.ejercicio e
                 where e.ambito = 'global' and e.borrado_en is null
                   and privado.normalizar(e.nombre) = privado.normalizar(v_nombre)
                   and e.id is distinct from p_id),
    'NOMBRE_EN_USO');

  if p_id is null then
    v_base := trim(both '-' from regexp_replace(privado.normalizar(v_nombre), '[^a-z0-9]+', '-', 'g'));
    perform privado.exigir(v_base <> '', 'DATOS_INVALIDOS');
    v_clave := v_base;
    while exists (select 1 from public.ejercicio e where e.clave = v_clave) loop
      v_n := v_n + 1;
      v_clave := v_base || '-' || v_n;
    end loop;
    insert into public.ejercicio (ambito, clave, nombre, equipamiento, musculo_primario, musculos_secundarios,
                                  tipo, instrucciones, errores_comunes, editado_en_plataforma)
    values ('global', v_clave, v_nombre, v_equipamiento, v_primario, v_secundarios, v_tipo,
            v_instrucciones, v_errores, true)
    returning id into v_id;
    perform privado.registrar_accion('crear_ejercicio_global', null,
      jsonb_build_object('ejercicioId', v_id, 'clave', v_clave));
    return v_id;
  end if;

  select * into v_actual from public.ejercicio e
   where e.id = p_id and e.ambito = 'global' and e.borrado_en is null for update;
  perform privado.exigir(found, 'EJERCICIO_INEXISTENTE');
  -- El historial de series depende del tipo: no cambia si ya se usa.
  perform privado.exigir(
    v_tipo = v_actual.tipo
    or not (exists (select 1 from public.ejercicio_de_rutina r where r.ejercicio_id = p_id)
            or exists (select 1 from public.ejercicio_de_entrenamiento x where x.ejercicio_id = p_id)),
    'TIPO_EN_USO');
  update public.ejercicio
     set nombre = v_nombre, equipamiento = v_equipamiento, musculo_primario = v_primario,
         musculos_secundarios = v_secundarios, tipo = v_tipo, instrucciones = v_instrucciones,
         errores_comunes = v_errores, editado_en_plataforma = true
   where id = p_id;
  perform privado.registrar_accion('editar_ejercicio_global', null,
    jsonb_build_object('ejercicioId', p_id, 'clave', v_actual.clave));
  return p_id;
end;
$$;

create function public.admin_plataforma_borrar_ejercicio(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_clave text;
begin
  perform privado.exigir_superadmin();
  update public.ejercicio set borrado_en = now()
   where id = p_id and ambito = 'global' and borrado_en is null
  returning clave into v_clave;
  perform privado.exigir(found, 'EJERCICIO_INEXISTENTE');
  perform privado.registrar_accion('borrar_ejercicio_global', null,
    jsonb_build_object('ejercicioId', p_id, 'clave', v_clave));
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. Alimentos globales (D3)
-- -----------------------------------------------------------------------------
-- p_datos: { nombre, marca?, categoria, kcal, proteinas, carbohidratos, grasas, fibra?, azucares?, sodioMg?,
--            sinonimos[]?, porciones: [{ nombre, gramos }]? }
create function public.admin_plataforma_guardar_alimento(p_id uuid, p_datos jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_nombre text;
  v_marca text;
  v_categoria public.categoria_alimento;
  v_kcal numeric;
  v_prot numeric;
  v_carb numeric;
  v_gras numeric;
  v_fibra numeric;
  v_azuc numeric;
  v_sodio numeric;
  v_sinonimos text[];
  v_porciones jsonb;
  v_porcion jsonb;
  v_porcion_nombre text;
  v_porcion_gramos numeric;
  v_nombres text[] := '{}';
  v_id uuid := p_id;
begin
  perform privado.exigir_superadmin();
  perform privado.exigir(p_datos is not null and jsonb_typeof(p_datos) = 'object', 'DATOS_INVALIDOS');
  begin
    v_nombre := btrim(coalesce(p_datos ->> 'nombre', ''));
    v_marca := nullif(btrim(coalesce(p_datos ->> 'marca', '')), '');
    v_categoria := (p_datos ->> 'categoria')::public.categoria_alimento;
    v_kcal := (p_datos ->> 'kcal')::numeric;
    v_prot := (p_datos ->> 'proteinas')::numeric;
    v_carb := (p_datos ->> 'carbohidratos')::numeric;
    v_gras := (p_datos ->> 'grasas')::numeric;
    v_fibra := (p_datos ->> 'fibra')::numeric;
    v_azuc := (p_datos ->> 'azucares')::numeric;
    v_sodio := (p_datos ->> 'sodioMg')::numeric;
    v_sinonimos := coalesce(array(select jsonb_array_elements_text(coalesce(p_datos -> 'sinonimos', '[]'))), '{}');
    v_porciones := coalesce(p_datos -> 'porciones', '[]'::jsonb);
  exception when invalid_text_representation or invalid_parameter_value or datatype_mismatch
              or numeric_value_out_of_range or null_value_not_allowed then
    raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
  end;
  perform privado.exigir(
    length(v_nombre) between 1 and 120
    and (v_marca is null or length(v_marca) <= 80)
    and v_categoria is not null
    and v_kcal between 0 and 900
    and v_prot between 0 and 100 and v_carb between 0 and 100 and v_gras between 0 and 100
    and (v_fibra is null or v_fibra between 0 and 100)
    and (v_azuc is null or v_azuc between 0 and 100)
    and (v_sodio is null or v_sodio between 0 and 100000)
    and privado.sinonimos_validos(v_sinonimos)
    and jsonb_typeof(v_porciones) = 'array' and jsonb_array_length(v_porciones) <= 20,
    'DATOS_INVALIDOS');

  -- Las porciones se validan antes de escribir nada.
  for v_porcion in select value from jsonb_array_elements(v_porciones) loop
    begin
      v_porcion_nombre := btrim(coalesce(v_porcion ->> 'nombre', ''));
      v_porcion_gramos := (v_porcion ->> 'gramos')::numeric;
    exception when invalid_text_representation or numeric_value_out_of_range then
      raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
    end;
    perform privado.exigir(length(v_porcion_nombre) between 1 and 40
      and v_porcion_gramos > 0 and v_porcion_gramos <= 5000
      and not (privado.normalizar(v_porcion_nombre) = any (v_nombres)), 'DATOS_INVALIDOS');
    v_nombres := v_nombres || privado.normalizar(v_porcion_nombre);
  end loop;

  if p_id is null then
    insert into public.alimento (ambito, nombre, marca, categoria, sinonimos, kcal_100g, proteinas_100g,
                                 carbohidratos_100g, grasas_100g, fibra_100g, azucares_100g, sodio_mg_100g,
                                 fuente, verificado, editado_en_plataforma)
    values ('global', v_nombre, v_marca, v_categoria, v_sinonimos, v_kcal, v_prot, v_carb, v_gras, v_fibra,
            v_azuc, v_sodio, 'plataforma', false, true)
    returning id into v_id;
  else
    perform 1 from public.alimento a
     where a.id = p_id and a.ambito = 'global' and a.borrado_en is null for update;
    perform privado.exigir(found, 'ALIMENTO_INEXISTENTE');
    update public.alimento
       set nombre = v_nombre, marca = v_marca, categoria = v_categoria, sinonimos = v_sinonimos,
           kcal_100g = v_kcal, proteinas_100g = v_prot, carbohidratos_100g = v_carb, grasas_100g = v_gras,
           fibra_100g = v_fibra, azucares_100g = v_azuc, sodio_mg_100g = v_sodio, editado_en_plataforma = true
     where id = p_id;
  end if;

  -- Porciones por nombre sin acentos: se agregan o actualizan; las que ya no están se borran si nadie las usa.
  for v_porcion in select value from jsonb_array_elements(v_porciones) loop
    v_porcion_nombre := btrim(v_porcion ->> 'nombre');
    v_porcion_gramos := (v_porcion ->> 'gramos')::numeric;
    update public.porcion_alimento p set nombre = v_porcion_nombre, gramos = v_porcion_gramos
     where p.alimento_id = v_id and privado.normalizar(p.nombre) = privado.normalizar(v_porcion_nombre);
    if not found then
      insert into public.porcion_alimento (alimento_id, nombre, gramos) values (v_id, v_porcion_nombre, v_porcion_gramos);
    end if;
  end loop;
  delete from public.porcion_alimento p
   where p.alimento_id = v_id
     and not (privado.normalizar(p.nombre) = any (v_nombres))
     and not exists (select 1 from public.item_registro_comida i where i.porcion_id = p.id);

  perform privado.registrar_accion(case when p_id is null then 'crear_alimento_global' else 'editar_alimento_global' end,
    null, jsonb_build_object('alimentoId', v_id));
  return v_id;
end;
$$;

create function public.admin_plataforma_verificar_alimento(p_id uuid, p_verificado boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  perform privado.exigir(p_verificado is not null, 'DATOS_INVALIDOS');
  update public.alimento set verificado = p_verificado
   where id = p_id and ambito = 'global' and borrado_en is null;
  perform privado.exigir(found, 'ALIMENTO_INEXISTENTE');
  perform privado.registrar_accion('verificar_alimento_global', null,
    jsonb_build_object('alimentoId', p_id, 'verificado', p_verificado));
end;
$$;

create function public.admin_plataforma_borrar_alimento(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  update public.alimento set borrado_en = now()
   where id = p_id and ambito = 'global' and borrado_en is null;
  perform privado.exigir(found, 'ALIMENTO_INEXISTENTE');
  perform privado.registrar_accion('borrar_alimento_global', null, jsonb_build_object('alimentoId', p_id));
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Auditoría de consentimientos (D4): solo lectura
-- -----------------------------------------------------------------------------
create function public.admin_plataforma_consentimientos_resumen(p_gimnasio uuid default null)
returns table (gimnasio_id uuid, cadena text, tipo public.tipo_consentimiento, version_texto text,
               vigentes bigint, retirados bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  return query
    select c.gimnasio_id, g.nombre, c.tipo, c.version_texto,
           count(*) filter (where c.retirado_en is null),
           count(*) filter (where c.retirado_en is not null)
      from public.consentimiento c
      join public.gimnasio g on g.id = c.gimnasio_id
     where p_gimnasio is null or c.gimnasio_id = p_gimnasio
     group by c.gimnasio_id, g.nombre, c.tipo, c.version_texto
     order by g.nombre, c.tipo, c.version_texto;
end;
$$;

-- Historial de una persona por email exacto. Registra la consulta sin el email.
create function public.admin_plataforma_consentimientos_de(p_email text)
returns table (cadena text, tipo public.tipo_consentimiento, version_texto text, otorgado_en timestamptz,
               retirado_en timestamptz, ip text, user_agent text)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_usuario uuid;
  v_resultados integer := 0;
begin
  perform privado.exigir_superadmin();
  if v_email <> '' then
    select u.id into v_usuario from auth.users u where lower(u.email::text) = v_email limit 1;
  end if;
  if v_usuario is not null then
    select count(*)::int into v_resultados from public.consentimiento c where c.usuario_id = v_usuario;
  end if;
  perform privado.registrar_accion('consultar_consentimientos', null, jsonb_build_object('resultados', v_resultados));
  if v_usuario is null then
    return;
  end if;
  return query
    select g.nombre, c.tipo, c.version_texto, c.otorgado_en, c.retirado_en, c.ip, c.user_agent
      from public.consentimiento c
      join public.gimnasio g on g.id = c.gimnasio_id
     where c.usuario_id = v_usuario
     order by g.nombre, c.otorgado_en desc;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5b. La búsqueda devuelve la fila completa de `ejercicio`: suma la columna nueva
-- -----------------------------------------------------------------------------
create or replace function public.buscar_ejercicios(
  p_gimnasio uuid,
  p_texto text default null,
  p_equipamientos public.equipamiento[] default null,
  p_musculos public.musculo[] default null,
  p_limite integer default 50,
  p_desde integer default 0
) returns setof public.ejercicio
language sql stable security invoker set search_path = '' as $$
  with parametros as (
    select nullif(privado.normalizar(coalesce(p_texto, '')), '') as texto
  ),
  candidatos as (
    select e.*,
           privado.normalizar(e.nombre) as nombre_normal
      from public.ejercicio e
     where e.borrado_en is null
       and (e.ambito = 'global' or e.gimnasio_id = p_gimnasio)
       and (p_equipamientos is null or e.equipamiento = any (p_equipamientos))
       and (p_musculos is null
            or e.musculo_primario = any (p_musculos)
            or e.musculos_secundarios && p_musculos)
  ),
  puntuados as (
    select c.*,
           case
             when p.texto is null then 0
             when c.nombre_normal like p.texto || '%' then 0
             when c.nombre_normal like '%' || p.texto || '%' then 1
             else 2
           end as rango,
           case when p.texto is null then 1
                else extensions.word_similarity(p.texto, c.nombre_normal) end as parecido
      from candidatos c, parametros p
     where p.texto is null
        or c.nombre_normal like '%' || p.texto || '%'
        -- Cada palabra buscada está en el nombre o se le parece (error de tipeo).
        or not exists (
             select 1 from unnest(string_to_array(p.texto, ' ')) as palabra
              where not (c.nombre_normal like '%' || palabra || '%'
                         or extensions.word_similarity(palabra, c.nombre_normal) >= 0.6))
  )
  select id, ambito, gimnasio_id, usuario_id, clave, nombre, equipamiento, musculo_primario,
         musculos_secundarios, tipo, instrucciones, errores_comunes, media_path, duplicado_de,
         creado_en, actualizado_en, borrado_en, editado_en_plataforma
    from puntuados
   order by rango, parecido desc, nombre_normal, id
   limit least(greatest(coalesce(p_limite, 50), 1), 100)
  offset greatest(coalesce(p_desde, 0), 0);
$$;

-- -----------------------------------------------------------------------------
-- 6. Importadores: lo editado en la plataforma queda como está (D3)
-- -----------------------------------------------------------------------------
create or replace function public.importar_ejercicios(p_ejercicios jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_item jsonb;
  v_clave text;
  v_secundarios public.musculo[];
  v_actual public.ejercicio;
  v_filas integer;
  v_insertados integer := 0;
  v_actualizados integer := 0;
  v_sin_cambios integer := 0;
  v_omitidos jsonb := '[]';
  v_tipo_distinto jsonb := '[]';
begin
  if p_ejercicios is null or jsonb_typeof(p_ejercicios) <> 'array' then
    raise exception 'LOTE_INVALIDO' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_ejercicios) > 500 then
    raise exception 'LOTE_DEMASIADO_GRANDE' using errcode = 'P0001';
  end if;
  if (select count(distinct x ->> 'clave') <> count(*) from jsonb_array_elements(p_ejercicios) x) then
    raise exception 'CLAVE_REPETIDA' using errcode = 'P0001';
  end if;

  for v_item in select value from jsonb_array_elements(p_ejercicios) loop
    v_clave := v_item ->> 'clave';
    v_secundarios := coalesce(
      array(select jsonb_array_elements_text(coalesce(v_item -> 'musculosSecundarios', '[]')))::public.musculo[], '{}');

    select * into v_actual from public.ejercicio e where e.clave = v_clave;

    if v_actual.id is null then
      insert into public.ejercicio (ambito, clave, nombre, equipamiento, musculo_primario, musculos_secundarios,
                                    tipo, instrucciones, errores_comunes)
      values ('global', v_clave, v_item ->> 'nombre', (v_item ->> 'equipamiento')::public.equipamiento,
              (v_item ->> 'musculoPrimario')::public.musculo, v_secundarios,
              (v_item ->> 'tipo')::public.tipo_ejercicio, v_item ->> 'instrucciones', v_item ->> 'erroresComunes');
      v_insertados := v_insertados + 1;
      continue;
    end if;

    -- Dado de baja o editado en la plataforma por el superadmin: queda como está.
    if v_actual.borrado_en is not null or v_actual.editado_en_plataforma then
      v_omitidos := v_omitidos || to_jsonb(v_clave);
      continue;
    end if;

    -- El tipo no cambia: se informa para que lo decida una persona.
    if v_actual.tipo is distinct from (v_item ->> 'tipo')::public.tipo_ejercicio then
      v_tipo_distinto := v_tipo_distinto || to_jsonb(v_clave);
    end if;

    -- `media_path`, `tipo` y `borrado_en` no se tocan.
    update public.ejercicio e
       set nombre = v_item ->> 'nombre',
           equipamiento = (v_item ->> 'equipamiento')::public.equipamiento,
           musculo_primario = (v_item ->> 'musculoPrimario')::public.musculo,
           musculos_secundarios = v_secundarios,
           instrucciones = v_item ->> 'instrucciones',
           errores_comunes = v_item ->> 'erroresComunes'
     where e.id = v_actual.id
       and (e.nombre, e.equipamiento, e.musculo_primario, e.musculos_secundarios, e.instrucciones, e.errores_comunes)
           is distinct from
           (v_item ->> 'nombre', (v_item ->> 'equipamiento')::public.equipamiento,
            (v_item ->> 'musculoPrimario')::public.musculo, v_secundarios,
            v_item ->> 'instrucciones', v_item ->> 'erroresComunes');
    get diagnostics v_filas = row_count;
    if v_filas > 0 then
      v_actualizados := v_actualizados + 1;
    else
      v_sin_cambios := v_sin_cambios + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'insertados', v_insertados, 'actualizados', v_actualizados, 'sinCambios', v_sin_cambios,
    'omitidos', v_omitidos, 'tipoDistinto', v_tipo_distinto);
end;
$$;

create or replace function public.importar_alimentos(p_alimentos jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_item jsonb;
  v_porcion jsonb;
  v_fuente public.fuente_alimento;
  v_ref text;
  v_sinonimos text[];
  v_id uuid;
  v_porcion_id uuid;
  v_gramos numeric;
  v_filas integer;
  v_insertados integer := 0;
  v_actualizados integer := 0;
  v_sin_cambios integer := 0;
  v_porciones_nuevas integer := 0;
  v_porciones_actualizadas integer := 0;
  v_ausentes jsonb := '[]';
  v_omitidos jsonb := '[]';
begin
  if p_alimentos is null or jsonb_typeof(p_alimentos) <> 'array' then
    raise exception 'LOTE_INVALIDO' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_alimentos) > 500 then
    raise exception 'LOTE_DEMASIADO_GRANDE' using errcode = 'P0001';
  end if;

  for v_item in select value from jsonb_array_elements(p_alimentos) loop
    -- Solo las fuentes del catálogo global que carga este importador (C-21: sin ARGENFOODS).
    if coalesce(v_item ->> 'fuente', '') not in ('usda', 'plataforma') then
      raise exception 'FUENTE_NO_PERMITIDA' using errcode = 'P0001';
    end if;
    v_fuente := (v_item ->> 'fuente')::public.fuente_alimento;
    v_ref := nullif(btrim(v_item ->> 'fuenteRef'), '');
    if v_ref is null then
      raise exception 'FALTA_REFERENCIA' using errcode = 'P0001';
    end if;
    v_sinonimos := coalesce(array(select jsonb_array_elements_text(coalesce(v_item -> 'sinonimos', '[]'))), '{}');

    select a.id into v_id from public.alimento a where a.fuente = v_fuente and a.fuente_ref = v_ref;

    -- Editado en la plataforma por el superadmin: queda como está (con sus porciones).
    if v_id is not null and exists (select 1 from public.alimento a where a.id = v_id and a.editado_en_plataforma) then
      v_omitidos := v_omitidos || to_jsonb(v_ref);
      continue;
    end if;

    if v_id is null then
      insert into public.alimento (ambito, nombre, categoria, sinonimos, kcal_100g, proteinas_100g,
                                   carbohidratos_100g, grasas_100g, fibra_100g, azucares_100g, sodio_mg_100g,
                                   fuente, fuente_ref, verificado)
      values ('global', v_item ->> 'nombre', (v_item ->> 'categoria')::public.categoria_alimento, v_sinonimos,
              (v_item ->> 'kcal')::numeric, (v_item ->> 'proteinas')::numeric, (v_item ->> 'carbohidratos')::numeric,
              (v_item ->> 'grasas')::numeric, (v_item ->> 'fibra')::numeric, (v_item ->> 'azucares')::numeric,
              (v_item ->> 'sodioMg')::numeric, v_fuente, v_ref, true)
      returning id into v_id;
      v_insertados := v_insertados + 1;
    else
      -- `verificado` y `borrado_en` son decisiones del superadmin: no se tocan.
      update public.alimento a
         set nombre = v_item ->> 'nombre',
             categoria = (v_item ->> 'categoria')::public.categoria_alimento,
             sinonimos = v_sinonimos,
             kcal_100g = (v_item ->> 'kcal')::numeric,
             proteinas_100g = (v_item ->> 'proteinas')::numeric,
             carbohidratos_100g = (v_item ->> 'carbohidratos')::numeric,
             grasas_100g = (v_item ->> 'grasas')::numeric,
             fibra_100g = (v_item ->> 'fibra')::numeric,
             azucares_100g = (v_item ->> 'azucares')::numeric,
             sodio_mg_100g = (v_item ->> 'sodioMg')::numeric
       where a.id = v_id
         and (a.nombre, a.categoria, a.sinonimos, a.kcal_100g, a.proteinas_100g, a.carbohidratos_100g,
              a.grasas_100g, a.fibra_100g, a.azucares_100g, a.sodio_mg_100g)
             is distinct from
             (v_item ->> 'nombre', (v_item ->> 'categoria')::public.categoria_alimento, v_sinonimos,
              (v_item ->> 'kcal')::numeric(5, 1), (v_item ->> 'proteinas')::numeric(5, 2),
              (v_item ->> 'carbohidratos')::numeric(5, 2), (v_item ->> 'grasas')::numeric(5, 2),
              (v_item ->> 'fibra')::numeric(5, 2), (v_item ->> 'azucares')::numeric(5, 2),
              (v_item ->> 'sodioMg')::numeric(8, 1));
      get diagnostics v_filas = row_count;
      if v_filas > 0 then
        v_actualizados := v_actualizados + 1;
      else
        v_sin_cambios := v_sin_cambios + 1;
      end if;
    end if;

    -- Porciones por nombre sin acentos: se agregan o se actualizan los gramos; nunca se borran.
    for v_porcion in select value from jsonb_array_elements(coalesce(v_item -> 'porciones', '[]')) loop
      v_gramos := (v_porcion ->> 'gramos')::numeric;
      select p.id into v_porcion_id from public.porcion_alimento p
       where p.alimento_id = v_id and privado.normalizar(p.nombre) = privado.normalizar(v_porcion ->> 'nombre');
      if v_porcion_id is null then
        insert into public.porcion_alimento (alimento_id, nombre, gramos)
        values (v_id, btrim(v_porcion ->> 'nombre'), v_gramos);
        v_porciones_nuevas := v_porciones_nuevas + 1;
      else
        update public.porcion_alimento p set gramos = v_gramos
         where p.id = v_porcion_id and p.gramos is distinct from v_gramos::numeric(6, 1);
        get diagnostics v_filas = row_count;
        v_porciones_actualizadas := v_porciones_actualizadas + v_filas;
      end if;
    end loop;

    v_ausentes := v_ausentes || coalesce((
      select jsonb_agg(jsonb_build_object('fuenteRef', v_ref, 'porcion', p.nombre) order by p.nombre)
        from public.porcion_alimento p
       where p.alimento_id = v_id
         and privado.normalizar(p.nombre) not in (
           select privado.normalizar(x ->> 'nombre')
             from jsonb_array_elements(coalesce(v_item -> 'porciones', '[]')) x)), '[]');
  end loop;

  return jsonb_build_object(
    'insertados', v_insertados, 'actualizados', v_actualizados, 'sinCambios', v_sin_cambios,
    'porcionesNuevas', v_porciones_nuevas, 'porcionesActualizadas', v_porciones_actualizadas,
    'porcionesAusentes', v_ausentes, 'omitidos', v_omitidos);
end;
$$;

-- -----------------------------------------------------------------------------
-- 7. Permisos
-- -----------------------------------------------------------------------------
revoke all on function
  public.admin_plataforma_crear_cadena(text, text, boolean),
  public.admin_plataforma_cambiar_estado_cadena(uuid, public.estado_gimnasio),
  public.admin_plataforma_cambiar_ia(uuid, boolean),
  public.admin_plataforma_dar_de_baja_cadena(uuid, text),
  public.admin_plataforma_reactivar_cadena(uuid),
  public.admin_plataforma_cadenas(),
  public.admin_plataforma_guardar_ejercicio(uuid, jsonb),
  public.admin_plataforma_borrar_ejercicio(uuid),
  public.admin_plataforma_guardar_alimento(uuid, jsonb),
  public.admin_plataforma_verificar_alimento(uuid, boolean),
  public.admin_plataforma_borrar_alimento(uuid),
  public.admin_plataforma_consentimientos_resumen(uuid),
  public.admin_plataforma_consentimientos_de(text)
  from public, anon;
grant execute on function
  public.admin_plataforma_crear_cadena(text, text, boolean),
  public.admin_plataforma_cambiar_estado_cadena(uuid, public.estado_gimnasio),
  public.admin_plataforma_cambiar_ia(uuid, boolean),
  public.admin_plataforma_dar_de_baja_cadena(uuid, text),
  public.admin_plataforma_reactivar_cadena(uuid),
  public.admin_plataforma_cadenas(),
  public.admin_plataforma_guardar_ejercicio(uuid, jsonb),
  public.admin_plataforma_borrar_ejercicio(uuid),
  public.admin_plataforma_guardar_alimento(uuid, jsonb),
  public.admin_plataforma_verificar_alimento(uuid, boolean),
  public.admin_plataforma_borrar_alimento(uuid),
  public.admin_plataforma_consentimientos_resumen(uuid),
  public.admin_plataforma_consentimientos_de(text)
  to authenticated;
