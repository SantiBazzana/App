-- =============================================================================
-- C-40 (entrenador-vista-comentarios): RLS final del entrenador, estado de lectura de los
-- comentarios y lecturas del panel y de la app.
--
-- D4: cierra tres huecos de la RLS de C-14. El entrenador ve y comenta solo entrenamientos
--     terminados (no una sesión en curso marcada visible) y nunca los suyos como entrenador.
-- D5: estado de lectura en una tabla aparte, invisible para el entrenador. Editar un comentario lo
--     vuelve a no leído.
-- D1: lecturas del panel `security invoker`: la RLS sigue siendo la única barrera. Ninguna devuelve
--     la foto del entrenamiento.
-- D6: lecturas de comentarios con el nombre del autor (de su perfil en la cadena, nunca el email).
-- El corte inmediato (RN-CO-03) sale de privado.es_entrenador_de, que consulta en cada fila el
-- consentimiento vigente y la sede activa en común.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. RLS del entrenador (D4)
-- -----------------------------------------------------------------------------
create function privado.puede_ver_entrenamiento_fila(
  p_usuario uuid, p_gimnasio uuid, p_visible boolean, p_fin timestamptz, p_borrado timestamptz
) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_borrado is null and (
    (p_usuario = (select auth.uid()) and privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[]))
    or (p_visible and p_fin is not null and p_usuario <> (select auth.uid())
        and privado.es_entrenador_de(p_usuario, p_gimnasio)));
$$;

drop policy entrenamiento_select on public.entrenamiento;
create policy entrenamiento_select on public.entrenamiento for select to authenticated
  using (privado.puede_ver_entrenamiento_fila(usuario_id, gimnasio_id, visible_entrenador, fin, borrado_en));

create or replace function privado.puede_ver_entrenamiento(p_entrenamiento uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select privado.puede_ver_entrenamiento_fila(e.usuario_id, e.gimnasio_id, e.visible_entrenador, e.fin, e.borrado_en)
                     from public.entrenamiento e where e.id = p_entrenamiento), false);
$$;

drop function privado.puede_ver_entrenamiento_fila(uuid, uuid, boolean, timestamptz);

-- El entrenador comenta lo que ve como entrenador: terminado, visible y de otra persona.
create or replace function privado.puede_comentar(p_entrenamiento uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select e.borrado_en is null and e.visible_entrenador and e.fin is not null
                          and e.usuario_id <> (select auth.uid())
                          and privado.es_entrenador_de(e.usuario_id, e.gimnasio_id)
                     from public.entrenamiento e where e.id = p_entrenamiento), false);
$$;

create or replace function privado.entrenador_ve_ejercicio(p_ejercicio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.ejercicio_de_entrenamiento d
      join public.entrenamiento e on e.id = d.entrenamiento_id
     where d.ejercicio_id = p_ejercicio
       and e.visible_entrenador
       and e.fin is not null
       and e.borrado_en is null
       and e.usuario_id <> (select auth.uid())
       and privado.es_entrenador_de(e.usuario_id, e.gimnasio_id));
$$;

revoke all on function privado.puede_ver_entrenamiento_fila(uuid, uuid, boolean, timestamptz, timestamptz) from public, anon;
grant execute on function privado.puede_ver_entrenamiento_fila(uuid, uuid, boolean, timestamptz, timestamptz) to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Estado de lectura de los comentarios (D5)
--    Es del titular del entrenamiento: no guarda usuario propio (sale del entrenamiento), así se
--    borra con el comentario y con el entrenamiento.
-- -----------------------------------------------------------------------------
create table public.comentario_lectura (
  comentario_id uuid primary key references public.comentario (id) on delete cascade,
  leido_en timestamptz not null default now()
);
alter table public.comentario_lectura enable row level security;
alter table public.comentario_lectura force row level security;
revoke all on public.comentario_lectura from anon, authenticated;
grant select on public.comentario_lectura to authenticated;

-- ¿El comentario es de un entrenamiento propio, no borrado, siendo socio activo de esa cadena?
create function privado.es_comentario_mio(p_comentario uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.comentario c
      join public.entrenamiento e on e.id = c.entrenamiento_id
     where c.id = p_comentario
       and e.usuario_id = (select auth.uid())
       and e.borrado_en is null
       and privado.es_miembro(e.gimnasio_id, array['socio']::public.rol_membresia[]));
$$;
revoke all on function privado.es_comentario_mio(uuid) from public, anon;
grant execute on function privado.es_comentario_mio(uuid) to authenticated;

create policy comentario_lectura_select on public.comentario_lectura for select to authenticated
  using (privado.es_comentario_mio(comentario_id));

-- Un comentario editado vuelve a no leído. security definer: el entrenador que edita no puede
-- tocar el estado de lectura del socio.
create function privado.comentario_editado_no_leido() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.comentario_lectura where comentario_id = new.id;
  return new;
end;
$$;
revoke all on function privado.comentario_editado_no_leido() from public, anon, authenticated;

create trigger comentario_editado_no_leido after update of texto on public.comentario
  for each row when (old.texto is distinct from new.texto)
  execute function privado.comentario_editado_no_leido();

-- -----------------------------------------------------------------------------
-- 3. Lecturas del panel (D1): security invoker, solo entrenamientos visibles y terminados de
--    otra persona. Si la RLS no devuelve filas, la RPC tampoco.
-- -----------------------------------------------------------------------------
drop function public.socios_visibles_entrenador(uuid);
create function public.socios_visibles_entrenador(p_gimnasio uuid)
returns table (
  usuario_id uuid, nombre text, apellido text, sedes uuid[],
  ultimo_entrenamiento timestamptz, entrenamientos_4_semanas bigint
)
language sql stable security definer set search_path = '' as $$
  select m.usuario_id, pc.nombre, pc.apellido,
         coalesce(array_agg(ms.sede_id) filter (where ms.sede_id is not null), '{}'),
         v.ultimo, coalesce(v.recientes, 0)
    from public.membresia m
    join public.perfil p on p.id = m.usuario_id and p.borrado_en is null
    left join public.perfil_cadena pc on pc.usuario_id = m.usuario_id and pc.gimnasio_id = p_gimnasio
    left join public.membresia_sede ms on ms.membresia_id = m.id and ms.baja_en is null
    left join lateral (
      select max(e.inicio) as ultimo,
             count(*) filter (where e.inicio >= now() - interval '28 days') as recientes
        from public.entrenamiento e
       where e.usuario_id = m.usuario_id
         and e.gimnasio_id = p_gimnasio
         and e.visible_entrenador
         and e.fin is not null
         and e.borrado_en is null
    ) v on true
   where m.gimnasio_id = p_gimnasio
     and m.rol = 'socio'
     and m.estado = 'activa'
     and m.usuario_id <> (select auth.uid())
     and privado.es_entrenador_de(m.usuario_id, p_gimnasio)
   group by m.usuario_id, pc.nombre, pc.apellido, v.ultimo, v.recientes
   order by v.ultimo desc nulls last, pc.apellido, pc.nombre;
$$;

-- Total, último y los recientes (inicio y volumen) desde una fecha: el panel arma las semanas en
-- la zona horaria de la cadena. Siempre devuelve una fila.
create function public.resumen_socio_entrenador(p_gimnasio uuid, p_socio uuid, p_desde timestamptz)
returns table (total_visibles bigint, ultimo timestamptz, recientes jsonb)
language sql stable security invoker set search_path = '' as $$
  select count(*), max(e.inicio),
         coalesce(jsonb_agg(jsonb_build_object('inicio', e.inicio, 'volumenKg', e.volumen_kg) order by e.inicio)
                    filter (where e.inicio >= p_desde), '[]'::jsonb)
    from public.entrenamiento e
   where e.usuario_id = p_socio
     and e.gimnasio_id = p_gimnasio
     and e.usuario_id <> (select auth.uid())
     and e.visible_entrenador
     and e.fin is not null
     and e.borrado_en is null;
$$;

-- Del más nuevo al más viejo, de a p_limite (1 a 50), siguiendo desde (inicio, id) del último mostrado.
create function public.entrenamientos_visibles_de_socio(
  p_gimnasio uuid, p_socio uuid,
  p_antes_inicio timestamptz default null, p_antes_id uuid default null, p_limite integer default 20
)
returns table (
  id uuid, titulo text, inicio timestamptz, fin timestamptz, duracion_s integer,
  volumen_kg numeric, series_total integer, comentarios bigint
)
language sql stable security invoker set search_path = '' as $$
  select e.id, e.titulo, e.inicio, e.fin, e.duracion_s, e.volumen_kg, e.series_total,
         (select count(*) from public.comentario c where c.entrenamiento_id = e.id)
    from public.entrenamiento e
   where e.usuario_id = p_socio
     and e.gimnasio_id = p_gimnasio
     and e.usuario_id <> (select auth.uid())
     and e.visible_entrenador
     and e.fin is not null
     and e.borrado_en is null
     and (p_antes_inicio is null or (e.inicio, e.id) < (p_antes_inicio, p_antes_id))
   order by e.inicio desc, e.id desc
   limit least(greatest(coalesce(p_limite, 20), 1), 50);
$$;

create function public.ejercicios_visibles_de_socio(p_gimnasio uuid, p_socio uuid)
returns table (ejercicio_id uuid, nombre text, tipo public.tipo_ejercicio, sesiones bigint, ultima timestamptz)
language sql stable security invoker set search_path = '' as $$
  select d.ejercicio_id, j.nombre, j.tipo, count(distinct e.id), max(e.inicio)
    from public.entrenamiento e
    join public.ejercicio_de_entrenamiento d on d.entrenamiento_id = e.id
    join public.ejercicio j on j.id = d.ejercicio_id
   where e.usuario_id = p_socio
     and e.gimnasio_id = p_gimnasio
     and e.usuario_id <> (select auth.uid())
     and e.visible_entrenador
     and e.fin is not null
     and e.borrado_en is null
   group by d.ejercicio_id, j.nombre, j.tipo
   order by max(e.inicio) desc, j.nombre;
$$;

-- Misma forma que series_de_ejercicio (C-18): el panel calcula 1RM y mejor peso con @app/shared.
create function public.series_visibles_de_ejercicio(p_gimnasio uuid, p_socio uuid, p_ejercicio uuid)
returns table (
  entrenamiento_id uuid,
  inicio timestamptz,
  tipo_ejercicio public.tipo_ejercicio,
  peso_corporal_kg numeric,
  series jsonb
)
language sql stable security invoker set search_path = '' as $$
  select e.id, e.inicio, j.tipo, e.peso_corporal_kg, v.series
    from public.entrenamiento e
    join public.ejercicio_de_entrenamiento d on d.entrenamiento_id = e.id
    join public.ejercicio j on j.id = d.ejercicio_id
    cross join lateral (
      select jsonb_agg(jsonb_build_object(
               'tipoSerie', s.tipo_serie, 'pesoKg', s.peso_kg, 'reps', s.reps,
               'duracionS', s.duracion_s, 'distanciaM', s.distancia_m)
             order by s.numero, s.id) as series
        from public.serie_registrada s
       where s.ejercicio_entrenamiento_id = d.id
         and s.completada
         and s.borrada_en is null
         and s.tipo_serie <> 'calentamiento'
    ) v
   where e.usuario_id = p_socio
     and e.gimnasio_id = p_gimnasio
     and e.usuario_id <> (select auth.uid())
     and d.ejercicio_id = p_ejercicio
     and e.visible_entrenador
     and e.fin is not null
     and e.borrado_en is null
     and v.series is not null
   order by e.inicio, d.orden;
$$;

-- -----------------------------------------------------------------------------
-- 4. Comentarios con el nombre del autor (D6). security definer: quien lee no ve el perfil del
--    autor; cada función filtra explícitamente por lo que la persona puede ver.
-- -----------------------------------------------------------------------------
-- Los comentarios de un entrenamiento que la persona puede ver (socio dueño o entrenador).
create function public.comentarios_de_entrenamiento(p_entrenamiento uuid)
returns table (
  id uuid, texto text, creado_en timestamptz, editado boolean,
  autor_id uuid, autor_nombre text, autor_apellido text, es_propio boolean
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.texto, c.creado_en, c.actualizado_en > c.creado_en,
         c.autor_id, pc.nombre, pc.apellido, c.autor_id = (select auth.uid())
    from public.comentario c
    join public.entrenamiento e on e.id = c.entrenamiento_id
    left join public.perfil_cadena pc on pc.usuario_id = c.autor_id and pc.gimnasio_id = e.gimnasio_id
   where c.entrenamiento_id = p_entrenamiento
     and privado.puede_ver_entrenamiento(p_entrenamiento)
   order by c.creado_en, c.id;
$$;

-- Los comentarios sobre los entrenamientos propios en una cadena, del más nuevo al más viejo.
create function public.mis_comentarios(
  p_gimnasio uuid, p_antes_creado timestamptz default null, p_antes_id uuid default null, p_limite integer default 20
)
returns table (
  id uuid, texto text, creado_en timestamptz, editado boolean, leido boolean,
  entrenamiento_id uuid, entrenamiento_titulo text, entrenamiento_inicio timestamptz,
  autor_nombre text, autor_apellido text
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.texto, c.creado_en, c.actualizado_en > c.creado_en,
         exists (select 1 from public.comentario_lectura l where l.comentario_id = c.id),
         e.id, e.titulo, e.inicio, pc.nombre, pc.apellido
    from public.comentario c
    join public.entrenamiento e on e.id = c.entrenamiento_id
    left join public.perfil_cadena pc on pc.usuario_id = c.autor_id and pc.gimnasio_id = e.gimnasio_id
   where e.usuario_id = (select auth.uid())
     and e.gimnasio_id = p_gimnasio
     and e.borrado_en is null
     and privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[])
     and (p_antes_creado is null or (c.creado_en, c.id) < (p_antes_creado, p_antes_id))
   order by c.creado_en desc, c.id desc
   limit least(greatest(coalesce(p_limite, 20), 1), 50);
$$;

-- Cantidad de no leídos y el más reciente, para el aviso de Inicio. Siempre devuelve una fila.
create function public.comentarios_no_leidos(p_gimnasio uuid)
returns table (cantidad bigint, ultimo_texto text, ultimo_autor_nombre text, ultimo_autor_apellido text)
language sql stable security definer set search_path = '' as $$
  with no_leidos as (
    select c.id, c.texto, c.creado_en, pc.nombre, pc.apellido
      from public.comentario c
      join public.entrenamiento e on e.id = c.entrenamiento_id
      left join public.perfil_cadena pc on pc.usuario_id = c.autor_id and pc.gimnasio_id = e.gimnasio_id
     where e.usuario_id = (select auth.uid())
       and e.gimnasio_id = p_gimnasio
       and e.borrado_en is null
       and privado.es_miembro(p_gimnasio, array['socio']::public.rol_membresia[])
       and not exists (select 1 from public.comentario_lectura l where l.comentario_id = c.id)
  )
  select (select count(*) from no_leidos), u.texto, u.nombre, u.apellido
    from (select 1) una
    left join lateral (select * from no_leidos order by creado_en desc, id desc limit 1) u on true;
$$;

-- Marca leídos comentarios propios. Un id ajeno (o de un entrenamiento borrado) rechaza todo con
-- SIN_PERMISO; un comentario que ya no existe se ignora. Devuelve cuántos quedaron leídos ahora.
create function public.marcar_comentarios_leidos(p_ids uuid[]) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_marcados integer;
begin
  perform privado.usuario_actual();
  perform privado.exigir(coalesce(cardinality(p_ids), 0) <= 200, 'DEMASIADOS_COMENTARIOS');
  perform privado.exigir(not exists (
    select 1 from public.comentario c where c.id = any (p_ids) and not privado.es_comentario_mio(c.id)), 'SIN_PERMISO');

  insert into public.comentario_lectura (comentario_id)
  select c.id from public.comentario c where c.id = any (p_ids)
  on conflict (comentario_id) do nothing;
  get diagnostics v_marcados = row_count;
  return v_marcados;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Permisos de las funciones nuevas
-- -----------------------------------------------------------------------------
revoke all on function
  public.socios_visibles_entrenador(uuid),
  public.resumen_socio_entrenador(uuid, uuid, timestamptz),
  public.entrenamientos_visibles_de_socio(uuid, uuid, timestamptz, uuid, integer),
  public.ejercicios_visibles_de_socio(uuid, uuid),
  public.series_visibles_de_ejercicio(uuid, uuid, uuid),
  public.comentarios_de_entrenamiento(uuid),
  public.mis_comentarios(uuid, timestamptz, uuid, integer),
  public.comentarios_no_leidos(uuid),
  public.marcar_comentarios_leidos(uuid[])
from public, anon;
grant execute on function
  public.socios_visibles_entrenador(uuid),
  public.resumen_socio_entrenador(uuid, uuid, timestamptz),
  public.entrenamientos_visibles_de_socio(uuid, uuid, timestamptz, uuid, integer),
  public.ejercicios_visibles_de_socio(uuid, uuid),
  public.series_visibles_de_ejercicio(uuid, uuid, uuid),
  public.comentarios_de_entrenamiento(uuid),
  public.mis_comentarios(uuid, timestamptz, uuid, integer),
  public.comentarios_no_leidos(uuid),
  public.marcar_comentarios_leidos(uuid[])
to authenticated;
