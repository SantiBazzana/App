-- C-25: exportar todos los datos del socio en una cadena y borrarlos (spec datos-del-titular,
-- design D1, D2, D4 y D5).
--
-- Las tres funciones son solo para el servidor: las llaman las Edge Functions con la service role,
-- después de verificar la sesión, el reingreso y la confirmación del socio. Viven en `public`
-- porque es el esquema que expone la API, pero ni `authenticated` ni `anon` pueden ejecutarlas.
-- Son security definer: no dependen de la RLS ni de los consentimientos vigentes (el titular
-- puede llevarse y borrar sus comidas aunque haya retirado el consentimiento de nutrición).

-- -----------------------------------------------------------------------------
-- 1. Exportar (D1)
-- -----------------------------------------------------------------------------
-- Filas de una consulta como arreglo JSON ('[]' si no hay ninguna).
create function privado.filas_json(p_consulta text, p_usuario uuid, p_gimnasio uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v jsonb;
begin
  execute format('select coalesce(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) from (%s) t', p_consulta)
    into v using p_usuario, p_gimnasio;
  return v;
end;
$$;
revoke all on function privado.filas_json(text, uuid, uuid) from public, anon, authenticated;

-- Todo lo del titular en una cadena, con una clave por tabla. Incluye lo dado de baja.
-- Si se suma una tabla con datos de una persona, va acá y en borrar_datos_titular
-- (lo controla el test de cobertura de 400_datos_del_titular.test.sql).
create function public.exportar_datos_titular(p_usuario uuid, p_gimnasio uuid) returns jsonb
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
    ['comidas_guardadas', 'select * from public.comida_guardada where usuario_id = $1 and gimnasio_id = $2']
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
-- 2. Antes de borrar (D3, D5)
-- -----------------------------------------------------------------------------
-- personal: tiene en la cadena un rol distinto de socio, o es superadmin (no puede borrar).
-- tieneDatos: le queda algo en la cadena (falso al repetir un borrado ya hecho).
-- otrasCadenas: membresías en otras cadenas (con 0, el servidor borra también el usuario de Auth).
-- fotos: rutas de las fotos de sus entrenamientos de la cadena, para borrarlas de Storage.
create function public.resumen_borrado_titular(p_usuario uuid, p_gimnasio uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'personal',
      exists (select 1 from public.membresia m where m.usuario_id = p_usuario and m.gimnasio_id = p_gimnasio and m.rol <> 'socio')
      or exists (select 1 from public.perfil p where p.id = p_usuario and p.es_superadmin),
    'tieneDatos',
      exists (select 1 from public.membresia m where m.usuario_id = p_usuario and m.gimnasio_id = p_gimnasio)
      or exists (select 1 from public.perfil_cadena pc where pc.usuario_id = p_usuario and pc.gimnasio_id = p_gimnasio)
      or exists (select 1 from public.entrenamiento e where e.usuario_id = p_usuario and e.gimnasio_id = p_gimnasio)
      or exists (select 1 from public.registro_comida r where r.usuario_id = p_usuario and r.gimnasio_id = p_gimnasio),
    'otrasCadenas',
      (select count(distinct m.gimnasio_id) from public.membresia m where m.usuario_id = p_usuario and m.gimnasio_id <> p_gimnasio),
    'fotos',
      coalesce((select jsonb_agg(e.foto_path order by e.inicio) from public.entrenamiento e
                 where e.usuario_id = p_usuario and e.gimnasio_id = p_gimnasio and e.foto_path is not null), '[]'::jsonb));
$$;

-- -----------------------------------------------------------------------------
-- 3. Borrar (D2)
-- -----------------------------------------------------------------------------
-- El borrado del titular no depende de que la cadena esté activa: avisa a los triggers que lo
-- verifican (por ahora, el de comentarios) con una marca local a la transacción.
create or replace function privado.validar_comentario() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' and current_setting('app.borrando_titular', true) = 'on' then
    return old;
  end if;
  perform privado.exigir_cadena_activa(
    (select e.gimnasio_id from public.entrenamiento e where e.id = coalesce(new.entrenamiento_id, old.entrenamiento_id)));
  return coalesce(new, old);
end;
$$;

-- Todo o nada (una sola transacción). Repetirlo no hace nada. Las fotos de Storage las borra la
-- Edge Function antes de llamarla (Storage no se puede borrar desde SQL).
create function public.borrar_datos_titular(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir(not (public.resumen_borrado_titular(p_usuario, p_gimnasio) ->> 'personal')::boolean,
                         'ROL_DE_PERSONAL');
  perform set_config('app.borrando_titular', 'on', true);

  -- Nutrición (los ítems se van con su comida).
  delete from public.registro_comida where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.registro_agua where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.meta_nutricional where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.comida_guardada where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  -- Recetas antes que alimentos (los ingredientes apuntan a los alimentos). Nadie más puede usarlos.
  delete from public.receta where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.alimento where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  -- Entrenamiento (ejercicios, series, récords y comentarios se van con el entrenamiento).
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
  delete from public.consentimiento where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.perfil_cadena where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.membresia where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  perform set_config('app.borrando_titular', 'off', true);
end;
$$;

revoke all on function public.exportar_datos_titular(uuid, uuid), public.resumen_borrado_titular(uuid, uuid),
  public.borrar_datos_titular(uuid, uuid) from public, anon, authenticated;
grant execute on function public.exportar_datos_titular(uuid, uuid), public.resumen_borrado_titular(uuid, uuid),
  public.borrar_datos_titular(uuid, uuid) to service_role;

-- -----------------------------------------------------------------------------
-- 4. Archivos exportados y su limpieza (D4)
-- -----------------------------------------------------------------------------
-- Privado y sin políticas para `authenticated`: solo el servidor lee y escribe; el socio recibe un
-- enlace firmado de 15 minutos.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exportaciones', 'exportaciones', false, 52428800, array['application/json']);

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- Llama a la Edge Function `limpiar-exportaciones`, que borra los archivos de más de 24 horas
-- (Storage no se borra desde SQL). La URL de las funciones y la clave de la tarea viven en Vault
-- ('url_funciones' y 'clave_limpieza'); sin ellas no hace nada (por ejemplo, en los tests).
create function privado.pedir_limpieza_exportaciones() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'url_funciones');
  v_clave text := (select decrypted_secret from vault.decrypted_secrets where name = 'clave_limpieza');
begin
  if v_url is null or v_clave is null then
    return;
  end if;
  perform net.http_post(
    url := v_url || '/limpiar-exportaciones',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-clave-limpieza', v_clave),
    body := '{}'::jsonb);
end;
$$;
revoke all on function privado.pedir_limpieza_exportaciones() from public, anon, authenticated;

-- La Edge Function compara el encabezado contra el mismo secreto de Vault: una sola clave, sin
-- variables de entorno aparte. Sin el secreto cargado, ninguna clave vale.
create function public.clave_limpieza_valida(p_clave text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(p_clave, '') <> '' and exists (
    select 1 from vault.decrypted_secrets where name = 'clave_limpieza' and decrypted_secret = p_clave);
$$;
revoke all on function public.clave_limpieza_valida(text) from public, anon, authenticated;
grant execute on function public.clave_limpieza_valida(text) to service_role;

-- Rutas de los archivos exportados con más de 24 horas (se borran con la API de Storage).
create function public.exportaciones_vencidas(p_limite integer default 1000) returns setof text
language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
  where o.bucket_id = 'exportaciones' and o.created_at < now() - interval '24 hours'
  order by o.created_at
  limit p_limite;
$$;
revoke all on function public.exportaciones_vencidas(integer) from public, anon, authenticated;
grant execute on function public.exportaciones_vencidas(integer) to service_role;

select cron.schedule('limpiar-exportaciones', '0 * * * *', 'select privado.pedir_limpieza_exportaciones()');
