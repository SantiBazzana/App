-- C-14: spec entrenamientos-y-sincronizacion — ejercicios recientes del socio (D11).
begin;
\ir _helpers.psql

select plan(7);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set banca      '''f1000000-0000-4000-8000-000000000001'''
\set sentadilla '''f1000000-0000-4000-8000-000000000002'''
\set curl       '''f1000000-0000-4000-8000-000000000008'''
\set g_norte    '''f1000000-0000-4000-8000-000000000101'''
\set p_dos_sur  '''f1000000-0000-4000-8000-000000000203'''

select tests.id('socio.centro@ejemplo.test') as centro \gset
select tests.id('socio.dos.cadenas@ejemplo.test') as dolores \gset

-- Sin los entrenamientos del seed, para comparar conjuntos exactos.
delete from public.entrenamiento;

-- Datos de prueba (como postgres): lunes sentadilla, miércoles press de banca y sentadilla otra vez
-- el martes, un entrenamiento borrado con curl y un ejercicio del gimnasio que después se borra.
insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, fin, version, borrado_en)
values
  ('e1470000-0000-4000-8000-000000000001', :'centro', :norte, 't', 'Lunes',     now() - interval '5 days', now() - interval '5 days', 1, null),
  ('e1470000-0000-4000-8000-000000000002', :'centro', :norte, 't', 'Martes',    now() - interval '4 days', now() - interval '4 days', 1, null),
  ('e1470000-0000-4000-8000-000000000003', :'centro', :norte, 't', 'Miércoles', now() - interval '3 days', now() - interval '3 days', 1, null),
  ('e1470000-0000-4000-8000-000000000004', :'centro', :norte, 't', 'Borrado',   now() - interval '1 day',  now() - interval '1 day',  1, now()),
  ('e1470000-0000-4000-8000-000000000005', :'dolores', :sur,  't', 'Sur',       now() - interval '1 day',  now() - interval '1 day',  1, null);
insert into public.ejercicio_de_entrenamiento (entrenamiento_id, ejercicio_id, orden)
values
  ('e1470000-0000-4000-8000-000000000001', :sentadilla, 1),
  ('e1470000-0000-4000-8000-000000000002', :sentadilla, 1),
  ('e1470000-0000-4000-8000-000000000002', :g_norte, 2),
  ('e1470000-0000-4000-8000-000000000003', :banca, 1),
  ('e1470000-0000-4000-8000-000000000004', :curl, 1),
  ('e1470000-0000-4000-8000-000000000005', :p_dos_sur, 1);
update public.ejercicio set borrado_en = now() where id = :g_norte;

-- Requirement: Ejercicios recientes
select tests.como('socio.centro@ejemplo.test');
select results_eq(
  format('select ejercicio_id from public.ejercicios_recientes(%L)', :norte),
  format('values (%L::uuid), (%L::uuid)', :banca, :sentadilla),
  'Del más reciente al más viejo, sin repetir, sin borrados ni ejercicios que ya no ve');
select results_eq(
  format('select ejercicio_id from public.ejercicios_recientes(%L, 1)', :norte),
  format('values (%L::uuid)', :banca),
  'Respeta el límite pedido');
select ok(
  (select ultimo_uso from public.ejercicios_recientes(:norte) where ejercicio_id = :sentadilla) > now() - interval '4 days 1 minute',
  'Informa el último uso de cada ejercicio');
select is_empty(format('select 1 from public.ejercicios_recientes(%L)', :sur), 'En otra cadena no tiene recientes');

select tests.como('socio.dos.cadenas@ejemplo.test');
select results_eq(
  format('select ejercicio_id from public.ejercicios_recientes(%L)', :sur),
  format('values (%L::uuid)', :p_dos_sur),
  'Cada socio ve los suyos en su cadena');
select is_empty(format('select 1 from public.ejercicios_recientes(%L)', :norte), 'No ve los recientes de otro socio');

select tests.anonimo();
select throws_ok(format('select public.ejercicios_recientes(%L)', :norte), '42501', null, 'Sin sesión: no puede pedirlos');

select * from finish();
rollback;
