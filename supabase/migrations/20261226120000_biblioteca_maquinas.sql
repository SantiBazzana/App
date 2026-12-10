-- =============================================================================
-- C-38 panel-biblioteca-maquinas-qr
--   D5  Con el módulo apagado los miembros no ven las máquinas (el superadmin sí).
--   D6  escanear_maquina: máquina, sede y ejercicios con el último registro; suma la sede habitual.
--   D7  admin_plataforma_modulo_maquinas: el superadmin enciende o apaga el módulo, auditado.
--   D3  Bucket público `maquinas` para las fotos: <gimnasio_id>/<maquina_id>/<archivo>.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Lectura atada al módulo (D5)
-- -----------------------------------------------------------------------------
create function privado.modulo_maquinas(p_gimnasio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select g.modulo_qr_maquinas from public.gimnasio g where g.id = p_gimnasio), false);
$$;
revoke all on function privado.modulo_maquinas(uuid) from public, anon;
grant execute on function privado.modulo_maquinas(uuid) to authenticated;

create or replace function privado.puede_ver_maquina(p_maquina uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.maquina m
     where m.id = p_maquina
       and (privado.es_superadmin()
            or (privado.es_miembro(m.gimnasio_id) and privado.modulo_maquinas(m.gimnasio_id)))
  );
$$;

drop policy maquina_select on public.maquina;
create policy maquina_select on public.maquina for select to authenticated
  using ((select privado.es_superadmin())
         or (privado.es_miembro(gimnasio_id) and privado.modulo_maquinas(gimnasio_id)));

-- El código lo asigna siempre el trigger maquina_codigo_qr: el default solo evita que los tipos
-- generados lo pidan al insertar desde el panel (D3).
alter table public.maquina alter column codigo_qr set default '';

-- -----------------------------------------------------------------------------
-- 2. Escanear una máquina (D6)
-- -----------------------------------------------------------------------------
create function public.escanear_maquina(p_codigo text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := privado.usuario_actual();
  v_codigo text := upper(regexp_replace(coalesce(p_codigo, ''), '[[:space:]-]', '', 'g'));
  v_m record;
  v_socio uuid;
  v_ejercicios jsonb;
begin
  select m.id, m.nombre, m.ubicacion, m.foto_path, m.gimnasio_id, m.sede_id, s.nombre as sede_nombre,
         g.modulo_qr_maquinas as modulo
    into v_m
    from public.maquina m
    join public.sede s on s.id = m.sede_id
    join public.gimnasio g on g.id = m.gimnasio_id
   where m.codigo_qr = v_codigo and m.borrado_en is null;

  -- Inexistente, borrada o de una cadena donde no es miembro activo: la misma respuesta.
  perform privado.exigir(v_m.id is not null and privado.es_miembro(v_m.gimnasio_id), 'MAQUINA_INEXISTENTE');
  perform privado.exigir(v_m.modulo, 'MODULO_NO_HABILITADO');

  -- Sede habitual (RN-TE-08): solo para quien es socio activo de la cadena.
  select mb.id into v_socio
    from public.membresia mb
   where mb.usuario_id = v_uid and mb.gimnasio_id = v_m.gimnasio_id and mb.rol = 'socio' and mb.estado = 'activa';
  if v_socio is not null then
    insert into public.membresia_sede (membresia_id, sede_id, origen)
    values (v_socio, v_m.sede_id, 'maquina')
    on conflict (membresia_id, sede_id) do update
      set baja_en = null, origen = 'maquina', alta_en = now()
      where public.membresia_sede.baja_en is not null;
  end if;

  -- Último registro por ejercicio: el entrenamiento más reciente, no borrado y terminado, en esta
  -- cadena, con al menos una serie completada que no sea de calentamiento.
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', e.id, 'nombre', e.nombre, 'tipo', e.tipo, 'equipamiento', e.equipamiento,
           'musculo', e.musculo_primario, 'ultimo', u.ultimo) order by privado.normalizar(e.nombre)), '[]'::jsonb)
    into v_ejercicios
    from public.maquina_ejercicio me
    join public.ejercicio e on e.id = me.ejercicio_id and e.borrado_en is null
    left join lateral (
      select jsonb_build_object(
               'fecha', en.inicio,
               'series', (select jsonb_agg(jsonb_build_object(
                                   'tipo_serie', sr.tipo_serie, 'peso_kg', sr.peso_kg, 'reps', sr.reps,
                                   'duracion_s', sr.duracion_s, 'distancia_m', sr.distancia_m) order by sr.numero)
                            from public.serie_registrada sr
                           where sr.ejercicio_entrenamiento_id = ee.id and sr.completada
                             and sr.tipo_serie <> 'calentamiento' and sr.borrada_en is null)) as ultimo
        from public.ejercicio_de_entrenamiento ee
        join public.entrenamiento en on en.id = ee.entrenamiento_id
       where ee.ejercicio_id = e.id and en.usuario_id = v_uid and en.gimnasio_id = v_m.gimnasio_id
         and en.borrado_en is null and en.fin is not null
         and exists (select 1 from public.serie_registrada sr
                      where sr.ejercicio_entrenamiento_id = ee.id and sr.completada
                        and sr.tipo_serie <> 'calentamiento' and sr.borrada_en is null)
       order by en.inicio desc
       limit 1
    ) u on true
   where me.maquina_id = v_m.id;

  return jsonb_build_object(
    'maquina', jsonb_build_object('id', v_m.id, 'nombre', v_m.nombre, 'ubicacion', v_m.ubicacion, 'foto_path', v_m.foto_path),
    'sede', jsonb_build_object('id', v_m.sede_id, 'nombre', v_m.sede_nombre),
    'ejercicios', v_ejercicios);
end;
$$;
revoke all on function public.escanear_maquina(text) from public, anon;
grant execute on function public.escanear_maquina(text) to authenticated;

-- -----------------------------------------------------------------------------
-- 3. Módulo de máquinas desde la plataforma (D7)
-- -----------------------------------------------------------------------------
alter table public.accion_plataforma drop constraint accion_plataforma_accion_check;
alter table public.accion_plataforma add constraint accion_plataforma_accion_check check (accion in (
  'crear_cadena', 'cambiar_estado_cadena', 'cambiar_plan', 'actualizar_marca',
  'crear_sede', 'cerrar_sede', 'reabrir_sede',
  'alta_jefe_admin', 'baja_jefe_admin',
  'crear_invitacion', 'revocar_invitacion', 'alta_masiva', 'reenviar_invitaciones',
  'modulo_maquinas'));

create function public.admin_plataforma_modulo_maquinas(p_gimnasio uuid, p_activo boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir_superadmin();
  perform privado.exigir(p_activo is not null, 'DATOS_INVALIDOS');
  update public.gimnasio set modulo_qr_maquinas = p_activo where id = p_gimnasio;
  perform privado.exigir(found, 'CADENA_INEXISTENTE');
  perform privado.registrar_accion('modulo_maquinas', p_gimnasio, jsonb_build_object('activo', p_activo));
end;
$$;
revoke all on function public.admin_plataforma_modulo_maquinas(uuid, boolean) from public, anon;
grant execute on function public.admin_plataforma_modulo_maquinas(uuid, boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Fotos de máquinas (D3): <gimnasio_id>/<maquina_id>/<archivo>, públicas.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('maquinas', 'maquinas', true, 2097152, array['image/png', 'image/jpeg', 'image/webp']);

-- La carpeta tiene que ser una máquina no borrada de esa cadena que la persona gestiona.
create function privado.gestiona_foto_de_maquina(p_nombre text) returns boolean
language sql stable security definer set search_path = '' as $$
  select array_length(string_to_array(p_nombre, '/'), 1) = 3
     and split_part(p_nombre, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     and split_part(p_nombre, '/', 2) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     and exists (
       select 1 from public.maquina m
        where m.id = split_part(p_nombre, '/', 2)::uuid
          and m.gimnasio_id = split_part(p_nombre, '/', 1)::uuid
          and m.borrado_en is null
          and privado.puede_gestionar_maquina(m.gimnasio_id, m.sede_id));
$$;
revoke all on function privado.gestiona_foto_de_maquina(text) from public, anon;
grant execute on function privado.gestiona_foto_de_maquina(text) to authenticated;

create policy maquinas_select on storage.objects for select to authenticated
  using (bucket_id = 'maquinas' and privado.gestiona_foto_de_maquina(name));
create policy maquinas_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'maquinas' and privado.gestiona_foto_de_maquina(name));
create policy maquinas_update on storage.objects for update to authenticated
  using (bucket_id = 'maquinas' and privado.gestiona_foto_de_maquina(name))
  with check (bucket_id = 'maquinas' and privado.gestiona_foto_de_maquina(name));
create policy maquinas_delete on storage.objects for delete to authenticated
  using (bucket_id = 'maquinas' and privado.gestiona_foto_de_maquina(name));
