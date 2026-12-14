-- =============================================================================
-- C-27 db-ia-analisis-fotos-bucket (CRÍTICO, aprobado por el usuario el 2026-12-14)
--   D1  foto_comida y analisis_ia
--   D2  cuota: los errores no cuentan, los reintentos no consumen
--   D3  el día es el de la cadena; la cuota es por cadena
--   D4  reservar_analisis_ia / registrar_resultado_analisis_ia (solo servidor) y mi_cuota_ia
--   D5  solo el titular; ver exige registro_nutricional; subir exige además fotos_ia e IA encendida
--   D6  bucket privado `fotos-comida`
--   D7  fotos sin confirmar
--   D8  datos del titular
-- Diseño: openspec/changes/c-27-db-ia-analisis-fotos-bucket/design.md
-- =============================================================================

create type public.estado_analisis_ia as enum ('pendiente', 'reintentando', 'ok', 'error');

-- -----------------------------------------------------------------------------
-- 1. Helpers
-- -----------------------------------------------------------------------------
-- Tope fijo de análisis por socio, cadena y día. Debe valer lo mismo que ANALISIS_IA_POR_SOCIO_DIA
-- en packages/shared (lo comprueba un test de paridad).
create function privado.analisis_ia_por_socio_dia() returns integer
language sql immutable set search_path = '' as $$ select 3 $$;
revoke all on function privado.analisis_ia_por_socio_dia() from public, anon;
grant execute on function privado.analisis_ia_por_socio_dia() to authenticated;

-- Día de la cadena (su zona horaria) en un momento dado.
create function privado.dia_cadena(p_gimnasio uuid, p_momento timestamptz default now()) returns date
language sql stable security definer set search_path = '' as $$
  select (p_momento at time zone g.zona_horaria)::date from public.gimnasio g where g.id = p_gimnasio;
$$;
revoke all on function privado.dia_cadena(uuid, timestamptz) from public, anon;
grant execute on function privado.dia_cadena(uuid, timestamptz) to authenticated;

-- Subir una foto nueva: lo de escribir nutrición, la IA encendida en la cadena y `fotos_ia` vigente.
create function privado.puede_subir_foto_comida(p_usuario uuid, p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select privado.puede_escribir_nutricion(p_usuario, p_gimnasio)
     and exists (select 1 from public.gimnasio g where g.id = p_gimnasio and g.ia_habilitada)
     and privado.tiene_consentimiento(p_usuario, p_gimnasio, 'fotos_ia');
$$;
revoke all on function privado.puede_subir_foto_comida(uuid, uuid) from public, anon;
grant execute on function privado.puede_subir_foto_comida(uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Tablas (D1)
-- -----------------------------------------------------------------------------
create table public.foto_comida (
  -- Puede venir del teléfono (la app sube el archivo después de registrar la fila).
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfil (id),
  gimnasio_id uuid not null references public.gimnasio (id),
  registro_id uuid references public.registro_comida (id) on delete set null,
  storage_path text not null unique,
  tomada_en timestamptz,
  creado_en timestamptz not null default now(),
  check (storage_path = usuario_id::text || '/' || gimnasio_id::text || '/' || id::text || '.jpg')
);
create unique index foto_comida_registro_uq on public.foto_comida (registro_id) where registro_id is not null;
create index foto_comida_usuario_idx on public.foto_comida (usuario_id, gimnasio_id, creado_en desc);
create index foto_comida_gimnasio_idx on public.foto_comida (gimnasio_id);

create table public.analisis_ia (
  id uuid primary key default gen_random_uuid(),
  foto_id uuid not null references public.foto_comida (id) on delete cascade,
  usuario_id uuid not null references public.perfil (id),
  gimnasio_id uuid not null references public.gimnasio (id),
  estado public.estado_analisis_ia not null default 'pendiente',
  modelo text,
  respuesta_json jsonb,
  intentos smallint not null default 0 check (intentos between 0 and 3),
  tokens_entrada integer not null default 0 check (tokens_entrada >= 0),
  tokens_salida integer not null default 0 check (tokens_salida >= 0),
  costo_estimado_usd numeric(10, 6) not null default 0 check (costo_estimado_usd >= 0),
  error_codigo text,
  -- Día de la cadena al reservar (D3): lo calcula el servidor, el teléfono no lo elige.
  dia_cadena date not null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
-- Un solo análisis vigente por foto: pedirlo de nuevo devuelve el mismo (D2).
create unique index analisis_ia_foto_vigente_uq on public.analisis_ia (foto_id) where estado <> 'error';
create index analisis_ia_cuota_idx on public.analisis_ia (usuario_id, gimnasio_id, dia_cadena);
create index analisis_ia_gimnasio_idx on public.analisis_ia (gimnasio_id);

-- La ruta sale de la fila; la foto y la persona no se cambian; el vínculo es a una comida propia.
create function privado.validar_foto_comida() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.storage_path := new.usuario_id::text || '/' || new.gimnasio_id::text || '/' || new.id::text || '.jpg';
  elsif new.usuario_id is distinct from old.usuario_id or new.gimnasio_id is distinct from old.gimnasio_id
     or new.storage_path is distinct from old.storage_path then
    raise exception 'FOTO_INMUTABLE' using errcode = 'P0001';
  end if;
  if new.registro_id is not null and (tg_op = 'INSERT' or new.registro_id is distinct from old.registro_id) then
    perform privado.exigir(
      exists (select 1 from public.registro_comida r
               where r.id = new.registro_id and r.usuario_id = new.usuario_id
                 and r.gimnasio_id = new.gimnasio_id and r.borrado_en is null),
      'COMIDA_INVALIDA');
  end if;
  return new;
end;
$$;
create trigger foto_comida_validar before insert or update on public.foto_comida
  for each row execute function privado.validar_foto_comida();

-- El análisis siempre es de la persona y la cadena de su foto.
create function privado.validar_analisis_ia() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir(
    exists (select 1 from public.foto_comida f
             where f.id = new.foto_id and f.usuario_id = new.usuario_id and f.gimnasio_id = new.gimnasio_id),
    'FOTO_AJENA');
  new.actualizado_en := now();
  return new;
end;
$$;
create trigger analisis_ia_validar before insert or update on public.analisis_ia
  for each row execute function privado.validar_analisis_ia();

-- -----------------------------------------------------------------------------
-- 3. Permisos y RLS (D5)
--    Titular: lo suyo, con `registro_nutricional` vigente para ver. Altas: además IA encendida y
--    `fotos_ia`. Borrar: con `registro_nutricional` vigente, aunque falten `fotos_ia` o la IA. Nadie más: ni personal, ni superadmin, ni profesional.
--    El socio lee del análisis solo lo que no es del negocio; escribe el servidor.
-- -----------------------------------------------------------------------------
revoke all on public.foto_comida, public.analisis_ia from anon, authenticated;
grant select on public.foto_comida to authenticated;
grant insert (id, gimnasio_id, tomada_en) on public.foto_comida to authenticated;
grant update (registro_id) on public.foto_comida to authenticated;
grant delete on public.foto_comida to authenticated;
grant select (id, foto_id, estado, respuesta_json, intentos, error_codigo, creado_en, actualizado_en)
  on public.analisis_ia to authenticated;

alter table public.foto_comida enable row level security;
alter table public.foto_comida force row level security;
alter table public.analisis_ia enable row level security;
alter table public.analisis_ia force row level security;

create policy foto_comida_select on public.foto_comida for select to authenticated
  using (privado.puede_ver_nutricion(usuario_id, gimnasio_id));
create policy foto_comida_insert on public.foto_comida for insert to authenticated
  with check (usuario_id = (select auth.uid()) and privado.puede_subir_foto_comida(usuario_id, gimnasio_id));
create policy foto_comida_update on public.foto_comida for update to authenticated
  using (privado.puede_escribir_nutricion(usuario_id, gimnasio_id))
  with check (privado.puede_escribir_nutricion(usuario_id, gimnasio_id));
create policy foto_comida_delete on public.foto_comida for delete to authenticated
  using (privado.puede_ver_nutricion(usuario_id, gimnasio_id));
create policy analisis_ia_select on public.analisis_ia for select to authenticated
  using (privado.puede_ver_nutricion(usuario_id, gimnasio_id));

-- -----------------------------------------------------------------------------
-- 4. Reservar y registrar (D4): solo el servidor
-- -----------------------------------------------------------------------------
-- Reserva un análisis para una foto del usuario. Atómico por persona y cadena.
-- Errores (P0001): FOTO_AJENA, CADENA_INACTIVA, IA_DESHABILITADA, SIN_CONSENTIMIENTO, CUOTA_AGOTADA.
create function public.reservar_analisis_ia(p_usuario uuid, p_foto uuid) returns public.analisis_ia
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_foto public.foto_comida;
  v_ia boolean;
  v_estado public.estado_gimnasio;
  v_dia date;
  v_analisis public.analisis_ia;
begin
  select * into v_foto from public.foto_comida f where f.id = p_foto and f.usuario_id = p_usuario;
  perform privado.exigir(found, 'FOTO_AJENA');

  perform pg_advisory_xact_lock(hashtextextended(concat_ws('|', 'analisis_ia', v_foto.usuario_id, v_foto.gimnasio_id), 0));

  select g.ia_habilitada, g.estado into v_ia, v_estado from public.gimnasio g where g.id = v_foto.gimnasio_id;
  perform privado.exigir(v_estado = 'activo', 'CADENA_INACTIVA');
  perform privado.exigir(v_ia, 'IA_DESHABILITADA');
  perform privado.exigir(
    exists (select 1 from public.membresia m
             where m.usuario_id = p_usuario and m.gimnasio_id = v_foto.gimnasio_id
               and m.rol = 'socio' and m.estado = 'activa')
    and privado.tiene_consentimiento(p_usuario, v_foto.gimnasio_id, 'registro_nutricional')
    and privado.tiene_consentimiento(p_usuario, v_foto.gimnasio_id, 'fotos_ia'),
    'SIN_CONSENTIMIENTO');

  -- Pedir otra vez la misma foto devuelve su análisis vigente sin gastar otro lugar.
  select * into v_analisis from public.analisis_ia a where a.foto_id = p_foto and a.estado <> 'error';
  if found then
    return v_analisis;
  end if;

  v_dia := privado.dia_cadena(v_foto.gimnasio_id);
  perform privado.exigir(
    (select count(*) from public.analisis_ia a
      where a.usuario_id = p_usuario and a.gimnasio_id = v_foto.gimnasio_id
        and a.dia_cadena = v_dia and a.estado <> 'error') < privado.analisis_ia_por_socio_dia(),
    'CUOTA_AGOTADA');

  insert into public.analisis_ia (foto_id, usuario_id, gimnasio_id, dia_cadena)
  values (p_foto, p_usuario, v_foto.gimnasio_id, v_dia)
  returning * into v_analisis;
  return v_analisis;
end;
$$;

-- Registra un intento: suma intentos, tokens y costo. `ok` y `error` son finales; máximo 3 intentos.
-- Errores (P0001): ANALISIS_INEXISTENTE, ESTADO_INVALIDO, ANALISIS_FINAL, INTENTOS_AGOTADOS.
create function public.registrar_resultado_analisis_ia(
  p_analisis uuid, p_estado public.estado_analisis_ia, p_modelo text, p_respuesta jsonb,
  p_tokens_entrada integer, p_tokens_salida integer, p_costo_usd numeric, p_error text)
returns public.analisis_ia
language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.analisis_ia;
begin
  perform privado.exigir(p_estado in ('reintentando', 'ok', 'error'), 'ESTADO_INVALIDO');
  select * into v from public.analisis_ia a where a.id = p_analisis for update;
  perform privado.exigir(found, 'ANALISIS_INEXISTENTE');
  perform privado.exigir(v.estado in ('pendiente', 'reintentando'), 'ANALISIS_FINAL');
  perform privado.exigir(v.intentos < 3, 'INTENTOS_AGOTADOS');

  update public.analisis_ia a set
    estado = p_estado,
    modelo = coalesce(p_modelo, a.modelo),
    respuesta_json = coalesce(p_respuesta, a.respuesta_json),
    intentos = a.intentos + 1,
    tokens_entrada = a.tokens_entrada + greatest(coalesce(p_tokens_entrada, 0), 0),
    tokens_salida = a.tokens_salida + greatest(coalesce(p_tokens_salida, 0), 0),
    costo_estimado_usd = a.costo_estimado_usd + greatest(coalesce(p_costo_usd, 0), 0),
    error_codigo = case when p_estado = 'ok' then null else coalesce(p_error, a.error_codigo) end
  where a.id = p_analisis
  returning * into v;
  return v;
end;
$$;

revoke all on function public.reservar_analisis_ia(uuid, uuid),
  public.registrar_resultado_analisis_ia(uuid, public.estado_analisis_ia, text, jsonb, integer, integer, numeric, text)
  from public, anon, authenticated;
grant execute on function public.reservar_analisis_ia(uuid, uuid),
  public.registrar_resultado_analisis_ia(uuid, public.estado_analisis_ia, text, jsonb, integer, integer, numeric, text)
  to service_role;

-- Cuota del día para la app. Es security definer porque el socio no lee las columnas de la cuota.
create function public.mi_cuota_ia(p_gimnasio uuid)
returns table (habilitada boolean, tope integer, usados integer, restantes integer)
language sql stable security definer set search_path = '' as $$
  with base as (
    select (privado.gimnasio_activo(p_gimnasio)
            and exists (select 1 from public.gimnasio g where g.id = p_gimnasio and g.ia_habilitada)
            and privado.puede_subir_foto_comida((select auth.uid()), p_gimnasio)) as habilitada,
           privado.analisis_ia_por_socio_dia() as tope,
           (select count(*)::integer from public.analisis_ia a
             where a.usuario_id = (select auth.uid()) and a.gimnasio_id = p_gimnasio
               and a.dia_cadena = privado.dia_cadena(p_gimnasio) and a.estado <> 'error') as usados
  )
  select b.habilitada, b.tope, b.usados,
         case when b.habilitada then greatest(b.tope - b.usados, 0) else 0 end
    from base b;
$$;
revoke all on function public.mi_cuota_ia(uuid) from public, anon;
grant execute on function public.mi_cuota_ia(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 5. Bucket `fotos-comida` (D6): <persona>/<cadena>/<foto>.jpg
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-comida', 'fotos-comida', false, 2097152, array['image/jpeg']);

-- Subir: la foto ya está registrada por la persona y cumple las condiciones de alta.
create function privado.puede_subir_archivo_foto_comida(p_nombre text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.foto_comida f
     where f.storage_path = p_nombre and f.usuario_id = (select auth.uid())
       and privado.puede_subir_foto_comida(f.usuario_id, f.gimnasio_id));
$$;

-- Ver: la foto registrada es de la persona, que ve su nutrición.
create function privado.puede_ver_archivo_foto_comida(p_nombre text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.foto_comida f
     where f.storage_path = p_nombre and privado.puede_ver_nutricion(f.usuario_id, f.gimnasio_id));
$$;

-- Borrar: la carpeta es de la persona (para llegar al archivo igual hace falta poder verlo).
create function privado.es_carpeta_propia_foto_comida(p_nombre text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    array_length(c.carpetas, 1) = 2 and c.carpetas[1] = (select auth.uid())::text,
    false)
  from (select storage.foldername(p_nombre) as carpetas) c;
$$;
revoke all on function privado.puede_subir_archivo_foto_comida(text), privado.puede_ver_archivo_foto_comida(text),
  privado.es_carpeta_propia_foto_comida(text) from public, anon;
grant execute on function privado.puede_subir_archivo_foto_comida(text), privado.puede_ver_archivo_foto_comida(text),
  privado.es_carpeta_propia_foto_comida(text) to authenticated;

create policy "fotos_comida_subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos-comida' and privado.puede_subir_archivo_foto_comida(name));
create policy "fotos_comida_ver" on storage.objects for select to authenticated
  using (bucket_id = 'fotos-comida' and privado.puede_ver_archivo_foto_comida(name));
create policy "fotos_comida_borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos-comida' and privado.es_carpeta_propia_foto_comida(name));

-- -----------------------------------------------------------------------------
-- 6. Fotos sin confirmar (D7): más de 24 h sin ninguna comida
-- -----------------------------------------------------------------------------
create function public.fotos_comida_huerfanas(p_gracia interval default interval '24 hours',
                                              p_limite integer default 500)
returns table (id uuid, storage_path text)
language sql stable security definer set search_path = '' as $$
  select f.id, f.storage_path from public.foto_comida f
   where f.registro_id is null and f.creado_en < now() - p_gracia
   order by f.creado_en
   limit p_limite;
$$;
revoke all on function public.fotos_comida_huerfanas(interval, integer) from public, anon, authenticated;
grant execute on function public.fotos_comida_huerfanas(interval, integer) to service_role;

-- -----------------------------------------------------------------------------
-- 7. Datos del titular (D8): se exportan y se borran con la cuenta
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
    ['analisis_ia', 'select * from public.analisis_ia where usuario_id = $1 and gimnasio_id = $2 order by creado_en']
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

-- Rutas de las fotos de entrenamiento (`fotos`) y de comida (`fotosComida`) para borrarlas de Storage.
create or replace function public.resumen_borrado_titular(p_usuario uuid, p_gimnasio uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'personal',
      exists (select 1 from public.membresia m where m.usuario_id = p_usuario and m.gimnasio_id = p_gimnasio and m.rol <> 'socio')
      or exists (select 1 from public.perfil p where p.id = p_usuario and p.es_superadmin),
    'tieneDatos',
      exists (select 1 from public.membresia m where m.usuario_id = p_usuario and m.gimnasio_id = p_gimnasio)
      or exists (select 1 from public.perfil_cadena pc where pc.usuario_id = p_usuario and pc.gimnasio_id = p_gimnasio)
      or exists (select 1 from public.entrenamiento e where e.usuario_id = p_usuario and e.gimnasio_id = p_gimnasio)
      or exists (select 1 from public.registro_comida r where r.usuario_id = p_usuario and r.gimnasio_id = p_gimnasio)
      or exists (select 1 from public.foto_comida fc where fc.usuario_id = p_usuario and fc.gimnasio_id = p_gimnasio),
    'otrasCadenas',
      (select count(distinct m.gimnasio_id) from public.membresia m where m.usuario_id = p_usuario and m.gimnasio_id <> p_gimnasio),
    'fotos',
      coalesce((select jsonb_agg(e.foto_path order by e.inicio) from public.entrenamiento e
                 where e.usuario_id = p_usuario and e.gimnasio_id = p_gimnasio and e.foto_path is not null), '[]'::jsonb),
    'fotosComida',
      coalesce((select jsonb_agg(fc.storage_path order by fc.creado_en) from public.foto_comida fc
                 where fc.usuario_id = p_usuario and fc.gimnasio_id = p_gimnasio), '[]'::jsonb));
$$;

create or replace function public.borrar_datos_titular(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir(not (public.resumen_borrado_titular(p_usuario, p_gimnasio) ->> 'personal')::boolean,
                         'ROL_DE_PERSONAL');
  perform set_config('app.borrando_titular', 'on', true);

  -- Fotos de comida (sus análisis se van con ellas); los archivos los borra la Edge Function antes.
  delete from public.foto_comida where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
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
  delete from public.notificacion where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.dispositivo_push where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.preferencia_notificacion where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.consentimiento where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.perfil_cadena where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.membresia where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  perform set_config('app.borrando_titular', 'off', true);
end;
$$;
