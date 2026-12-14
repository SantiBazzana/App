-- C-27: spec fotos-de-comida-con-ia — estructura de `foto_comida` y `analisis_ia` (design D1).
-- La ruta se deduce de la fila, la persona y la cadena no se cambian, y la foto se vincula a una
-- sola comida del titular, de su cadena y no borrada.
begin;
\ir _helpers.psql

select plan(20);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set f1    '''c2700000-0000-4000-8000-000000000001'''
\set f2    '''c2700000-0000-4000-8000-000000000002'''
\set f3    '''c2700000-0000-4000-8000-000000000003'''
\set f4    '''c2700000-0000-4000-8000-000000000004'''
\set c_mia '''c2700000-0000-4000-8000-000000000101'''
\set c_otra '''c2700000-0000-4000-8000-000000000102'''
\set c_ajena '''c2700000-0000-4000-8000-000000000103'''
\set c_sur '''c2700000-0000-4000-8000-000000000104'''
\set c_borrada '''c2700000-0000-4000-8000-000000000105'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.norte@ejemplo.test') as sabrina \gset
select tests.id('socio.dos.cadenas@ejemplo.test') as dos \gset

-- Datos de prueba (como postgres): IA encendida en Norte, consentimientos y comidas.
update public.gimnasio set ia_habilitada = true where id = :norte;
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'centro', :norte, 'registro_nutricional', 'v-test'), (:'centro', :norte, 'fotos_ia', 'v-test'),
       (:'sabrina', :norte, 'registro_nutricional', 'v-test'), (:'sabrina', :norte, 'fotos_ia', 'v-test')
on conflict do nothing;
insert into public.registro_comida (id, usuario_id, gimnasio_id, fecha_local, momento, borrado_en)
values (:c_mia, :'centro', :norte, current_date, 'almuerzo', null),
       (:c_otra, :'centro', :norte, current_date, 'cena', null),
       (:c_ajena, :'sabrina', :norte, current_date, 'cena', null),
       (:c_borrada, :'centro', :norte, current_date, 'merienda', now());

select has_table('public', 'foto_comida', 'Existe foto_comida');
select has_table('public', 'analisis_ia', 'Existe analisis_ia');
select is((select array_agg(e.enumlabel::text order by e.enumsortorder) from pg_enum e
            join pg_type t on t.oid = e.enumtypid where t.typname = 'estado_analisis_ia'),
  array['pendiente', 'reintentando', 'ok', 'error'], 'Estados del análisis');
select is((select array_agg(relname::text order by relname) from pg_class
            where relname in ('foto_comida', 'analisis_ia') and relrowsecurity and relforcerowsecurity),
  array['analisis_ia', 'foto_comida'], 'Las dos tablas tienen RLS activada y forzada');

-- -----------------------------------------------------------------------------
-- Alta: la ruta sale de la fila
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select lives_ok(format($$ insert into public.foto_comida (id, gimnasio_id) values (%L, %L) $$, :f1, :norte),
  'El titular registra una foto');
select is((select storage_path from public.foto_comida where id = :f1),
  :'centro' || '/' || 'b0000000-0000-4000-8000-000000000001' || '/' || 'c2700000-0000-4000-8000-000000000001' || '.jpg',
  'La ruta es <persona>/<cadena>/<foto>.jpg');
select throws_ok(format($$ insert into public.foto_comida (id, gimnasio_id, storage_path) values (%L, %L, 'x/y/z.jpg') $$, :f2, :norte),
  '42501', null, 'El teléfono no elige la ruta');
select throws_ok(format($$ insert into public.foto_comida (id, gimnasio_id, usuario_id) values (%L, %L, %L) $$, :f2, :norte, :'sabrina'),
  '42501', null, 'No registra una foto a nombre de otra persona');
select throws_ok(format($$ update public.foto_comida set gimnasio_id = %L where id = %L $$, :sur, :f1),
  '42501', null, 'La cadena de la foto no se cambia');
select throws_ok(format($$ update public.foto_comida set storage_path = 'otra/ruta.jpg' where id = %L $$, :f1),
  '42501', null, 'La ruta de la foto no se cambia');

-- -----------------------------------------------------------------------------
-- Vínculo con una comida
-- -----------------------------------------------------------------------------
select lives_ok(format($$ update public.foto_comida set registro_id = %L where id = %L $$, :c_mia, :f1),
  'Vincula la foto a una comida suya');
select lives_ok(format($$ insert into public.foto_comida (id, gimnasio_id) values (%L, %L) $$, :f2, :norte),
  'Registra una segunda foto');
select throws_ok(format($$ update public.foto_comida set registro_id = %L where id = %L $$, :c_mia, :f2),
  '23505', null, 'Una comida no tiene dos fotos');
select throws_ok(format($$ update public.foto_comida set registro_id = %L where id = %L $$, :c_ajena, :f2),
  'P0001', 'COMIDA_INVALIDA', 'No la vincula a la comida de otra persona');
select throws_ok(format($$ update public.foto_comida set registro_id = %L where id = %L $$, :c_borrada, :f2),
  'P0001', 'COMIDA_INVALIDA', 'No la vincula a una comida borrada');

-- Una comida de otra cadena: la persona de dos cadenas.
reset role;
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'dos', :norte, 'registro_nutricional', 'v-test'), (:'dos', :norte, 'fotos_ia', 'v-test'),
       (:'dos', :sur, 'registro_nutricional', 'v-test'), (:'dos', :sur, 'fotos_ia', 'v-test')
on conflict do nothing;
update public.gimnasio set ia_habilitada = true where id = :sur;
insert into public.registro_comida (id, usuario_id, gimnasio_id, fecha_local, momento)
values (:c_sur, :'dos', :sur, current_date, 'cena');
select tests.como('socio.dos.cadenas@ejemplo.test');
select lives_ok(format($$ insert into public.foto_comida (id, gimnasio_id) values (%L, %L) $$, :f3, :norte),
  'La persona de dos cadenas registra una foto en Norte');
select throws_ok(format($$ update public.foto_comida set registro_id = %L where id = %L $$, :c_sur, :f3),
  'P0001', 'COMIDA_INVALIDA', 'No la vincula a una comida de otra cadena');

-- -----------------------------------------------------------------------------
-- Análisis: cascada y restricciones
-- -----------------------------------------------------------------------------
reset role;
insert into public.analisis_ia (foto_id, usuario_id, gimnasio_id, estado, dia_cadena)
values (:f1, :'centro', :norte, 'pendiente', current_date);
select throws_ok(format($$ insert into public.analisis_ia (foto_id, usuario_id, gimnasio_id, estado, dia_cadena, intentos)
  values (%L, %L, %L, 'pendiente', current_date, 4) $$, :f1, :'centro', :norte),
  '23514', null, 'Como máximo 3 intentos');
select throws_ok(format($$ insert into public.analisis_ia (foto_id, usuario_id, gimnasio_id, estado, dia_cadena, costo_estimado_usd)
  values (%L, %L, %L, 'ok', current_date, -1) $$, :f1, :'centro', :norte),
  '23514', null, 'El costo no es negativo');
delete from public.foto_comida where id = :f1;
select is((select count(*)::integer from public.analisis_ia where foto_id = :f1), 0, 'Borrar la foto borra sus análisis');

select * from finish();
rollback;
