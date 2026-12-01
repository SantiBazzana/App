-- =============================================================================
-- C-05 auth-email-google-apple (CRÍTICO, aprobado por el usuario el 2026-12-01), design D3
--
-- El registro manda nombre, apellido, fecha de nacimiento y sexo como metadatos del usuario.
-- Al activarse la primera membresía en una cadena, su perfil toma esos datos si son válidos;
-- si no, quedan vacíos. Nunca copia del perfil de otra cadena (DD-13).
-- Los metadatos los carga el propio usuario: se validan antes de copiarlos.
-- =============================================================================

-- Fecha ISO (AAAA-MM-DD) válida, no futura y desde 1900; si no, null.
create function privado.fecha_nacimiento_valida(p_texto text) returns date
language plpgsql immutable set search_path = '' as $$
declare
  v_fecha date;
begin
  if p_texto is null or p_texto !~ '^\d{4}-\d{2}-\d{2}$' then
    return null;
  end if;
  begin
    v_fecha := p_texto::date;
  exception when others then
    return null;
  end;
  if v_fecha < date '1900-01-01' or v_fecha > current_date then
    return null;
  end if;
  return v_fecha;
end;
$$;

-- Sexo del enum; si no, null.
create function privado.sexo_valido(p_texto text) returns public.sexo
language sql immutable set search_path = '' as $$
  select s from unnest(enum_range(null::public.sexo)) as s where s::text = p_texto;
$$;

revoke all on function privado.fecha_nacimiento_valida(text) from public, anon, authenticated;
revoke all on function privado.sexo_valido(text) from public, anon, authenticated;

create or replace function privado.crear_perfil_cadena() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.estado = 'activa' then
    insert into public.perfil_cadena (usuario_id, gimnasio_id, nombre, apellido, fecha_nacimiento, sexo)
    select new.usuario_id, new.gimnasio_id,
           nullif(left(trim(u.raw_user_meta_data ->> 'nombre'), 80), ''),
           nullif(left(trim(u.raw_user_meta_data ->> 'apellido'), 80), ''),
           privado.fecha_nacimiento_valida(u.raw_user_meta_data ->> 'fecha_nacimiento'),
           privado.sexo_valido(u.raw_user_meta_data ->> 'sexo')
      from (select new.usuario_id as id) x
      left join auth.users u on u.id = x.id
    on conflict (usuario_id, gimnasio_id) do nothing;
  end if;
  return new;
end;
$$;
