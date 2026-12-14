-- C-28: spec analisis-de-comida-con-ia — valores de la base propia (design D4, RN-IA-04).
-- Cada nombre detectado se busca entre los alimentos globales y los personales del socio en esa
-- cadena; nunca en los personales de otro ni en los borrados. Solo el servidor lo ejecuta.
begin;
\ir _helpers.psql

select plan(12);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set mila  '''c2800000-0000-4000-8000-000000000001'''
\set pure  '''c2800000-0000-4000-8000-000000000002'''
\set mila_v '''c2800000-0000-4000-8000-000000000003'''
\set tarta '''c2800000-0000-4000-8000-000000000004'''
\set ajeno '''c2800000-0000-4000-8000-000000000005'''
\set borr  '''c2800000-0000-4000-8000-000000000006'''
\set otra_cadena '''c2800000-0000-4000-8000-000000000007'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.norte@ejemplo.test') as sabrina \gset
select tests.id('socio.dos.cadenas@ejemplo.test') as dos \gset

insert into public.alimento (id, ambito, nombre, sinonimos, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente, verificado)
values (:mila, 'global', 'Milanesa de carne', '{"milanesa vacuna"}', 230, 17.3, 10, 12.85, 'plataforma', false),
       (:mila_v, 'global', 'Milanesa de carne al horno', '{}', 215, 18, 9, 11, 'plataforma', true),
       (:pure, 'global', 'Puré de papas', '{}', 85, 2, 15, 2, 'plataforma', true),
       (:borr, 'global', 'Guiso de lentejas', '{}', 120, 7, 16, 3, 'plataforma', true);
update public.alimento set borrado_en = now() where id = :borr;
insert into public.alimento (id, ambito, usuario_id, gimnasio_id, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente)
values (:tarta, 'personal', :'centro', :norte, 'Tarta de acelga de mi vieja', 210, 7, 20, 11, 'usuario'),
       (:ajeno, 'personal', :'sabrina', :norte, 'Empanada de humita casera', 250, 6, 30, 12, 'usuario'),
       (:otra_cadena, 'personal', :'dos', :sur, 'Choclo a la parrilla', 96, 3.4, 21, 1.5, 'usuario');

select ok(has_function_privilege('service_role', 'public.cruzar_alimentos_ia(uuid, uuid, text[])', 'execute'),
  'el servidor puede cruzar');
select ok(not has_function_privilege('authenticated', 'public.cruzar_alimentos_ia(uuid, uuid, text[])', 'execute')
      and not has_function_privilege('anon', 'public.cruzar_alimentos_ia(uuid, uuid, text[])', 'execute'),
  'el teléfono no puede cruzar');

set local role service_role;

select results_eq(
  format($$ select orden, alimento_id, kcal_100g from public.cruzar_alimentos_ia(%L, %L, array['milanesa de carne']) $$, :'centro', :norte),
  format($$ values (1, %L::uuid, 230.0::numeric) $$, :mila),
  'el nombre exacto (sin acentos ni mayúsculas) gana sobre uno parecido verificado'
);
select is(
  (select alimento_id from public.cruzar_alimentos_ia(:'centro', :norte, array['milanesa vacuna'])),
  :mila::uuid, 'también busca por sinónimos');
select is(
  (select alimento_id from public.cruzar_alimentos_ia(:'centro', :norte, array['pure de papas'])),
  :pure::uuid, 'ignora acentos');
select is_empty(
  format($$ select 1 from public.cruzar_alimentos_ia(%L, %L, array['puré de calabaza']) $$, :'centro', :norte),
  'un alimento distinto con nombre parecido no coincide (umbral conservador)');
select is(
  (select alimento_id from public.cruzar_alimentos_ia(:'centro', :norte, array['tarta de acelga de mi vieja'])),
  :tarta::uuid, 'usa los alimentos personales del socio en esa cadena');
select is_empty(
  format($$ select 1 from public.cruzar_alimentos_ia(%L, %L, array['empanada de humita casera']) $$, :'centro', :norte),
  'no usa los alimentos personales de otro socio');
select is_empty(
  format($$ select 1 from public.cruzar_alimentos_ia(%L, %L, array['choclo a la parrilla']) $$, :'dos', :norte),
  'no usa los alimentos personales del mismo socio en otra cadena');
select is_empty(
  format($$ select 1 from public.cruzar_alimentos_ia(%L, %L, array['guiso de lentejas']) $$, :'centro', :norte),
  'no usa alimentos borrados');
select results_eq(
  format($$ select orden, alimento_id from public.cruzar_alimentos_ia(%L, %L,
            array['pure de papas', 'algo que no existe', 'milanesa de carne']) order by orden $$, :'centro', :norte),
  format($$ values (1, %L::uuid), (3, %L::uuid) $$, :pure, :mila),
  'devuelve solo las coincidencias, con la posición del nombre buscado'
);
select throws_ok(
  format($$ select * from public.cruzar_alimentos_ia(%L, %L, array_fill('x'::text, array[21])) $$, :'centro', :norte),
  'P0001', 'DATOS_INVALIDOS', 'no acepta más de 20 nombres');

select * from finish();
rollback;
