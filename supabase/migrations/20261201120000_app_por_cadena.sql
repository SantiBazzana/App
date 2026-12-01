-- =============================================================================
-- C-51 app-por-cadena (CRÍTICO, aprobado por el usuario el 2026-11-30)
--
-- Una app por cadena y "opción A" de cuentas: un mismo email es un mismo usuario,
-- pero todo lo personal es de cada cadena (DD-13).
--   D1  `perfil` queda como cuenta (identidad); los datos personales y las
--       preferencias pasan a `perfil_cadena` (persona × cadena).
--   D2  El perfil de la cadena se crea al activarse la primera membresía.
--   D3  RLS de `perfil_cadena`: solo la propia fila; el staff usa funciones.
--   D4  `estado_servicio(slug)`: única consulta pública sin sesión.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Perfil por cadena (D1)
-- -----------------------------------------------------------------------------
create table public.perfil_cadena (
  usuario_id uuid not null references public.perfil (id) on delete cascade,
  gimnasio_id uuid not null references public.gimnasio (id),
  nombre text check (nombre is null or length(nombre) <= 80),
  apellido text check (apellido is null or length(apellido) <= 80),
  fecha_nacimiento date,
  sexo public.sexo,
  altura_cm numeric(5, 1) check (altura_cm is null or altura_cm between 100 and 250),
  unidad_peso public.unidad_peso not null default 'kg',
  tema public.tema not null default 'oscuro',
  tamano_texto numeric(3, 2) not null default 1 check (tamano_texto in (0.9, 1, 1.15, 1.3)),
  -- Autorización del tutor de un menor: consentimiento ante ESTA cadena.
  tutor_autorizado_en timestamptz,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (usuario_id, gimnasio_id)
);
-- FK y consultas por cadena (funciones de alcance del staff).
create index perfil_cadena_gimnasio_idx on public.perfil_cadena (gimnasio_id);

create trigger perfil_cadena_actualizado before update on public.perfil_cadena
  for each row execute function privado.tocar_actualizado_en();

-- Copia lo existente (bases de desarrollo) antes de quitar las columnas de `perfil`.
insert into public.perfil_cadena (usuario_id, gimnasio_id, nombre, apellido, fecha_nacimiento, sexo,
                                  altura_cm, unidad_peso, tema, tamano_texto, tutor_autorizado_en)
select distinct on (m.usuario_id, m.gimnasio_id)
       m.usuario_id, m.gimnasio_id, p.nombre, p.apellido, p.fecha_nacimiento, p.sexo,
       p.altura_cm, p.unidad_peso, p.tema, p.tamano_texto, p.tutor_autorizado_en
  from public.membresia m
  join public.perfil p on p.id = m.usuario_id
 where m.estado = 'activa'
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- 2. `perfil` queda solo como cuenta (D1)
-- -----------------------------------------------------------------------------
revoke update on public.perfil from authenticated;
alter table public.perfil
  drop column nombre,
  drop column apellido,
  drop column fecha_nacimiento,
  drop column sexo,
  drop column altura_cm,
  drop column unidad_peso,
  drop column tema,
  drop column tamano_texto,
  drop column tutor_autorizado_en;
drop policy perfil_update on public.perfil;

-- El registro crea solo la cuenta. Nunca toma es_superadmin de los metadatos.
create or replace function privado.crear_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfil (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Perfil de la cadena al activarse una membresía (D2)
--    Valores por defecto + nombre y apellido del registro. Nunca copia de otra cadena.
-- -----------------------------------------------------------------------------
create function privado.crear_perfil_cadena() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.estado = 'activa' then
    insert into public.perfil_cadena (usuario_id, gimnasio_id, nombre, apellido)
    select new.usuario_id, new.gimnasio_id,
           nullif(left(trim(u.raw_user_meta_data ->> 'nombre'), 80), ''),
           nullif(left(trim(u.raw_user_meta_data ->> 'apellido'), 80), '')
      from (select new.usuario_id as id) x
      left join auth.users u on u.id = x.id
    on conflict (usuario_id, gimnasio_id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function privado.crear_perfil_cadena() from public, anon, authenticated;

create trigger membresia_crea_perfil_cadena after insert or update of estado on public.membresia
  for each row execute function privado.crear_perfil_cadena();

-- -----------------------------------------------------------------------------
-- 4. Permisos y RLS de `perfil_cadena` (D3)
-- -----------------------------------------------------------------------------
revoke all on public.perfil_cadena from anon, authenticated;
grant select on public.perfil_cadena to authenticated;
grant update (nombre, apellido, fecha_nacimiento, sexo, altura_cm, unidad_peso, tema, tamano_texto)
  on public.perfil_cadena to authenticated;

alter table public.perfil_cadena enable row level security;
alter table public.perfil_cadena force row level security;

-- La propia fila si tiene (o tuvo) membresía en esa cadena; y el superadmin.
-- Con la membresía de baja la sigue viendo para poder exportar sus datos (C-25).
create policy perfil_cadena_select on public.perfil_cadena for select to authenticated
  using (
    (usuario_id = (select auth.uid())
      and exists (
        select 1 from public.membresia m
         where m.usuario_id = perfil_cadena.usuario_id
           and m.gimnasio_id = perfil_cadena.gimnasio_id
      ))
    or (select privado.es_superadmin())
  );

-- Solo la propia fila, con membresía activa y la cadena activa (suspendida = solo lectura).
create policy perfil_cadena_update on public.perfil_cadena for update to authenticated
  using (
    usuario_id = (select auth.uid())
    and privado.es_miembro(gimnasio_id)
    and privado.gimnasio_activo(gimnasio_id)
  )
  with check (
    usuario_id = (select auth.uid())
    and privado.es_miembro(gimnasio_id)
    and privado.gimnasio_activo(gimnasio_id)
  );

-- -----------------------------------------------------------------------------
-- 5. Funciones de alcance del staff: nombre y apellido del perfil de ESA cadena
-- -----------------------------------------------------------------------------
create or replace function public.personas_de_mi_alcance(p_gimnasio uuid)
returns table (usuario_id uuid, nombre text, apellido text, roles public.rol_membresia[], sedes uuid[])
language sql stable security definer set search_path = '' as $$
  with visibles as (
    select m.id, m.usuario_id, m.rol
      from public.membresia m
     where m.gimnasio_id = p_gimnasio
       and m.estado = 'activa'
       and (
         privado.es_superadmin()
         or privado.es_miembro(p_gimnasio, array['jefe_admin']::public.rol_membresia[])
         or privado.admin_alcanza_membresia(m.id)
         or (m.rol = 'socio' and privado.es_entrenador_de(m.usuario_id, p_gimnasio))
       )
  )
  select v.usuario_id, pc.nombre, pc.apellido,
         array_agg(distinct v.rol order by v.rol) as roles,
         coalesce(array_agg(distinct ms.sede_id) filter (where ms.sede_id is not null), '{}') as sedes
    from visibles v
    join public.perfil p on p.id = v.usuario_id and p.borrado_en is null
    left join public.perfil_cadena pc on pc.usuario_id = v.usuario_id and pc.gimnasio_id = p_gimnasio
    left join public.membresia_sede ms on ms.membresia_id = v.id and ms.baja_en is null
   group by v.usuario_id, pc.nombre, pc.apellido
   order by pc.apellido, pc.nombre;
$$;

create or replace function public.socios_visibles_entrenador(p_gimnasio uuid)
returns table (usuario_id uuid, nombre text, apellido text, sedes uuid[])
language sql stable security definer set search_path = '' as $$
  select m.usuario_id, pc.nombre, pc.apellido,
         coalesce(array_agg(ms.sede_id) filter (where ms.sede_id is not null), '{}')
    from public.membresia m
    join public.perfil p on p.id = m.usuario_id and p.borrado_en is null
    left join public.perfil_cadena pc on pc.usuario_id = m.usuario_id and pc.gimnasio_id = p_gimnasio
    left join public.membresia_sede ms on ms.membresia_id = m.id and ms.baja_en is null
   where m.gimnasio_id = p_gimnasio
     and m.rol = 'socio'
     and m.estado = 'activa'
     and m.usuario_id <> (select auth.uid())
     and privado.es_entrenador_de(m.usuario_id, p_gimnasio)
   group by m.usuario_id, pc.nombre, pc.apellido
   order by pc.apellido, pc.nombre;
$$;

-- -----------------------------------------------------------------------------
-- 6. Estado del servicio sin sesión (D4): solo el estado, nada más.
--    Un slug inexistente responde 'baja' para no revelar qué cadenas existen.
-- -----------------------------------------------------------------------------
create function public.estado_servicio(p_slug text) returns public.estado_gimnasio
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select g.estado from public.gimnasio g where g.slug = p_slug),
    'baja'::public.estado_gimnasio
  );
$$;
revoke all on function public.estado_servicio(text) from public;
grant execute on function public.estado_servicio(text) to anon, authenticated;
