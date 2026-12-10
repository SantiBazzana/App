-- C-37 · Marca de la cadena en el panel (design D1, D4, D5).
--   El Jefe de Administradores (y el superadmin) cambia el color de acento y el logo de su cadena.
--   El nombre de la cadena y el de la app siguen siendo de la plataforma (D2, DD-13).

-- -----------------------------------------------------------------------------
-- 1. Helpers
-- -----------------------------------------------------------------------------
-- Jefe de esa cadena o superadmin. (`gestiona_cadena` de C-36 también incluye a los admins de sede.)
create function privado.es_jefe_de(p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select privado.es_superadmin()
      or privado.es_miembro(p_gimnasio, array['jefe_admin']::public.rol_membresia[]);
$$;

-- Cadena dueña de una ruta `<gimnasio_id>/<archivo>` del bucket `marcas`, o null si no es una.
create function privado.cadena_de_ruta(p_nombre text) returns uuid
language sql stable security definer set search_path = '' as $$
  select case when privado.ruta_de_cadena(p_nombre) then split_part(p_nombre, '/', 1)::uuid end;
$$;

revoke all on function privado.es_jefe_de(uuid), privado.cadena_de_ruta(text) from public, anon;
grant execute on function privado.es_jefe_de(uuid), privado.cadena_de_ruta(text) to authenticated;

-- -----------------------------------------------------------------------------
-- 2. RPC: color y logo desde el panel (D4)
-- -----------------------------------------------------------------------------
create function public.panel_actualizar_marca(p_gimnasio uuid, p_color_acento text, p_logo_path text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_color text := nullif(lower(trim(coalesce(p_color_acento, ''))), '');
  v_logo text := nullif(trim(coalesce(p_logo_path, '')), '');
  v_actual public.gimnasio;
  v_campos text[] := '{}';
begin
  perform privado.exigir(auth.uid() is not null and privado.es_jefe_de(p_gimnasio), 'SIN_PERMISO');
  select * into v_actual from public.gimnasio g where g.id = p_gimnasio for update;
  perform privado.exigir(found, 'SIN_PERMISO');
  perform privado.exigir(v_color is null or v_color ~ '^#[0-9a-f]{6}$', 'COLOR_INVALIDO');
  perform privado.exigir(v_logo is null or privado.cadena_de_ruta(v_logo) = p_gimnasio, 'LOGO_INVALIDO');

  if v_actual.color_acento is distinct from v_color then v_campos := array_append(v_campos, 'colorAcento'); end if;
  if v_actual.logo_path is distinct from v_logo then v_campos := array_append(v_campos, 'logo'); end if;

  update public.gimnasio set color_acento = v_color, logo_path = v_logo where id = p_gimnasio;
  perform privado.registrar_si_superadmin('actualizar_marca', p_gimnasio, jsonb_build_object('campos', to_jsonb(v_campos)));
end;
$$;

revoke all on function public.panel_actualizar_marca(uuid, text, text) from public, anon;
grant execute on function public.panel_actualizar_marca(uuid, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 3. Storage: el Jefe escribe solo en la carpeta de su cadena (D5)
-- -----------------------------------------------------------------------------
drop policy marcas_select on storage.objects;
drop policy marcas_insert on storage.objects;
drop policy marcas_update on storage.objects;
drop policy marcas_delete on storage.objects;

create policy marcas_select on storage.objects for select to authenticated
  using (bucket_id = 'marcas' and privado.es_jefe_de(privado.cadena_de_ruta(name)));
create policy marcas_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'marcas' and privado.cadena_de_ruta(name) is not null and privado.es_jefe_de(privado.cadena_de_ruta(name)));
create policy marcas_update on storage.objects for update to authenticated
  using (bucket_id = 'marcas' and privado.es_jefe_de(privado.cadena_de_ruta(name)))
  with check (bucket_id = 'marcas' and privado.cadena_de_ruta(name) is not null and privado.es_jefe_de(privado.cadena_de_ruta(name)));
create policy marcas_delete on storage.objects for delete to authenticated
  using (bucket_id = 'marcas' and privado.es_jefe_de(privado.cadena_de_ruta(name)));
