-- C-40: specs seguimiento-del-entrenador, entrenamientos-y-sincronizacion y socios-del-gimnasio.
-- Qué ve el entrenador de un socio que le comparte sus entrenamientos: solo lo terminado, visible y
-- no borrado de una sede en común; cortes inmediatos (RN-CO-03), el entrenador que también es socio,
-- otros roles, y las lecturas del panel (D1, D4).
begin;
\ir _helpers.psql

select plan(50);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set banca    '''f1000000-0000-4000-8000-000000000001'''
\set t_vis    '''e5100000-0000-4000-8000-000000000001'''
\set t_vis2   '''e5100000-0000-4000-8000-000000000002'''
\set t_novis  '''e5100000-0000-4000-8000-000000000003'''
\set t_curso  '''e5100000-0000-4000-8000-000000000004'''
\set t_borr   '''e5100000-0000-4000-8000-000000000005'''
\set t_sabri  '''e5100000-0000-4000-8000-000000000006'''
\set t_dolo   '''e5100000-0000-4000-8000-000000000007'''
\set t_eze    '''e5100000-0000-4000-8000-000000000008'''
\set d_vis    '''e5100000-0000-4000-8000-000000000101'''
\set d_novis  '''e5100000-0000-4000-8000-000000000102'''
\set d_curso  '''e5100000-0000-4000-8000-000000000103'''
\set d_vis2   '''e5100000-0000-4000-8000-000000000104'''
\set s_vis    '''e5100000-0000-4000-8000-000000000201'''
\set s_cal    '''e5100000-0000-4000-8000-000000000202'''
\set s_novis  '''e5100000-0000-4000-8000-000000000203'''
\set s_vis2   '''e5100000-0000-4000-8000-000000000204'''
\set p_curso  '''e5100000-0000-4000-8000-000000000901'''
\set c1       '''e5100000-0000-4000-8000-000000000301'''

select tests.id('socio.centro@ejemplo.test') as santi \gset
select tests.id('socio.norte@ejemplo.test') as sabri \gset
select tests.id('socio.dos.cadenas@ejemplo.test') as dolo \gset
select tests.id('entrenador.dos@ejemplo.test') as eze \gset
select tests.id('entrenador.centro@ejemplo.test') as elena \gset

delete from public.entrenamiento;

-- Santiago (Centro), Sabrina (Norte) y Ezequiel (socio en Norte, entrenador en Centro y Norte)
-- comparten con el entrenador. Dolores (Centro) no.
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'santi', :norte, 'compartir_entrenador', 'v-test'),
       (:'sabri', :norte, 'compartir_entrenador', 'v-test'),
       (:'eze',   :norte, 'compartir_entrenador', 'v-test');
insert into public.ejercicio (id, ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo)
values (:p_curso, 'personal', :norte, :'santi', 'Zeta solo en la sesión en curso', 'banda_resistencia', 'dorsales', 'peso_reps');
insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, fin, version, visible_entrenador, borrado_en, foto_path)
values
  (:t_vis,   :'santi', :norte, 'telefono-1', 'Visible',    now() - interval '3 days',  now() - interval '3 days' + interval '1 hour',  1, true,  null, 'x/y.jpg'),
  (:t_vis2,  :'santi', :norte, 'telefono-1', 'Visible 2',  now() - interval '10 days', now() - interval '10 days' + interval '1 hour', 1, true,  null, null),
  (:t_novis, :'santi', :norte, 'telefono-1', 'No visible', now() - interval '2 days',  now() - interval '2 days' + interval '1 hour',  1, false, null, null),
  (:t_curso, :'santi', :norte, 'telefono-1', 'En curso',   now() - interval '10 minutes', null,                                       1, true,  null, null),
  (:t_borr,  :'santi', :norte, 'telefono-1', 'Borrado',    now() - interval '1 day',   now() - interval '1 day' + interval '1 hour',   1, true,  now(), null),
  (:t_sabri, :'sabri', :norte, 'telefono-1', 'Sabrina',    now() - interval '1 day',   now() - interval '1 day' + interval '1 hour',   1, true,  null, null),
  (:t_dolo,  :'dolo',  :norte, 'telefono-1', 'Dolores',    now() - interval '1 day',   now() - interval '1 day' + interval '1 hour',   1, true,  null, null),
  (:t_eze,   :'eze',   :norte, 'telefono-1', 'Ezequiel',   now() - interval '1 day',   now() - interval '1 day' + interval '1 hour',   1, true,  null, null);
insert into public.ejercicio_de_entrenamiento (id, entrenamiento_id, ejercicio_id, orden)
values (:d_vis, :t_vis, :banca, 1), (:d_vis2, :t_vis2, :banca, 1), (:d_novis, :t_novis, :banca, 1), (:d_curso, :t_curso, :p_curso, 1);
insert into public.serie_registrada (id, ejercicio_entrenamiento_id, numero, tipo_serie, peso_kg, reps, completada, completada_en)
values (:s_cal,   :d_vis,   1, 'calentamiento', 140, 3, true, now() - interval '3 days'),
       (:s_vis,   :d_vis,   2, 'normal',        100, 5, true, now() - interval '3 days'),
       (:s_vis2,  :d_vis2,  1, 'normal',         90, 5, true, now() - interval '10 days'),
       (:s_novis, :d_novis, 1, 'normal',        120, 5, true, now() - interval '2 days');
update public.entrenamiento set volumen_kg = 500 where id = :t_vis;
update public.entrenamiento set volumen_kg = 450 where id = :t_vis2;
insert into public.record_personal (usuario_id, gimnasio_id, ejercicio_id, tipo_record, valor, serie_id, entrenamiento_id, logrado_en)
values (:'santi', :norte, :banca, 'mayor_peso', 120, :s_novis, :t_novis, now() - interval '2 days');
insert into public.comentario (id, entrenamiento_id, autor_id, texto) values (:c1, :t_vis, :'elena', 'Bien');

-- -----------------------------------------------------------------------------
-- Requirement: Quién ve los entrenamientos / Cortes inmediatos — la entrenadora de Centro
-- -----------------------------------------------------------------------------
select tests.como('entrenador.centro@ejemplo.test');
select set_eq('select id from public.entrenamiento', format('values (%L::uuid), (%L::uuid)', :t_vis, :t_vis2),
  'La entrenadora ve solo los entrenamientos terminados, visibles y no borrados de quien le comparte en su sede');
select is_empty(format('select 1 from public.ejercicio_de_entrenamiento where id = %L', :d_curso),
  'No ve los ejercicios de una sesión en curso, aunque esté marcada visible');
select is_empty(format('select 1 from public.ejercicio where id = %L', :p_curso),
  'No ve un ejercicio personal que solo aparece en una sesión en curso');
select is_empty(format('select 1 from public.serie_registrada where id = %L', :s_novis),
  'No ve las series de un entrenamiento no visible');
select is_empty(format('select 1 from public.entrenamiento where id = %L', :t_sabri),
  'No ve a una socia que solo tiene otra sede');
select is_empty(format('select 1 from public.entrenamiento where id = %L', :t_dolo),
  'No ve a una socia de su sede que no le comparte');
select is_empty('select 1 from public.record_personal', 'No lee récords personales de nadie');

-- Requirement: Socios visibles para el entrenador en el panel
select set_eq(format('select usuario_id from public.socios_visibles_entrenador(%L)', :norte),
  format('values (%L::uuid)', :'santi'), 'Socios: solo quien le comparte en su sede');
select is((select ultimo_entrenamiento from public.socios_visibles_entrenador(:norte) where usuario_id = :'santi'),
  (select inicio from public.entrenamiento where id = :t_vis),
  'Socios: el último entrenamiento es el último visible y terminado (no el oculto ni el en curso)');
select is((select entrenamientos_4_semanas from public.socios_visibles_entrenador(:norte) where usuario_id = :'santi'),
  2::bigint, 'Socios: cuenta los entrenamientos visibles de las últimas 4 semanas');

-- Requirement: Entrenamientos visibles en la ficha
select results_eq(
  format('select id from public.entrenamientos_visibles_de_socio(%L, %L)', :norte, :'santi'),
  format('values (%L::uuid), (%L::uuid)', :t_vis, :t_vis2),
  'Ficha: entrenamientos visibles del más nuevo al más viejo');
select results_eq(
  format('select id from public.entrenamientos_visibles_de_socio(%L, %L, p_limite => 1)', :norte, :'santi'),
  format('values (%L::uuid)', :t_vis), 'Ficha: primera página');
select results_eq(
  format('select id from public.entrenamientos_visibles_de_socio(%L, %L, %L, %L, 1)', :norte, :'santi',
         (select inicio from public.entrenamiento where id = :t_vis), :t_vis),
  format('values (%L::uuid)', :t_vis2), 'Ficha: la página siguiente sigue desde el último mostrado');
select is((select comentarios from public.entrenamientos_visibles_de_socio(:norte, :'santi') where id = :t_vis),
  1::bigint, 'Ficha: cada entrenamiento trae su cantidad de comentarios');
select is((select volumen_kg from public.entrenamientos_visibles_de_socio(:norte, :'santi') where id = :t_vis),
  500::numeric, 'Ficha: cada entrenamiento trae su volumen');
select ok(not exists (select 1 from pg_proc p cross join unnest(p.proargnames) a
                       where p.proname = 'entrenamientos_visibles_de_socio' and a = 'foto_path'),
  'Ficha: la lista no devuelve la foto del entrenamiento');

select is((select total_visibles from public.resumen_socio_entrenador(:norte, :'santi', now() - interval '12 weeks')),
  2::bigint, 'Resumen: total de entrenamientos visibles');
select is((select jsonb_array_length(recientes) from public.resumen_socio_entrenador(:norte, :'santi', now() - interval '5 days')),
  1, 'Resumen: los recientes son los visibles desde la fecha pedida');
select is((select (recientes -> 0 ->> 'volumenKg')::numeric from public.resumen_socio_entrenador(:norte, :'santi', now() - interval '5 days')),
  500::numeric, 'Resumen: cada reciente trae su volumen');

-- Requirement: Progreso por ejercicio para el entrenador
select set_eq(format('select ejercicio_id from public.ejercicios_visibles_de_socio(%L, %L)', :norte, :'santi'),
  format('values (%L::uuid)', :banca), 'Progreso: ejercicios de los entrenamientos visibles');
select is((select sesiones from public.ejercicios_visibles_de_socio(:norte, :'santi') where ejercicio_id = :banca),
  2::bigint, 'Progreso: cuenta las sesiones visibles del ejercicio');
select set_eq(format('select entrenamiento_id from public.series_visibles_de_ejercicio(%L, %L, %L)', :norte, :'santi', :banca),
  format('values (%L::uuid), (%L::uuid)', :t_vis, :t_vis2), 'Progreso: solo sesiones visibles (sin el récord del entrenamiento oculto)');
select is(
  (select max((s ->> 'pesoKg')::numeric) from public.series_visibles_de_ejercicio(:norte, :'santi', :banca) x
     cross join lateral jsonb_array_elements(x.series) s),
  100::numeric, 'Progreso: el calentamiento no cuenta para el mejor peso');

select is_empty(format('select 1 from public.entrenamientos_visibles_de_socio(%L, %L)', :norte, :'sabri'),
  'Ficha de una socia de otra sede: vacía');
select is_empty(format('select 1 from public.series_visibles_de_ejercicio(%L, %L, %L)', :norte, :'dolo', :banca),
  'Progreso de una socia que no comparte: vacío');

-- -----------------------------------------------------------------------------
-- Cortes inmediatos (RN-CO-03)
-- -----------------------------------------------------------------------------
reset role;
update public.entrenamiento set visible_entrenador = false where id = :t_vis;
select tests.como('entrenador.centro@ejemplo.test');
select is_empty(format('select 1 from public.entrenamiento where id = %L', :t_vis), 'Ocultado: ya no ve el entrenamiento');
select is_empty(format('select 1 from public.serie_registrada where id = %L', :s_vis), 'Ocultado: ni sus series');
select is_empty(format('select 1 from public.comentario where id = %L', :c1), 'Ocultado: ni sus comentarios');
reset role;
update public.entrenamiento set visible_entrenador = true where id = :t_vis;

update public.consentimiento set retirado_en = now()
 where usuario_id = :'santi' and gimnasio_id = :norte and tipo = 'compartir_entrenador' and retirado_en is null;
select tests.como('entrenador.centro@ejemplo.test');
select is_empty('select 1 from public.entrenamiento', 'Consentimiento retirado: no ve ningún entrenamiento');
select is_empty(format('select 1 from public.socios_visibles_entrenador(%L)', :norte), 'Consentimiento retirado: el socio sale de la lista');
select is_empty(format('select 1 from public.entrenamientos_visibles_de_socio(%L, %L)', :norte, :'santi'),
  'Consentimiento retirado: la ficha queda vacía');
select is((select total_visibles from public.resumen_socio_entrenador(:norte, :'santi', now() - interval '12 weeks')),
  0::bigint, 'Consentimiento retirado: el resumen no cuenta nada');
reset role;
insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
values (:'santi', :norte, 'compartir_entrenador', 'v-test');
select tests.como('entrenador.centro@ejemplo.test');
select set_eq('select id from public.entrenamiento', format('values (%L::uuid), (%L::uuid)', :t_vis, :t_vis2),
  'Consentimiento otorgado de nuevo: vuelve a ver los que siguen visibles');

reset role;
update public.membresia_sede set baja_en = now()
 where membresia_id = (select id from public.membresia where usuario_id = :'santi' and gimnasio_id = :norte and rol = 'socio');
select tests.como('entrenador.centro@ejemplo.test');
select is_empty('select 1 from public.entrenamiento', 'El socio deja la sede: deja de verlo');
reset role;
update public.membresia_sede set baja_en = null
 where membresia_id = (select id from public.membresia where usuario_id = :'santi' and gimnasio_id = :norte and rol = 'socio');

update public.membresia set estado = 'baja', baja_en = now()
 where usuario_id = :'elena' and gimnasio_id = :norte and rol = 'entrenador';
select tests.como('entrenador.centro@ejemplo.test');
select is_empty('select 1 from public.entrenamiento', 'Entrenadora dada de baja: no ve ninguno');
select is_empty(format('select 1 from public.entrenamientos_visibles_de_socio(%L, %L)', :norte, :'santi'),
  'Entrenadora dada de baja: la ficha queda vacía');
reset role;
update public.membresia set estado = 'activa', baja_en = null
 where usuario_id = :'elena' and gimnasio_id = :norte and rol = 'entrenador';

update public.membresia set estado = 'baja', baja_en = now()
 where usuario_id = :'santi' and gimnasio_id = :norte and rol = 'socio';
select tests.como('entrenador.centro@ejemplo.test');
select is_empty('select 1 from public.entrenamiento', 'Socio dado de baja: no ve ninguno');
reset role;
update public.membresia set estado = 'activa', baja_en = null
 where usuario_id = :'santi' and gimnasio_id = :norte and rol = 'socio';

-- -----------------------------------------------------------------------------
-- Requirement: El entrenador que también es socio — Ezequiel (Centro y Norte)
-- -----------------------------------------------------------------------------
select tests.como('entrenador.dos@ejemplo.test');
select set_eq(format('select id from public.entrenamiento where usuario_id <> %L', :'eze'),
  format('values (%L::uuid), (%L::uuid), (%L::uuid)', :t_vis, :t_vis2, :t_sabri),
  'Entrenador de dos sedes: ve a quienes le comparten en cualquiera de ellas');
select isnt_empty(format('select 1 from public.entrenamiento where id = %L', :t_eze), 'Ve sus propios entrenamientos como socio');
select is_empty(format('select 1 from public.entrenamientos_visibles_de_socio(%L, %L)', :norte, :'eze'),
  'No se ve a sí mismo como socio en la ficha del entrenador');
select is_empty(format('select 1 from public.resumen_socio_entrenador(%L, %L, %L) where total_visibles > 0', :norte, :'eze', now() - interval '1 year'),
  'Su propio resumen como entrenador queda vacío');
select is_empty(format('select 1 from public.socios_visibles_entrenador(%L) where usuario_id = %L', :norte, :'eze'),
  'No aparece en su propia lista de socios');

-- -----------------------------------------------------------------------------
-- Requirement: Solo el entrenador ve la ficha — otros roles
-- -----------------------------------------------------------------------------
select tests.como('admin.centro1@ejemplo.test');
select is_empty('select 1 from public.entrenamiento', 'Admin de sede sin rol de entrenador: no ve entrenamientos');
select is_empty(format('select 1 from public.entrenamientos_visibles_de_socio(%L, %L)', :norte, :'santi'),
  'Admin de sede: la ficha queda vacía');
select is_empty(format('select 1 from public.socios_visibles_entrenador(%L)', :norte), 'Admin de sede: lista del entrenador vacía');
select tests.como('jefe.norte@ejemplo.test');
select is_empty(format('select 1 from public.series_visibles_de_ejercicio(%L, %L, %L)', :norte, :'santi', :banca),
  'Jefe: el progreso queda vacío');
select tests.como('socio.norte@ejemplo.test');
select is_empty(format('select 1 from public.entrenamientos_visibles_de_socio(%L, %L)', :norte, :'santi'),
  'Otro socio: la ficha queda vacía');
select tests.como('socio.sur@ejemplo.test');
select is_empty(format('select 1 from public.ejercicios_visibles_de_socio(%L, %L)', :norte, :'santi'),
  'Socio de otra cadena: nada');

select tests.anonimo();
select throws_ok(format('select * from public.entrenamientos_visibles_de_socio(%L, %L)', :norte, :'santi'),
  '42501', null, 'Sin sesión: no puede pedir la ficha');
select throws_ok(format('select * from public.socios_visibles_entrenador(%L)', :norte),
  '42501', null, 'Sin sesión: no puede pedir la lista');

select * from finish();
rollback;
