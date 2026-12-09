-- C-26 (D3): limpieza de fotos huérfanas del bucket `ejercicios-media` (anotada en C-11 D6).
-- Mismo patrón que la limpieza de exportaciones (C-25): pg_cron → privado.pedir_limpieza_media →
-- Edge Function `limpiar-media-huerfana`, que valida la clave de Vault y borra con la API de Storage
-- (Storage no se borra desde SQL). Sin los secretos de Vault la tarea no hace nada.

-- Fotos que ningún ejercicio no borrado usa y que se subieron hace más de p_gracia. La gracia cubre
-- la foto que la app sube antes de guardar el ejercicio. Una copia por duplicado usa la misma ruta
-- que el original, así que la foto sigue viva mientras viva alguna copia.
create function public.media_ejercicio_huerfana(p_gracia interval default interval '24 hours',
                                                p_limite integer default 500)
returns setof text
language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
  where o.bucket_id = 'ejercicios-media'
    and o.created_at < now() - p_gracia
    and not exists (
      select 1 from public.ejercicio e
      where e.media_path = o.name and e.borrado_en is null)
  order by o.created_at
  limit p_limite;
$$;
revoke all on function public.media_ejercicio_huerfana(interval, integer) from public, anon, authenticated;
grant execute on function public.media_ejercicio_huerfana(interval, integer) to service_role;

create function privado.pedir_limpieza_media() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'url_funciones');
  v_clave text := (select decrypted_secret from vault.decrypted_secrets where name = 'clave_limpieza');
begin
  if v_url is null or v_clave is null then
    return;
  end if;
  perform net.http_post(
    url := v_url || '/limpiar-media-huerfana',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-clave-limpieza', v_clave),
    body := '{}'::jsonb);
end;
$$;
revoke all on function privado.pedir_limpieza_media() from public, anon, authenticated;

-- Una vez por día, a las 04:00 UTC (01:00 en Argentina).
select cron.schedule('limpiar-media-huerfana', '0 4 * * *', 'select privado.pedir_limpieza_media()');
