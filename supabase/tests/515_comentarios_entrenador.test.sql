-- C-40: specs entrenamientos-y-sincronizacion, seguimiento-del-entrenador y comentarios-en-la-app.
-- Comentar (no lo propio, no en curso), comentarios con nombre del autor, estado de lectura del
-- socio (D5, D6) y comentarios después del corte.
begin;
\ir _helpers.psql

select plan(36);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set banca  '''f1000000-0000-4000-8000-000000000001'''
\set t_vis  '''e5150000-0000-4000-8000-000000000001'''
\set t_vis2 '''e5150000-0000-4000-8000-000000000002'''
\set t_curso '''e5150000-0000-4000-8000-000000000003'''
\set t_eze  '''e5150000-0000-4000-8000-000000000004'''
\set c_elena '''e5150000-0000-4000-8000-000000000301'''
\set c_eze   '''e5150000-0000-4000-8000-000000000302'''
\set c_otro  '''e5150000-0000-4000-8000-000000000303'''

select tests.id('socio.centro@ejemplo.test') as santi \gset
select tests.id('entrenador.dos@ejemplo.test') as eze \gset
select tests.id('entrenador.centro@ejemplo.test') as elena \gset

delete from public.entrenamiento;

insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'santi', :norte, 'compartir_entrenador', 'v-test'), (:'eze', :norte, 'compartir_entrenador', 'v-test');
insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, fin, version, visible_entrenador)
values
  (:t_vis,   :'santi', :norte, 'telefono-1', 'Piernas pesado', now() - interval '3 days', now() - interval '3 days' + interval '1 hour', 1, true),
  (:t_vis2,  :'santi', :norte, 'telefono-1', 'Empuje',         now() - interval '5 days', now() - interval '5 days' + interval '1 hour', 1, true),
  (:t_curso, :'santi', :norte, 'telefono-1', 'En curso',       now() - interval '5 minutes', null,                                   1, true),
  (:t_eze,   :'eze',   :norte, 'telefono-1', 'Ezequiel',       now() - interval '1 day',  now() - interval '1 day' + interval '1 hour',  1, true);

-- -----------------------------------------------------------------------------
-- Requirement: Comentarios del entrenador / El entrenador que también es socio
-- -----------------------------------------------------------------------------
select tests.como('entrenador.centro@ejemplo.test');
select lives_ok(format($$ insert into public.comentario (id, entrenamiento_id, texto) values (%L, %L, 'Bajá el peso y cuidá la espalda') $$, :c_elena, :t_vis),
  'La entrenadora comenta un entrenamiento visible y terminado');
select throws_ok(format($$ insert into public.comentario (entrenamiento_id, texto) values (%L, 'Todavía no') $$, :t_curso),
  '42501', null, 'No comenta una sesión en curso');

select tests.como('entrenador.dos@ejemplo.test');
select lives_ok(format($$ insert into public.comentario (id, entrenamiento_id, texto) values (%L, %L, 'Buen trabajo hoy') $$, :c_eze, :t_vis),
  'Otro entrenador de la sede también comenta');
select throws_ok(format($$ insert into public.comentario (entrenamiento_id, texto) values (%L, 'A mí mismo') $$, :t_eze),
  '42501', null, 'El entrenador que es socio no comenta sus propios entrenamientos');

select tests.como('entrenador.centro@ejemplo.test');
update public.comentario set texto = 'Pisado' where id = :c_eze;
delete from public.comentario where id = :c_eze;
reset role;
select is((select texto from public.comentario where id = :c_eze), 'Buen trabajo hoy',
  'No edita ni borra el comentario de otro entrenador');
-- Dentro de la transacción now() no avanza: fechas explícitas para el orden y para "editado".
alter table public.comentario disable trigger comentario_actualizado_en;
update public.comentario set creado_en = now() - interval '2 hours', actualizado_en = now() - interval '2 hours' where id = :c_elena;
update public.comentario set creado_en = now() - interval '1 hour',  actualizado_en = now() - interval '1 hour'  where id = :c_eze;
alter table public.comentario enable trigger comentario_actualizado_en;

-- Requirement: Comentar desde el panel — lista con autor y "propio"
select tests.como('entrenador.centro@ejemplo.test');
select results_eq(
  format('select id, autor_nombre, es_propio from public.comentarios_de_entrenamiento(%L)', :t_vis),
  format($$ values (%L::uuid, 'Elena'::text, true), (%L::uuid, 'Ezequiel'::text, false) $$, :c_elena, :c_eze),
  'Comentarios del detalle: del más viejo al más nuevo, con nombre del autor y si es propio');
select is_empty(format('select 1 from public.comentarios_de_entrenamiento(%L)', :t_curso),
  'Comentarios de un entrenamiento que no puede ver: vacío');
select ok(not exists (select 1 from pg_proc p cross join unnest(p.proargnames) a
                       where p.proname in ('comentarios_de_entrenamiento', 'mis_comentarios', 'comentarios_no_leidos')
                         and a ilike '%email%'),
  'Ninguna lectura de comentarios devuelve emails');

-- -----------------------------------------------------------------------------
-- Requirement: Estado de lectura de los comentarios (D5, D6)
-- -----------------------------------------------------------------------------
select tests.como('socio.centro@ejemplo.test');
select results_eq(
  format('select id, autor_nombre, leido, editado, entrenamiento_titulo from public.mis_comentarios(%L)', :norte),
  format($$ values (%L::uuid, 'Ezequiel'::text, false, false, 'Piernas pesado'::text), (%L::uuid, 'Elena'::text, false, false, 'Piernas pesado'::text) $$, :c_eze, :c_elena),
  'Mis comentarios: del más nuevo al más viejo, no leídos, con autor y entrenamiento');
select is((select cantidad from public.comentarios_no_leidos(:norte)), 2::bigint, 'Dos comentarios no leídos');
select is((select ultimo_autor_nombre from public.comentarios_no_leidos(:norte)), 'Ezequiel', 'El aviso muestra el autor del último');
select is(public.marcar_comentarios_leidos(array[:c_elena]::uuid[]), 1, 'Marca leído un comentario propio');
select is((select cantidad from public.comentarios_no_leidos(:norte)), 1::bigint, 'Queda uno no leído');
select is(public.marcar_comentarios_leidos(array[:c_elena]::uuid[]), 0, 'Marcarlo de nuevo no hace nada');
select is((select leido from public.mis_comentarios(:norte) where id = :c_elena), true, 'La lista lo muestra leído');
select results_eq(
  format('select id from public.mis_comentarios(%L, p_limite => 1)', :norte), format('values (%L::uuid)', :c_eze),
  'Mis comentarios: primera página');
select results_eq(
  format('select id from public.mis_comentarios(%L, %L, %L, 1)', :norte,
         (select creado_en from public.mis_comentarios(:norte) where id = :c_eze), :c_eze),
  format('values (%L::uuid)', :c_elena), 'Mis comentarios: la página siguiente sigue desde el último mostrado');
select isnt_empty('select 1 from public.comentario_lectura', 'El socio ve su propio estado de lectura');
select throws_ok('insert into public.comentario_lectura (comentario_id) values (gen_random_uuid())',
  '42501', null, 'Nadie escribe directo el estado de lectura');

select tests.como('entrenador.centro@ejemplo.test');
select is_empty('select 1 from public.comentario_lectura', 'La entrenadora no ve si el socio leyó');
select throws_ok(format('select public.marcar_comentarios_leidos(array[%L]::uuid[])', :c_eze),
  'P0001', 'SIN_PERMISO', 'La entrenadora no marca leído un comentario de un entrenamiento ajeno');
select is_empty(format('select 1 from public.mis_comentarios(%L)', :norte), 'La entrenadora no tiene comentarios como socia');
select is((select cantidad from public.comentarios_no_leidos(:norte)), 0::bigint, 'Ni no leídos');

select tests.como('socio.dos.cadenas@ejemplo.test');
select throws_ok(format('select public.marcar_comentarios_leidos(array[%L]::uuid[])', :c_eze),
  'P0001', 'SIN_PERMISO', 'Otro socio no marca leído un comentario ajeno');
select is_empty('select 1 from public.comentario_lectura', 'Otro socio no ve el estado de lectura ajeno');

-- Editar vuelve a no leído
select tests.como('entrenador.centro@ejemplo.test');
update public.comentario set texto = 'Bajá el peso, cuidá la espalda y contame' where id = :c_elena;
select tests.como('socio.centro@ejemplo.test');
select is((select cantidad from public.comentarios_no_leidos(:norte)), 2::bigint, 'Un comentario editado vuelve a no leído');
select is((select editado from public.mis_comentarios(:norte) where id = :c_elena), true, 'Y se marca como editado');

-- -----------------------------------------------------------------------------
-- Requirement: Comentarios después del corte
-- -----------------------------------------------------------------------------
reset role;
update public.membresia set estado = 'baja', baja_en = now()
 where usuario_id = :'elena' and gimnasio_id = :norte and rol = 'entrenador';
update public.consentimiento set retirado_en = now()
 where usuario_id = :'santi' and gimnasio_id = :norte and tipo = 'compartir_entrenador' and retirado_en is null;
select tests.como('socio.centro@ejemplo.test');
select is((select autor_nombre from public.mis_comentarios(:norte) where id = :c_elena), 'Elena',
  'El socio sigue viendo el comentario de una entrenadora de baja, con su nombre');
select is((select count(*) from public.comentarios_de_entrenamiento(:t_vis)), 2::bigint,
  'El socio ve los comentarios de su entrenamiento aunque retiró el consentimiento');
select tests.como('entrenador.centro@ejemplo.test');
update public.comentario set texto = 'Ya no' where id = :c_elena;
reset role;
select is((select texto from public.comentario where id = :c_elena), 'Bajá el peso, cuidá la espalda y contame',
  'La entrenadora de baja ya no edita su comentario');
update public.membresia set estado = 'activa', baja_en = null
 where usuario_id = :'elena' and gimnasio_id = :norte and rol = 'entrenador';
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'santi', :norte, 'compartir_entrenador', 'v-test');

-- Borrar el entrenamiento oculta sus comentarios también al socio
insert into public.comentario (id, entrenamiento_id, autor_id, texto) values (:c_otro, :t_vis2, :'elena', 'En el otro');
update public.entrenamiento set borrado_en = now() where id = :t_vis;
select tests.como('socio.centro@ejemplo.test');
select set_eq(format('select id from public.mis_comentarios(%L)', :norte), format('values (%L::uuid)', :c_otro),
  'Borrado el entrenamiento, sus comentarios no aparecen');
select is((select cantidad from public.comentarios_no_leidos(:norte)), 1::bigint, 'Ni cuentan como no leídos');
select throws_ok(format('select public.marcar_comentarios_leidos(array[%L]::uuid[])', :c_elena),
  'P0001', 'SIN_PERMISO', 'No se marca leído un comentario de un entrenamiento borrado');

-- Cadena suspendida: no se comenta (la lectura del socio sigue)
reset role;
update public.gimnasio set estado = 'suspendido' where id = :norte;
select tests.como('entrenador.centro@ejemplo.test');
select throws_ok(format($$ insert into public.comentario (entrenamiento_id, texto) values (%L, 'Suspendida') $$, :t_vis2),
  'P0001', 'CADENA_SUSPENDIDA', 'Cadena suspendida: comentar se rechaza');
select tests.como('socio.centro@ejemplo.test');
select isnt_empty(format('select 1 from public.mis_comentarios(%L)', :norte), 'Cadena suspendida: el socio sigue leyendo sus comentarios');
reset role;
update public.gimnasio set estado = 'activo' where id = :norte;

select tests.anonimo();
select throws_ok(format('select * from public.mis_comentarios(%L)', :norte), '42501', null, 'Sin sesión: no lee comentarios');

select * from finish();
rollback;
