-- fix-fotos-comida-borrada: spec fotos-de-comida-con-ia — la foto de una comida borrada la borra la
-- limpieza diaria 24 h después del borrado; las de comidas vigentes no se tocan y ni la cuota ni el
-- gasto de IA bajan.
begin;
\ir _helpers.psql

select plan(9);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set f_vaciada '''c2700000-0000-4000-8000-000000000601'''
\set f_marcada '''c2700000-0000-4000-8000-000000000602'''
\set f_vigente '''c2700000-0000-4000-8000-000000000603'''
\set f_reciente '''c2700000-0000-4000-8000-000000000604'''

select tests.id('socio.centro@ejemplo.test') as centro \gset

update public.gimnasio set ia_habilitada = true where id = :norte;
delete from public.consentimiento where tipo in ('registro_nutricional', 'fotos_ia') and usuario_id = :'centro';
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'centro', :norte, 'registro_nutricional', 'v-test'), (:'centro', :norte, 'fotos_ia', 'v-test');
delete from public.foto_comida where usuario_id = :'centro';
delete from public.registro_comida where usuario_id = :'centro';

-- Cuatro comidas con un ítem cada una, cargadas como las carga la app.
select tests.como('socio.centro@ejemplo.test');
select (public.agregar_a_comida(:norte, current_date, m.momento::public.momento_comida,
          '{"nombre":"Tostado","kcal":300}'::jsonb)).registro_id as id, m.momento
  from unnest(array['desayuno', 'almuerzo', 'merienda', 'cena']) as m(momento)
\g /dev/null
-- La vigente tiene un segundo ítem, que después se borra.
select (public.agregar_a_comida(:norte, current_date, 'merienda', '{"nombre":"Jugo","kcal":90}'::jsonb)).id as i_extra \gset
reset role;
select id as c_vaciada from public.registro_comida where usuario_id = :'centro' and momento = 'desayuno' \gset
select id as c_marcada from public.registro_comida where usuario_id = :'centro' and momento = 'almuerzo' \gset
select id as c_vigente from public.registro_comida where usuario_id = :'centro' and momento = 'merienda' \gset
select id as c_reciente from public.registro_comida where usuario_id = :'centro' and momento = 'cena' \gset

insert into public.foto_comida (id, usuario_id, gimnasio_id, registro_id, creado_en)
values (:f_vaciada, :'centro', :norte, :'c_vaciada', now() - interval '72 hours'),
       (:f_marcada, :'centro', :norte, :'c_marcada', now() - interval '72 hours'),
       (:f_vigente, :'centro', :norte, :'c_vigente', now() - interval '72 hours'),
       (:f_reciente, :'centro', :norte, :'c_reciente', now() - interval '72 hours');
insert into public.analisis_ia (foto_id, usuario_id, gimnasio_id, estado, modelo, tokens_entrada, tokens_salida,
                                costo_estimado_usd, dia_cadena)
select f.id, f.usuario_id, f.gimnasio_id, 'ok', 'modelo-test', 100, 50, 0.001, current_date
  from public.foto_comida f where f.usuario_id = :'centro';

-- El socio borra el único ítem (la comida queda borrada sola) o marca la comida como borrada.
select tests.como('socio.centro@ejemplo.test');
delete from public.item_registro_comida where registro_id in (:'c_vaciada', :'c_reciente');
delete from public.item_registro_comida where id = :'i_extra';
update public.registro_comida set borrado_en = now() where id = :'c_marcada';
reset role;

select is((select count(*) from public.registro_comida
            where id in (:'c_vaciada', :'c_marcada', :'c_reciente') and borrado_en is not null),
  3::bigint, 'Las tres comidas quedaron borradas');

-- Pasan 25 horas desde el borrado, salvo en la última.
update public.registro_comida set borrado_en = now() - interval '25 hours'
 where id in (:'c_vaciada', :'c_marcada');

select ok(exists (select 1 from public.fotos_comida_huerfanas() h where h.id = :f_vaciada),
  'La foto de una comida que quedó sin ítems va a la limpieza');
select ok(exists (select 1 from public.fotos_comida_huerfanas() h where h.id = :f_marcada),
  'La foto de una comida marcada como borrada va a la limpieza');
select ok(not exists (select 1 from public.fotos_comida_huerfanas() h where h.id = :f_vigente),
  'La foto de una comida vigente no se toca');
select is((select borrado_en from public.registro_comida where id = :'c_vigente'), null::timestamptz,
  'Borrar uno de varios ítems deja la comida vigente');
select ok(not exists (select 1 from public.fotos_comida_huerfanas() h where h.id = :f_reciente),
  'Recién borrada la comida, la foto espera 24 horas');

-- La limpieza borra las filas que la función le devuelve.
select count(*) as consumo_antes from privado.consumo_ia where usuario_id = :'centro' \gset
select sum(costo_usd) as gasto_antes from privado.gasto_ia where gimnasio_id = :norte \gset
delete from public.foto_comida where id in (select h.id from public.fotos_comida_huerfanas() h);

select is((select count(*) from public.foto_comida where id in (:f_vaciada, :f_marcada)), 0::bigint,
  'Las filas de las fotos de comidas borradas ya no existen');
select is((select count(*) from privado.consumo_ia where usuario_id = :'centro'), :consumo_antes::bigint,
  'La cuota consumida no cambia');
select is((select sum(costo_usd) from privado.gasto_ia where gimnasio_id = :norte), :gasto_antes::numeric,
  'El gasto de IA no cambia');

select * from finish();
rollback;
