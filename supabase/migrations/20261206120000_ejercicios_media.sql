-- C-11: foto del ejercicio personal.
-- Bucket privado `ejercicios-media` con ruta `<cadena>/<persona>/<archivo>` y sus políticas sobre storage.objects.
-- No modifica tablas existentes; agrega un índice para resolver qué ejercicio usa cada foto.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ejercicios-media', 'ejercicios-media', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp']);

create index ejercicio_media_path_idx on public.ejercicio (media_path)
  where media_path is not null and borrado_en is null;

-- Cadena de la ruta, si la ruta tiene exactamente la forma <cadena>/<persona>/<archivo>
-- y la persona es el usuario actual. Devuelve null en cualquier otro caso.
create function privado.cadena_de_media_propia(p_nombre text) returns uuid
language sql stable security definer set search_path = '' as $$
  select case
    when array_length(c.carpetas, 1) = 2
     and c.carpetas[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     and c.carpetas[2] = (select auth.uid())::text
    then c.carpetas[1]::uuid
  end
  from (select storage.foldername(p_nombre) as carpetas) c;
$$;

-- ¿El usuario actual puede subir o borrar este archivo?
-- Su carpeta, en una cadena activa donde es miembro activo.
create function privado.puede_subir_media_ejercicio(p_nombre text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select privado.gimnasio_activo(g) and privado.es_miembro(g)
       from (select privado.cadena_de_media_propia(p_nombre) as g) x
      where g is not null),
    false);
$$;

-- ¿El usuario actual puede ver este archivo?
-- Es el dueño de la carpeta, o ve un ejercicio no borrado que lo usa (así la copia muestra la foto del original).
create function privado.puede_ver_media_ejercicio(p_nombre text) returns boolean
language sql stable security definer set search_path = '' as $$
  select privado.cadena_de_media_propia(p_nombre) is not null
      or exists (
        select 1 from public.ejercicio e
         where e.media_path = p_nombre
           and e.borrado_en is null
           and privado.puede_ver_ejercicio(e.ambito, e.gimnasio_id, e.usuario_id)
      );
$$;

revoke all on function privado.cadena_de_media_propia(text),
  privado.puede_subir_media_ejercicio(text),
  privado.puede_ver_media_ejercicio(text) from public, anon;
grant execute on function privado.cadena_de_media_propia(text),
  privado.puede_subir_media_ejercicio(text),
  privado.puede_ver_media_ejercicio(text) to authenticated;

create policy "ejercicios_media_subir" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'ejercicios-media' and privado.puede_subir_media_ejercicio(name));

create policy "ejercicios_media_ver" on storage.objects
  for select to authenticated
  using (bucket_id = 'ejercicios-media' and privado.puede_ver_media_ejercicio(name));

create policy "ejercicios_media_borrar" on storage.objects
  for delete to authenticated
  using (bucket_id = 'ejercicios-media' and privado.puede_subir_media_ejercicio(name));
