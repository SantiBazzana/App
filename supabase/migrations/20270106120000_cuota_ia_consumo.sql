-- =============================================================================
-- fix-cuota-ia-borrado-foto (CRÍTICO, aprobado por el usuario el 2026-12-14)
--   D1  la cuota se cuenta sobre un registro propio, que no se borra con la foto
--   D2  se purgan los consumos de más de un día
--   D3  borrar los datos de la cadena borra también el consumo
-- Antes se contaban las filas de analisis_ia: borrar la foto las borraba en cascada y devolvía cupo.
-- Diseño: openspec/changes/fix-cuota-ia-borrado-foto/design.md
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Registro de consumo (D1): sin FK al análisis ni a la foto, sin datos de la comida
-- -----------------------------------------------------------------------------
create table privado.consumo_ia (
  analisis_id uuid primary key,
  usuario_id uuid not null references public.perfil (id) on delete cascade,
  gimnasio_id uuid not null references public.gimnasio (id) on delete cascade,
  dia_cadena date not null
);
create index consumo_ia_cuota_idx on privado.consumo_ia (usuario_id, gimnasio_id, dia_cadena);
create index consumo_ia_gimnasio_idx on privado.consumo_ia (gimnasio_id);

-- Solo lo usan funciones security definer: sin políticas y sin grants.
revoke all on privado.consumo_ia from public, anon, authenticated;
alter table privado.consumo_ia enable row level security;
alter table privado.consumo_ia force row level security;

-- No hay trigger de `delete` a propósito: borrar un análisis no devuelve su lugar.
create function privado.anotar_consumo_ia() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  if new.estado = 'error' then
    delete from privado.consumo_ia c where c.analisis_id = new.id;
    return null;
  end if;
  insert into privado.consumo_ia (analisis_id, usuario_id, gimnasio_id, dia_cadena)
  values (new.id, new.usuario_id, new.gimnasio_id, new.dia_cadena)
  on conflict (analisis_id) do update set dia_cadena = excluded.dia_cadena;
  if tg_op = 'INSERT' then
    delete from privado.consumo_ia c
     where c.usuario_id = new.usuario_id and c.gimnasio_id = new.gimnasio_id
       and c.dia_cadena < new.dia_cadena - 1;
  end if;
  return null;
end;
$$;
revoke all on function privado.anotar_consumo_ia() from public, anon, authenticated;
create trigger analisis_ia_consumo after insert or update of estado, dia_cadena on public.analisis_ia
  for each row execute function privado.anotar_consumo_ia();

-- Lo consumido hasta ahora (lo de fotos ya borradas no se puede recuperar).
insert into privado.consumo_ia (analisis_id, usuario_id, gimnasio_id, dia_cadena)
select a.id, a.usuario_id, a.gimnasio_id, a.dia_cadena from public.analisis_ia a
 where a.estado <> 'error' and a.dia_cadena >= current_date - 2;

-- -----------------------------------------------------------------------------
-- 2. Reservar, consultar la cuota y borrar los datos del titular
-- -----------------------------------------------------------------------------
create or replace function public.reservar_analisis_ia(p_usuario uuid, p_foto uuid) returns public.analisis_ia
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
    (select count(*) from privado.consumo_ia c
      where c.usuario_id = p_usuario and c.gimnasio_id = v_foto.gimnasio_id
        and c.dia_cadena = v_dia) < privado.analisis_ia_por_socio_dia(),
    'CUOTA_AGOTADA');

  insert into public.analisis_ia (foto_id, usuario_id, gimnasio_id, dia_cadena)
  values (p_foto, p_usuario, v_foto.gimnasio_id, v_dia)
  returning * into v_analisis;
  return v_analisis;
end;
$$;

create or replace function public.mi_cuota_ia(p_gimnasio uuid)
returns table (habilitada boolean, tope integer, usados integer, restantes integer)
language sql stable security definer set search_path = '' as $$
  with base as (
    select (privado.gimnasio_activo(p_gimnasio)
            and exists (select 1 from public.gimnasio g where g.id = p_gimnasio and g.ia_habilitada)
            and privado.puede_subir_foto_comida((select auth.uid()), p_gimnasio)) as habilitada,
           privado.analisis_ia_por_socio_dia() as tope,
           (select count(*)::integer from privado.consumo_ia c
             where c.usuario_id = (select auth.uid()) and c.gimnasio_id = p_gimnasio
               and c.dia_cadena = privado.dia_cadena(p_gimnasio)) as usados
  )
  select b.habilitada, b.tope, b.usados,
         case when b.habilitada then greatest(b.tope - b.usados, 0) else 0 end
    from base b;
$$;

create or replace function public.borrar_datos_titular(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir(not (public.resumen_borrado_titular(p_usuario, p_gimnasio) ->> 'personal')::boolean,
                         'ROL_DE_PERSONAL');
  perform set_config('app.borrando_titular', 'on', true);

  -- Fotos de comida (sus análisis se van con ellas); los archivos los borra la Edge Function antes.
  delete from public.foto_comida where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from privado.consumo_ia where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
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
