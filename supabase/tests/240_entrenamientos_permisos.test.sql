-- C-14: spec entrenamientos-y-sincronizacion y biblioteca-de-ejercicios — quién ve los
-- entrenamientos, sus ejercicios, series, récords y comentarios; acceso cruzado entre cadenas
-- y roles, escritura directa, comentarios del entrenador y ejercicio personal compartido (D5).
begin;
\ir _helpers.psql

select plan(39);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set banca    '''f1000000-0000-4000-8000-000000000001'''
\set p_centro '''f1000000-0000-4000-8000-000000000201'''
\set p_otro   '''e1440000-0000-4000-8000-000000000901'''
\set t_vis    '''e1440000-0000-4000-8000-000000000001'''
\set t_novis  '''e1440000-0000-4000-8000-000000000002'''
\set t_borr   '''e1440000-0000-4000-8000-000000000003'''
\set t_sur    '''e1440000-0000-4000-8000-000000000004'''
\set d_vis    '''e1440000-0000-4000-8000-000000000101'''
\set d_novis  '''e1440000-0000-4000-8000-000000000102'''
\set s_vis    '''e1440000-0000-4000-8000-000000000201'''
\set c1       '''e1440000-0000-4000-8000-000000000301'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.sur@ejemplo.test') as socio_sur \gset
select tests.id('entrenador.centro@ejemplo.test') as entrenadora \gset

-- Sin los entrenamientos del seed, para comparar conjuntos exactos.
delete from public.entrenamiento;

-- Datos de prueba (como postgres).
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'centro', :norte, 'compartir_entrenador', 'v-test');
insert into public.ejercicio (id, ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo)
values (:p_otro, 'personal', :norte, :'centro', 'Zeta remo con banda en casa', 'banda_resistencia', 'dorsales', 'peso_reps');
insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, fin, version, visible_entrenador, borrado_en)
values
  (:t_vis,   :'centro',    :norte, 'telefono-1', 'Visible',    now() - interval '3 days', now() - interval '3 days' + interval '1 hour', 1, true,  null),
  (:t_novis, :'centro',    :norte, 'telefono-1', 'No visible', now() - interval '2 days', now() - interval '2 days' + interval '1 hour', 1, false, null),
  (:t_borr,  :'centro',    :norte, 'telefono-1', 'Borrado',    now() - interval '1 day',  now() - interval '1 day' + interval '1 hour',  1, true,  now()),
  (:t_sur,   :'socio_sur', :sur,   'telefono-1', 'Sur',        now() - interval '1 day',  now() - interval '1 day' + interval '1 hour',  1, true,  null);
insert into public.ejercicio_de_entrenamiento (id, entrenamiento_id, ejercicio_id, orden)
values (:d_vis, :t_vis, :p_centro, 1), (:d_novis, :t_novis, :banca, 1);
insert into public.serie_registrada (id, ejercicio_entrenamiento_id, numero, reps, completada, completada_en)
values (:s_vis, :d_vis, 1, 12, true, now() - interval '3 days');
insert into public.record_personal (usuario_id, gimnasio_id, ejercicio_id, tipo_record, valor, serie_id, entrenamiento_id, logrado_en)
values (:'centro', :norte, :p_centro, 'mas_reps', 12, :s_vis, :t_vis, now() - interval '3 days');

-- Requirement: Quién ve los entrenamientos — el socio
select tests.como('socio.centro@ejemplo.test');
select set_eq('select id from public.entrenamiento', format('values (%L::uuid), (%L::uuid)', :t_vis, :t_novis),
  'El socio ve sus entrenamientos no borrados');
select isnt_empty(format('select 1 from public.serie_registrada where id = %L', :s_vis), 'El socio ve sus series');
select isnt_empty(format('select 1 from public.ejercicio_de_entrenamiento where id = %L', :d_novis), 'El socio ve sus ejercicios');
select isnt_empty('select 1 from public.record_personal', 'El socio ve sus récords');
select throws_ok(
  format($$ insert into public.serie_registrada (ejercicio_entrenamiento_id, numero, peso_kg, reps) values (%L, 2, 60, 8) $$, :d_novis),
  '42501', null, 'Escritura directa de una serie: rechazada');
select throws_ok(format($$ update public.entrenamiento set titulo = 'Cambio' where id = %L $$, :t_vis),
  '42501', null, 'Edición directa de un entrenamiento: rechazada');
select throws_ok(format($$ delete from public.entrenamiento where id = %L $$, :t_vis),
  '42501', null, 'Borrado directo de un entrenamiento: rechazado');
select throws_ok(format($$ insert into public.comentario (entrenamiento_id, texto) values (%L, 'Hola') $$, :t_vis),
  '42501', null, 'El socio no comenta como entrenador');

-- La entrenadora (comparten la sede Centro y el socio le comparte sus datos)
select tests.como('entrenador.centro@ejemplo.test');
select set_eq('select id from public.entrenamiento', format('values (%L::uuid)', :t_vis),
  'La entrenadora ve solo el entrenamiento visible y no borrado');
select isnt_empty(format('select 1 from public.serie_registrada where id = %L', :s_vis), 'La entrenadora ve sus series');
select is_empty(format('select 1 from public.ejercicio_de_entrenamiento where id = %L', :d_novis),
  'La entrenadora no ve los ejercicios de un entrenamiento no visible');
select is_empty('select 1 from public.record_personal', 'La entrenadora no lee la tabla de récords');

-- Requirement (biblioteca-de-ejercicios): ejercicio personal en un entrenamiento compartido
select isnt_empty(format('select 1 from public.ejercicio where id = %L', :p_centro),
  'La entrenadora ve el ejercicio personal que aparece en un entrenamiento visible');
select is_empty(format('select 1 from public.ejercicio where id = %L', :p_otro),
  'La entrenadora no ve un ejercicio personal fuera de un entrenamiento compartido');

-- Requirement: Comentarios del entrenador
select lives_ok(
  format($$ insert into public.comentario (id, entrenamiento_id, texto) values (%L, %L, 'Buena técnica en la sentadilla') $$, :c1, :t_vis),
  'La entrenadora comenta un entrenamiento visible');
select is((select autor_id from public.comentario where id = :c1), :'entrenadora'::uuid, 'El comentario queda a su nombre');
select throws_ok(
  format($$ insert into public.comentario (entrenamiento_id, texto) values (%L, 'No debería') $$, :t_novis),
  '42501', null, 'Comentar un entrenamiento no visible: rechazado');
select throws_ok(
  format($$ insert into public.comentario (entrenamiento_id, autor_id, texto) values (%L, %L, 'Suplantación') $$, :t_vis, :'centro'),
  '42501', null, 'No puede comentar a nombre de otro');
update public.comentario set texto = 'Muy buena técnica en la sentadilla' where id = :c1;
select is((select texto from public.comentario where id = :c1), 'Muy buena técnica en la sentadilla', 'Edita su comentario');

select tests.como('socio.centro@ejemplo.test');
select is((select texto from public.comentario where id = :c1), 'Muy buena técnica en la sentadilla', 'El socio ve el comentario');

select tests.como('entrenador.dos@ejemplo.test');
update public.comentario set texto = 'Pisado' where id = :c1;
delete from public.comentario where id = :c1;
reset role;
select is((select texto from public.comentario where id = :c1), 'Muy buena técnica en la sentadilla',
  'Otro entrenador no edita ni borra un comentario ajeno');

-- Cadena suspendida: se lee, pero no se comenta
update public.gimnasio set estado = 'suspendido' where id = :norte;
select tests.como('entrenador.centro@ejemplo.test');
select throws_ok(
  format($$ insert into public.comentario (entrenamiento_id, texto) values (%L, 'Con la cadena suspendida') $$, :t_vis),
  'P0001', 'CADENA_SUSPENDIDA', 'Cadena suspendida: comentar se rechaza');
select tests.como('socio.centro@ejemplo.test');
select isnt_empty('select 1 from public.entrenamiento', 'Cadena suspendida: el socio sigue viendo sus entrenamientos');
reset role;
update public.gimnasio set estado = 'activo' where id = :norte;

select tests.como('entrenador.centro@ejemplo.test');
select lives_ok(format($$ delete from public.comentario where id = %L $$, :c1), 'Borra su comentario');
select is_empty(format('select 1 from public.comentario where id = %L', :c1), 'El comentario borrado ya no está');

-- Otros roles y cadenas
select tests.como('admin.centro1@ejemplo.test');
select is_empty('select 1 from public.entrenamiento', 'Administrador de sede: no ve entrenamientos');
select is_empty('select 1 from public.serie_registrada', 'Administrador de sede: no ve series');
select tests.como('jefe.norte@ejemplo.test');
select is_empty('select 1 from public.entrenamiento', 'Jefe de administradores: no ve entrenamientos');
select is_empty('select 1 from public.record_personal', 'Jefe de administradores: no ve récords');
select tests.como('superadmin@ejemplo.test');
select is_empty('select 1 from public.entrenamiento', 'Superadmin: no ve entrenamientos');
select is_empty('select 1 from public.comentario', 'Superadmin: no ve comentarios');
select tests.como('socio.norte@ejemplo.test');
select is_empty('select 1 from public.entrenamiento', 'Otro socio de la cadena: no ve entrenamientos ajenos');
select tests.como('socio.sur@ejemplo.test');
select set_eq('select id from public.entrenamiento', format('values (%L::uuid)', :t_sur),
  'Socio de otra cadena: solo ve los suyos');
select tests.como('jefe.sur@ejemplo.test');
select is_empty('select 1 from public.entrenamiento', 'Jefe de otra cadena: no ve entrenamientos');

select tests.anonimo();
select throws_ok('select 1 from public.entrenamiento', '42501', null, 'Sin sesión: no lee entrenamientos');

-- Consentimiento retirado
reset role;
update public.consentimiento set retirado_en = now() where usuario_id = :'centro' and tipo = 'compartir_entrenador';
select tests.como('entrenador.centro@ejemplo.test');
select is_empty('select 1 from public.entrenamiento', 'Consentimiento retirado: la entrenadora no ve ninguno');
select is_empty(format('select 1 from public.ejercicio where id = %L', :p_centro),
  'Consentimiento retirado: deja de ver el ejercicio personal');
select throws_ok(
  format($$ insert into public.comentario (entrenamiento_id, texto) values (%L, 'Sin consentimiento') $$, :t_vis),
  '42501', null, 'Consentimiento retirado: no comenta');

-- Un socio dado de baja en la cadena no ve sus entrenamientos de esa cadena
select tests.como('socio.baja@ejemplo.test');
select is_empty('select 1 from public.entrenamiento', 'Socio de baja: no ve entrenamientos');

select * from finish();
rollback;
