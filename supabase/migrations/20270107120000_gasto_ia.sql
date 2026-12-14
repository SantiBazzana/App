-- =============================================================================
-- fix-costo-ia-borrado-foto (CRÍTICO, aprobado por el usuario el 2026-12-14)
--   D1  el gasto de IA se acumula por cadena, día y modelo
--   D2  lo mantiene un trigger sobre analisis_ia; borrar no resta
--   D3  sin persona: borrar la cuenta no lo toca
--   D4  anotar_gasto_ia para el intento cuya foto se borró mientras respondía el modelo
--   D5  solo el servidor
--   D6  carga inicial desde los análisis que existan
-- Antes el gasto vivía solo en analisis_ia, que se borra en cascada con la foto.
-- Diseño: openspec/changes/fix-costo-ia-borrado-foto/design.md
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Acumulado (D1, D5): sin persona, foto ni análisis
-- -----------------------------------------------------------------------------
create table privado.gasto_ia (
  -- Sin `on delete cascade` a propósito: borrar una cadena con gasto se decide, no pasa solo.
  gimnasio_id uuid not null references public.gimnasio (id),
  dia date not null,
  modelo text not null,
  tokens_entrada bigint not null default 0 check (tokens_entrada >= 0),
  tokens_salida bigint not null default 0 check (tokens_salida >= 0),
  costo_usd numeric(14, 6) not null default 0 check (costo_usd >= 0),
  primary key (gimnasio_id, dia, modelo)
);

revoke all on privado.gasto_ia from public, anon, authenticated;
alter table privado.gasto_ia enable row level security;
alter table privado.gasto_ia force row level security;

create function privado.sumar_gasto_ia(
  p_gimnasio uuid, p_dia date, p_modelo text, p_tokens_entrada bigint, p_tokens_salida bigint, p_costo_usd numeric)
returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_tokens_entrada <= 0 and p_tokens_salida <= 0 and p_costo_usd <= 0 then
    return;
  end if;
  insert into privado.gasto_ia as g (gimnasio_id, dia, modelo, tokens_entrada, tokens_salida, costo_usd)
  values (p_gimnasio, p_dia, coalesce(p_modelo, ''),
          greatest(p_tokens_entrada, 0), greatest(p_tokens_salida, 0), greatest(p_costo_usd, 0))
  on conflict (gimnasio_id, dia, modelo) do update set
    tokens_entrada = g.tokens_entrada + excluded.tokens_entrada,
    tokens_salida = g.tokens_salida + excluded.tokens_salida,
    costo_usd = g.costo_usd + excluded.costo_usd;
end;
$$;
revoke all on function privado.sumar_gasto_ia(uuid, date, text, bigint, bigint, numeric) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. Trigger (D2): suma lo que cada escritura agrega. No hay trigger de `delete` a propósito.
-- -----------------------------------------------------------------------------
create function privado.anotar_gasto_de_analisis() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform privado.sumar_gasto_ia(new.gimnasio_id, new.dia_cadena, new.modelo,
      new.tokens_entrada, new.tokens_salida, new.costo_estimado_usd);
  else
    perform privado.sumar_gasto_ia(new.gimnasio_id, new.dia_cadena, new.modelo,
      new.tokens_entrada - old.tokens_entrada, new.tokens_salida - old.tokens_salida,
      new.costo_estimado_usd - old.costo_estimado_usd);
  end if;
  return null;
end;
$$;
revoke all on function privado.anotar_gasto_de_analisis() from public, anon, authenticated;
create trigger analisis_ia_gasto
  after insert or update of tokens_entrada, tokens_salida, costo_estimado_usd on public.analisis_ia
  for each row execute function privado.anotar_gasto_de_analisis();

-- -----------------------------------------------------------------------------
-- 3. Gasto sin análisis (D4): solo el servidor
-- -----------------------------------------------------------------------------
create function public.anotar_gasto_ia(
  p_gimnasio uuid, p_dia date, p_modelo text, p_tokens_entrada integer, p_tokens_salida integer, p_costo_usd numeric)
returns void
language sql volatile security definer set search_path = '' as $$
  select privado.sumar_gasto_ia(p_gimnasio, p_dia, p_modelo,
    coalesce(p_tokens_entrada, 0), coalesce(p_tokens_salida, 0), coalesce(p_costo_usd, 0));
$$;
revoke all on function public.anotar_gasto_ia(uuid, date, text, integer, integer, numeric)
  from public, anon, authenticated;
grant execute on function public.anotar_gasto_ia(uuid, date, text, integer, integer, numeric) to service_role;

-- -----------------------------------------------------------------------------
-- 4. Carga inicial (D6). Lo de fotos ya borradas no se puede recuperar.
--    El `create trigger` de arriba bloquea las escrituras hasta el commit: no hay doble conteo.
-- -----------------------------------------------------------------------------
insert into privado.gasto_ia (gimnasio_id, dia, modelo, tokens_entrada, tokens_salida, costo_usd)
select a.gimnasio_id, a.dia_cadena, coalesce(a.modelo, ''),
       sum(a.tokens_entrada), sum(a.tokens_salida), sum(a.costo_estimado_usd)
  from public.analisis_ia a
 where a.tokens_entrada > 0 or a.tokens_salida > 0 or a.costo_estimado_usd > 0
 group by 1, 2, 3;
