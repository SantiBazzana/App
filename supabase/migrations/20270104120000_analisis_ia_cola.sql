-- C-28 edge-analizar-foto-ia: cola de reintentos, cruce con la base y aviso al terminar.
--   D3  un análisis se reclama antes de procesarlo: dos procesos no lo toman a la vez
--   D4  cruzar_alimentos_ia: mejor alimento global o personal del socio para cada nombre detectado
--   D8  proximo_intento_en / reclamado_en, registrar con la hora del próximo intento, pg_cron
--   D9  notificación `analisis_ia` cuando termina un análisis que pasó por la cola
-- El valor nuevo de tipo_notificacion se compara como texto en esta migración: Postgres no deja
-- usar un valor de enum agregado en la misma transacción.

-- -----------------------------------------------------------------------------
-- 1. Cola (D8)
-- -----------------------------------------------------------------------------
alter table public.analisis_ia
  add column proximo_intento_en timestamptz,
  add column reclamado_en timestamptz,
  add constraint analisis_ia_proximo_solo_reintentando
    check (proximo_intento_en is null or estado = 'reintentando');
create index analisis_ia_cola_idx on public.analisis_ia (proximo_intento_en) where estado = 'reintentando';
create index analisis_ia_pendiente_idx on public.analisis_ia (creado_en) where estado = 'pendiente';

-- Reclama un análisis para procesarlo ahora. false si está terminado o si otro proceso lo tomó hace
-- menos de 5 minutos (un reclamo más viejo se da por muerto).
create function public.reclamar_analisis_ia(p_analisis uuid) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.analisis_ia a set reclamado_en = now()
   where a.id = p_analisis and a.estado in ('pendiente', 'reintentando')
     and (a.reclamado_en is null or a.reclamado_en < now() - interval '5 minutes');
  return found;
end;
$$;

-- Lo que la cola procesa ahora: reintentos vencidos y pendientes abandonados (la función que los
-- tomó murió antes de registrar). Quedan reclamados.
create function public.reclamar_analisis_ia_pendientes(p_limite integer default 20)
returns setof public.analisis_ia
language plpgsql volatile security definer set search_path = '' as $$
begin
  return query
    with elegidos as (
      select a.id from public.analisis_ia a
       where (a.reclamado_en is null or a.reclamado_en < now() - interval '5 minutes')
         and ((a.estado = 'reintentando' and a.proximo_intento_en <= now())
              or (a.estado = 'pendiente' and coalesce(a.reclamado_en, a.creado_en) < now() - interval '5 minutes'))
       order by coalesce(a.proximo_intento_en, a.creado_en)
       limit least(greatest(coalesce(p_limite, 20), 1), 100)
       for update skip locked)
    update public.analisis_ia a set reclamado_en = now()
      from elegidos e where a.id = e.id
    returning a.*;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Notificación del análisis (D9)
-- -----------------------------------------------------------------------------
alter type public.tipo_notificacion add value if not exists 'analisis_ia';

alter table public.notificacion
  add column analisis_id uuid references public.analisis_ia (id) on delete cascade;
create index notificacion_analisis_idx on public.notificacion (analisis_id) where analisis_id is not null;
alter table public.notificacion drop constraint notificacion_referencia;
alter table public.notificacion add constraint notificacion_referencia check (
  (tipo::text = 'aviso' and aviso_id is not null and comentario_id is null and semana is null and analisis_id is null)
  or (tipo::text = 'comentario' and comentario_id is not null and aviso_id is null and semana is null and analisis_id is null)
  or (tipo::text = 'resumen' and semana is not null and aviso_id is null and comentario_id is null and analisis_id is null)
  or (tipo::text = 'analisis_ia' and analisis_id is not null and aviso_id is null and comentario_id is null and semana is null));

-- El aviso del análisis no tiene preferencia: es la respuesta a un pedido del socio.
create or replace function privado.estado_push_inicial(p_usuario uuid, p_gimnasio uuid, p_tipo public.tipo_notificacion)
returns public.estado_push
language sql stable security definer set search_path = '' as $$
  select case
    when (p_tipo::text = 'analisis_ia'
          or coalesce((select case p_tipo::text when 'aviso' then pr.avisos when 'comentario' then pr.comentarios else pr.resumen end
                         from public.preferencia_notificacion pr where pr.usuario_id = p_usuario and pr.gimnasio_id = p_gimnasio), true))
         and exists (select 1 from public.dispositivo_push d where d.usuario_id = p_usuario and d.gimnasio_id = p_gimnasio)
    then 'pendiente'::public.estado_push else 'omitida'::public.estado_push end;
$$;

-- La bandeja de la app muestra los análisis recién con C-29.
create or replace function public.mis_notificaciones(
  p_gimnasio uuid, p_antes_creado timestamptz default null, p_antes_id uuid default null, p_limite integer default 20
)
returns table (
  id uuid, tipo text, titulo text, cuerpo text, texto text, autor_nombre text, autor_apellido text,
  semana date, entrenamiento_id uuid, creada_en timestamptz, leida_en timestamptz
)
language sql stable security definer set search_path = '' as $$
  select n.id, n.tipo::text, a.titulo, a.cuerpo, c.texto,
         coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'), coalesce(pc.apellido, u.raw_user_meta_data ->> 'apellido'),
         n.semana, c.entrenamiento_id, n.creada_en, n.leida_en
    from public.notificacion n
    left join public.aviso a on a.id = n.aviso_id
    left join public.comentario c on c.id = n.comentario_id
    left join auth.users u on u.id = c.autor_id
    left join public.perfil_cadena pc on pc.usuario_id = c.autor_id and pc.gimnasio_id = n.gimnasio_id
   where n.usuario_id = (select auth.uid())
     and n.gimnasio_id = p_gimnasio
     and n.tipo::text <> 'analisis_ia'
     and n.creada_en >= now() - interval '60 days'
     and privado.es_miembro(p_gimnasio)
     and (p_antes_creado is null or (n.creada_en, n.id) < (p_antes_creado, p_antes_id))
   order by n.creada_en desc, n.id desc
   limit least(greatest(coalesce(p_limite, 20), 1), 50);
$$;

create or replace function public.notificaciones_sin_leer(p_gimnasio uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from public.notificacion n
   where n.usuario_id = (select auth.uid()) and n.gimnasio_id = p_gimnasio and n.leida_en is null
     and n.tipo::text <> 'analisis_ia'
     and n.creada_en >= now() - interval '60 days' and privado.es_miembro(p_gimnasio);
$$;

-- push_pendientes suma si el análisis salió bien (la push dice "listo" o "no pudimos").
drop function public.push_pendientes(integer);
create function public.push_pendientes(p_limite integer default 500)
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
      returning n.id, n.usuario_id, n.gimnasio_id, n.tipo, n.aviso_id, n.comentario_id, n.analisis_id, n.semana)
    select r.id, d.expo_token, r.tipo::text, a.titulo, a.cuerpo,
           coalesce(pc.nombre, u.raw_user_meta_data ->> 'nombre'),
           coalesce(r.aviso_id, r.comentario_id, r.analisis_id),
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
revoke all on function public.push_pendientes(integer) from public, anon, authenticated;
grant execute on function public.push_pendientes(integer) to service_role;

-- -----------------------------------------------------------------------------
-- 3. Registrar un intento con la hora del próximo (D8) y avisar al terminar (D9)
-- -----------------------------------------------------------------------------
drop function public.registrar_resultado_analisis_ia(uuid, public.estado_analisis_ia, text, jsonb, integer, integer, numeric, text);

-- Errores (P0001): ESTADO_INVALIDO, DATOS_INVALIDOS, ANALISIS_INEXISTENTE, ANALISIS_FINAL, INTENTOS_AGOTADOS.
create function public.registrar_resultado_analisis_ia(
  p_analisis uuid, p_estado public.estado_analisis_ia, p_modelo text, p_respuesta jsonb,
  p_tokens_entrada integer, p_tokens_salida integer, p_costo_usd numeric, p_error text,
  p_proximo_intento_en timestamptz)
returns public.analisis_ia
language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.analisis_ia;
begin
  perform privado.exigir(p_estado in ('reintentando', 'ok', 'error'), 'ESTADO_INVALIDO');
  perform privado.exigir((p_estado = 'reintentando') = (p_proximo_intento_en is not null), 'DATOS_INVALIDOS');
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
    error_codigo = case when p_estado = 'ok' then null else coalesce(p_error, a.error_codigo) end,
    proximo_intento_en = p_proximo_intento_en,
    reclamado_en = null
  where a.id = p_analisis
  returning * into v;

  -- Terminó después de pasar por la cola: el socio ya no está esperando en la pantalla.
  if p_estado in ('ok', 'error') and v.intentos > 1 then
    insert into public.notificacion (usuario_id, gimnasio_id, tipo, analisis_id, push_estado)
    values (v.usuario_id, v.gimnasio_id, 'analisis_ia', v.id,
            privado.estado_push_inicial(v.usuario_id, v.gimnasio_id, 'analisis_ia'));
  end if;
  return v;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. Cruce con la base propia (D4, RN-IA-04)
-- -----------------------------------------------------------------------------
-- Para cada nombre detectado, el mejor alimento no borrado entre los globales y los personales del
-- socio en esa cadena: primero el nombre igual (sin acentos ni mayúsculas), después el más parecido
-- por nombre o sinónimos con parecido >= 0,6, y a igual parecido el global verificado.
-- Devuelve solo las coincidencias, con la posición (desde 1) del nombre buscado.
create function public.cruzar_alimentos_ia(p_usuario uuid, p_gimnasio uuid, p_nombres text[])
returns table (
  orden integer, alimento_id uuid, nombre text, kcal_100g numeric, proteinas_100g numeric,
  carbohidratos_100g numeric, grasas_100g numeric
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir(coalesce(cardinality(p_nombres), 0) <= 20, 'DATOS_INVALIDOS');
  return query
    select q.orden::integer, m.id, m.nombre, m.kcal_100g, m.proteinas_100g, m.carbohidratos_100g, m.grasas_100g
      from unnest(p_nombres) with ordinality as q(texto, orden)
      cross join lateral (
        select a.id, a.nombre, a.kcal_100g::numeric as kcal_100g, a.proteinas_100g::numeric as proteinas_100g,
               a.carbohidratos_100g::numeric as carbohidratos_100g, a.grasas_100g::numeric as grasas_100g
          from public.alimento a,
               lateral (select privado.normalizar(a.nombre) as n, privado.texto_sinonimos(a.sinonimos) as s,
                               privado.normalizar(coalesce(q.texto, '')) as t) x
         where a.borrado_en is null
           and (a.ambito = 'global'
                or (a.ambito = 'personal' and a.usuario_id = p_usuario and a.gimnasio_id = p_gimnasio))
           and length(x.t) between 2 and 80
           and (x.n = x.t or extensions.similarity(x.n, x.t) >= 0.6
                or (x.s <> '' and extensions.similarity(x.s, x.t) >= 0.6))
         order by (x.n = x.t) desc,
                  greatest(extensions.similarity(x.n, x.t), extensions.similarity(x.s, x.t)) desc,
                  (a.ambito = 'global' and a.verificado) desc, length(a.nombre), a.id
         limit 1) m
     order by q.orden;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Permisos: solo el servidor
-- -----------------------------------------------------------------------------
revoke all on function public.reclamar_analisis_ia(uuid), public.reclamar_analisis_ia_pendientes(integer),
  public.registrar_resultado_analisis_ia(uuid, public.estado_analisis_ia, text, jsonb, integer, integer, numeric, text, timestamptz),
  public.cruzar_alimentos_ia(uuid, uuid, text[])
  from public, anon, authenticated;
grant execute on function public.reclamar_analisis_ia(uuid), public.reclamar_analisis_ia_pendientes(integer),
  public.registrar_resultado_analisis_ia(uuid, public.estado_analisis_ia, text, jsonb, integer, integer, numeric, text, timestamptz),
  public.cruzar_alimentos_ia(uuid, uuid, text[])
  to service_role;

-- -----------------------------------------------------------------------------
-- 6. Tarea de pg_cron (D8): como enviar-push, sin los secretos de Vault no hace nada
-- -----------------------------------------------------------------------------
create function privado.pedir_reintentos_ia() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'url_funciones');
  v_clave text := (select decrypted_secret from vault.decrypted_secrets where name = 'clave_limpieza');
begin
  if v_url is null or v_clave is null then
    return;
  end if;
  -- Solo llama si hay algo para hacer: evita despertar la función cada minuto sin trabajo.
  if not exists (select 1 from public.analisis_ia a
                  where (a.estado = 'reintentando' and a.proximo_intento_en <= now())
                     or (a.estado = 'pendiente' and coalesce(a.reclamado_en, a.creado_en) < now() - interval '5 minutes')) then
    return;
  end if;
  perform net.http_post(
    url := v_url || '/reintentar-analisis-ia',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-clave-limpieza', v_clave),
    body := '{}'::jsonb);
end;
$$;
revoke all on function privado.pedir_reintentos_ia() from public, anon, authenticated;

select cron.schedule('reintentar-analisis-ia', '* * * * *', 'select privado.pedir_reintentos_ia()');
