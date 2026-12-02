-- C-09: spec biblioteca-de-ejercicios — tres ámbitos, datos válidos, nombres únicos y clave global.
-- Se prueba como `postgres` (sin RLS): acá solo importan las restricciones de la tabla.
begin;
\ir _helpers.psql

select plan(19);

-- Valores permitidos: los mismos ids que packages/shared (RN-EJ-02, RN-EJ-03).
select results_eq(
  $$ select unnest(enum_range(null::public.equipamiento))::text $$,
  $$ values ('ninguno'), ('banda_resistencia'), ('banda_suspension'), ('barra'), ('disco'), ('mancuerna'),
            ('maquina'), ('maquina_smith'), ('polea'), ('pesa_rusa'), ('cardio'), ('otro') $$,
  'Equipamientos de RN-EJ-02 en orden'
);
select is(array_length(enum_range(null::public.musculo), 1), 19, 'Los 19 músculos de RN-EJ-02');
select is(array_length(enum_range(null::public.tipo_ejercicio), 1), 8, 'Los 8 tipos de RN-EJ-03');

select is(privado.normalizar('  Press de BANCA inclinádo '), 'press de banca inclinado',
  'normalizar quita acentos, mayúsculas y espacios de los extremos');

-- Requirement: Tres ámbitos de ejercicio
select throws_ok($$ insert into public.ejercicio (ambito, nombre, equipamiento, musculo_primario, tipo)
                    values ('personal', 'Sin dueño', 'barra', 'pecho', 'peso_reps') $$,
  '23514', null, 'Ejercicio personal sin dueño: rechazado');
select throws_ok($$ insert into public.ejercicio (ambito, gimnasio_id, nombre, equipamiento, musculo_primario, tipo)
                    values ('global', 'b0000000-0000-4000-8000-000000000001', 'Global con cadena', 'barra', 'pecho', 'peso_reps') $$,
  '23514', null, 'Ejercicio global con cadena: rechazado');
select throws_ok($$ insert into public.ejercicio (ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo)
                    values ('gimnasio', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000009',
                            'Del gimnasio con dueño', 'barra', 'pecho', 'peso_reps') $$,
  '23514', null, 'Ejercicio del gimnasio con dueño: rechazado');

-- Requirement: Datos válidos del ejercicio
select throws_ok($$ insert into public.ejercicio (ambito, nombre, equipamiento, musculo_primario, tipo)
                    values ('global', '', 'barra', 'pecho', 'peso_reps') $$, '23514', null, 'Nombre vacío: rechazado');
select throws_ok($$ insert into public.ejercicio (ambito, nombre, equipamiento, musculo_primario, tipo)
                    values ('global', ' Press', 'barra', 'pecho', 'peso_reps') $$, '23514', null,
  'Nombre con espacios en los extremos: rechazado');
select throws_ok($$ insert into public.ejercicio (ambito, nombre, equipamiento, musculo_primario, tipo)
                    values ('global', repeat('a', 81), 'barra', 'pecho', 'peso_reps') $$, '23514', null,
  'Nombre de 81 caracteres: rechazado');
select throws_ok($$ insert into public.ejercicio (ambito, nombre, equipamiento, musculo_primario, musculos_secundarios, tipo)
                    values ('global', 'Press raro', 'barra', 'pecho', '{pecho,triceps}', 'peso_reps') $$,
  '23514', null, 'Secundario igual al primario: rechazado');
select throws_ok($$ insert into public.ejercicio (ambito, nombre, equipamiento, musculo_primario, musculos_secundarios, tipo)
                    values ('global', 'Press doble', 'barra', 'pecho', '{triceps,triceps}', 'peso_reps') $$,
  '23514', null, 'Secundarios repetidos: rechazado');
select throws_ok($$ insert into public.ejercicio (ambito, nombre, equipamiento, musculo_primario, tipo)
                    values ('global', 'Press trucho', 'kettlebell', 'pecho', 'peso_reps') $$,
  '22P02', null, 'Equipamiento inexistente: rechazado');

-- Requirement: Biblioteca global (clave estable)
insert into public.ejercicio (ambito, clave, nombre, equipamiento, musculo_primario, musculos_secundarios, tipo)
values ('global', 'test-press-de-banca', 'Test press de banca', 'barra', 'pecho', '{triceps,hombros}', 'peso_reps');
select throws_ok($$ insert into public.ejercicio (ambito, clave, nombre, equipamiento, musculo_primario, tipo)
                    values ('global', 'test-press-de-banca', 'Otro nombre', 'barra', 'pecho', 'peso_reps') $$,
  '23505', null, 'Clave global repetida: rechazada');
select throws_ok($$ insert into public.ejercicio (ambito, gimnasio_id, clave, nombre, equipamiento, musculo_primario, tipo)
                    values ('gimnasio', 'b0000000-0000-4000-8000-000000000001', 'test-clave', 'Con clave', 'barra', 'pecho', 'peso_reps') $$,
  '23514', null, 'Solo los globales usan clave');

-- Requirement: Nombres únicos por ámbito y dueño
insert into public.ejercicio (ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo)
values ('personal', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000009',
        'Test press de banca inclinado', 'barra', 'pecho', 'peso_reps');
select throws_ok($$ insert into public.ejercicio (ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo)
                    values ('personal', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000009',
                            'test press de BANCA inclinádo', 'barra', 'pecho', 'peso_reps') $$,
  '23505', null, 'Mismo nombre con otros acentos, mismo dueño: rechazado');
select lives_ok($$ insert into public.ejercicio (ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo)
                   values ('personal', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000009',
                           'Test press de banca', 'barra', 'pecho', 'peso_reps') $$,
  'Mismo nombre en otro ámbito: aceptado');
select lives_ok($$ insert into public.ejercicio (ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo)
                   values ('personal', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000010',
                           'Test press de banca inclinado', 'barra', 'pecho', 'peso_reps') $$,
  'Mismo nombre de otro dueño: aceptado');

-- Requirement: Borrado lógico (libera el nombre)
update public.ejercicio set borrado_en = now()
 where usuario_id = 'a0000000-0000-4000-8000-000000000009' and nombre = 'Test press de banca inclinado';
select lives_ok($$ insert into public.ejercicio (ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo)
                   values ('personal', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000009',
                           'Test press de banca inclinado', 'barra', 'pecho', 'peso_reps') $$,
  'Borrado lógico libera el nombre');

select * from finish();
rollback;
