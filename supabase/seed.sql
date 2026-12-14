-- Seed de desarrollo. Se carga en cada `pnpm db:reset`, después de las migraciones.
--
-- Regla dura 11: SOLO datos ficticios. Emails @ejemplo.test (dominio reservado, no existe).
-- Contraseña de desarrollo de TODOS los usuarios: Desarrollo123!  (solo base local; no es real).
-- Los UUID son fijos para que los tests pgTAP puedan referenciarlos.

-- ---------------------------------------------------------------------------
-- Usuarios (auth.users + auth.identities). El trigger de C-02 crea su perfil.
-- ---------------------------------------------------------------------------
with usuarios(id, email, nombre, apellido) as (
  values
    ('a0000000-0000-4000-8000-000000000001'::uuid, 'superadmin@ejemplo.test',         'Sofía',    'Plataforma'),
    ('a0000000-0000-4000-8000-000000000002'::uuid, 'jefe.norte@ejemplo.test',         'Julián',   'Jefe Norte'),
    ('a0000000-0000-4000-8000-000000000003'::uuid, 'jefe.sur@ejemplo.test',           'Jimena',   'Jefa Sur'),
    ('a0000000-0000-4000-8000-000000000004'::uuid, 'admin.centro1@ejemplo.test',      'Ana',      'Admin Centro'),
    ('a0000000-0000-4000-8000-000000000005'::uuid, 'admin.centro2@ejemplo.test',      'Andrés',   'Admin Centro'),
    ('a0000000-0000-4000-8000-000000000006'::uuid, 'admin.norte@ejemplo.test',        'Alicia',   'Admin Norte'),
    ('a0000000-0000-4000-8000-000000000007'::uuid, 'entrenador.dos@ejemplo.test',     'Ezequiel', 'Entrenador Dos Sedes'),
    ('a0000000-0000-4000-8000-000000000008'::uuid, 'entrenador.centro@ejemplo.test',  'Elena',    'Entrenadora Centro'),
    ('a0000000-0000-4000-8000-000000000009'::uuid, 'socio.centro@ejemplo.test',       'Santiago', 'Socio Centro'),
    ('a0000000-0000-4000-8000-000000000010'::uuid, 'socio.norte@ejemplo.test',        'Sabrina',  'Socia Norte'),
    ('a0000000-0000-4000-8000-000000000011'::uuid, 'socio.menor@ejemplo.test',        'Mateo',    'Socio Menor'),
    ('a0000000-0000-4000-8000-000000000012'::uuid, 'socio.dos.cadenas@ejemplo.test',  'Dolores',  'Socia Dos Cadenas'),
    ('a0000000-0000-4000-8000-000000000013'::uuid, 'socio.sur@ejemplo.test',          'Simón',    'Socio Sur'),
    ('a0000000-0000-4000-8000-000000000014'::uuid, 'profesional@ejemplo.test',        'Paula',    'Nutricionista'),
    ('a0000000-0000-4000-8000-000000000015'::uuid, 'socio.baja@ejemplo.test',         'Bruno',    'Socio De Baja'),
    ('a0000000-0000-4000-8000-000000000016'::uuid, 'sin.gimnasio@ejemplo.test',       'Nadia',    'Sin Gimnasio')
)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email,
  extensions.crypt('Desarrollo123!', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('nombre', nombre, 'apellido', apellido), now(), now(),
  '', '', '', ''
from usuarios;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email like '%@ejemplo.test';

-- Cuenta del superadmin (el trigger ya creó las cuentas). Los perfiles por cadena se crean
-- al dar de alta las membresías (C-51); sus datos de prueba se cargan más abajo.
update public.perfil set es_superadmin = true where id = 'a0000000-0000-4000-8000-000000000001';

-- ---------------------------------------------------------------------------
-- Plan, cadenas y sedes
-- ---------------------------------------------------------------------------
insert into public.plan (id, nombre, max_socios, analisis_ia_por_socio_dia)
values ('d0000000-0000-4000-8000-000000000001', 'Demo', 1000, 5);

insert into public.gimnasio (id, nombre, slug, nombre_app, color_acento, plan_id)
values
  ('b0000000-0000-4000-8000-000000000001', 'Cadena Norte', 'cadena-norte', 'Cadena Norte (ficticia)', '#ff7a3d', 'd0000000-0000-4000-8000-000000000001'),
  ('b0000000-0000-4000-8000-000000000002', 'Cadena Sur',   'cadena-sur',   'Cadena Sur (ficticia)',   '#4cc3ff', 'd0000000-0000-4000-8000-000000000001');

insert into public.sede (id, gimnasio_id, nombre, direccion, estado)
values
  ('c0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'Centro', 'Calle Ficticia 100', 'activa'),
  ('c0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 'Norte',  'Calle Ficticia 200', 'activa'),
  ('c0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000001', 'Vieja',  'Calle Ficticia 400', 'cerrada'),
  ('c0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000002', 'Única',  'Calle Ficticia 300', 'activa');

-- ---------------------------------------------------------------------------
-- Membresías (usuario × cadena × rol) y sus sedes
-- ---------------------------------------------------------------------------
insert into public.membresia (usuario_id, gimnasio_id, rol, estado, baja_en)
values
  ('a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 'jefe_admin',  'activa', null),
  ('a0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000002', 'jefe_admin',  'activa', null),
  ('a0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000001', 'admin_sede',  'activa', null),
  ('a0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000001', 'admin_sede',  'activa', null),
  ('a0000000-0000-4000-8000-000000000006', 'b0000000-0000-4000-8000-000000000001', 'admin_sede',  'activa', null),
  ('a0000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000001', 'entrenador',  'activa', null),
  ('a0000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000001', 'socio',       'activa', null),
  ('a0000000-0000-4000-8000-000000000008', 'b0000000-0000-4000-8000-000000000001', 'entrenador',  'activa', null),
  ('a0000000-0000-4000-8000-000000000009', 'b0000000-0000-4000-8000-000000000001', 'socio',       'activa', null),
  ('a0000000-0000-4000-8000-000000000010', 'b0000000-0000-4000-8000-000000000001', 'socio',       'activa', null),
  ('a0000000-0000-4000-8000-000000000011', 'b0000000-0000-4000-8000-000000000001', 'socio',       'activa', null),
  ('a0000000-0000-4000-8000-000000000012', 'b0000000-0000-4000-8000-000000000001', 'socio',       'activa', null),
  ('a0000000-0000-4000-8000-000000000012', 'b0000000-0000-4000-8000-000000000002', 'socio',       'activa', null),
  ('a0000000-0000-4000-8000-000000000013', 'b0000000-0000-4000-8000-000000000002', 'socio',       'activa', null),
  ('a0000000-0000-4000-8000-000000000014', 'b0000000-0000-4000-8000-000000000001', 'profesional', 'activa', null),
  ('a0000000-0000-4000-8000-000000000015', 'b0000000-0000-4000-8000-000000000001', 'socio',       'baja',   now());

insert into public.membresia_sede (membresia_id, sede_id, origen)
select m.id, s.sede_id::uuid, s.origen::public.origen_sede
from (values
  -- staff: sedes donde trabaja
  ('a0000000-0000-4000-8000-000000000004', 'admin_sede', 'c0000000-0000-4000-8000-000000000001', 'asignada'),
  ('a0000000-0000-4000-8000-000000000005', 'admin_sede', 'c0000000-0000-4000-8000-000000000001', 'asignada'),
  ('a0000000-0000-4000-8000-000000000006', 'admin_sede', 'c0000000-0000-4000-8000-000000000002', 'asignada'),
  ('a0000000-0000-4000-8000-000000000007', 'entrenador', 'c0000000-0000-4000-8000-000000000001', 'asignada'),
  ('a0000000-0000-4000-8000-000000000007', 'entrenador', 'c0000000-0000-4000-8000-000000000002', 'asignada'),
  ('a0000000-0000-4000-8000-000000000008', 'entrenador', 'c0000000-0000-4000-8000-000000000001', 'asignada'),
  -- socios: sedes habituales
  ('a0000000-0000-4000-8000-000000000007', 'socio',      'c0000000-0000-4000-8000-000000000002', 'elegida'),
  ('a0000000-0000-4000-8000-000000000009', 'socio',      'c0000000-0000-4000-8000-000000000001', 'elegida'),
  ('a0000000-0000-4000-8000-000000000010', 'socio',      'c0000000-0000-4000-8000-000000000002', 'elegida'),
  ('a0000000-0000-4000-8000-000000000011', 'socio',      'c0000000-0000-4000-8000-000000000001', 'elegida'),
  ('a0000000-0000-4000-8000-000000000012', 'socio',      'c0000000-0000-4000-8000-000000000001', 'entrenamiento')
) as s(usuario_id, rol, sede_id, origen)
join public.membresia m
  on m.usuario_id = s.usuario_id::uuid
 and m.rol = s.rol::public.rol_membresia
 and m.gimnasio_id = 'b0000000-0000-4000-8000-000000000001';

insert into public.membresia_sede (membresia_id, sede_id, origen)
select m.id, 'c0000000-0000-4000-8000-000000000003', 'elegida'
from public.membresia m
where m.gimnasio_id = 'b0000000-0000-4000-8000-000000000002' and m.rol = 'socio';

-- ---------------------------------------------------------------------------
-- Datos de perfil por cadena (C-51). Las filas las creó el trigger de membresía.
-- ---------------------------------------------------------------------------
update public.perfil_cadena set fecha_nacimiento = '2010-05-01', sexo = 'masculino', altura_cm = 170
 where usuario_id = 'a0000000-0000-4000-8000-000000000011';
update public.perfil_cadena set fecha_nacimiento = '1996-01-15', sexo = 'masculino', altura_cm = 180
 where usuario_id = 'a0000000-0000-4000-8000-000000000009';
-- Desde C-52 hace falta la fecha de nacimiento para activar el registro nutricional.
update public.perfil_cadena set fecha_nacimiento = '1993-08-20'
 where usuario_id in ('a0000000-0000-4000-8000-000000000010', 'a0000000-0000-4000-8000-000000000012',
                      'a0000000-0000-4000-8000-000000000013');
-- La misma persona con datos distintos en cada cadena: cada app ve solo los suyos.
update public.perfil_cadena set nombre = 'Lola', tema = 'claro'
 where usuario_id = 'a0000000-0000-4000-8000-000000000012'
   and gimnasio_id = 'b0000000-0000-4000-8000-000000000002';

-- ---------------------------------------------------------------------------
-- Invitaciones de ejemplo
-- ---------------------------------------------------------------------------
insert into public.invitacion (id, gimnasio_id, sede_id, codigo, rol, usos_max, vence_en, creada_por)
values
  ('e0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'CNTRA226', 'socio', 500, now() + interval '365 days', 'a0000000-0000-4000-8000-000000000004'),
  ('e0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002',
   'NRTEA226', 'socio', 500, now() + interval '365 days', 'a0000000-0000-4000-8000-000000000006'),
  ('e0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000003',
   'SURXA226', 'socio', 500, now() + interval '365 days', 'a0000000-0000-4000-8000-000000000003');

-- Invitaciones para probar el canje (C-07). Códigos con el alfabeto de las invitaciones (sin 0/O ni 1/I).
insert into public.invitacion (id, gimnasio_id, sede_id, codigo, email, rol, usos_max, usos, vence_en, revocada_en, creada_por)
values
  -- vencida
  ('e0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'VENCDA26', null, 'socio', 100, 0, now() - interval '1 day', null, 'a0000000-0000-4000-8000-000000000004'),
  -- agotada
  ('e0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'AGTADA26', null, 'socio', 2, 2, now() + interval '365 days', null, 'a0000000-0000-4000-8000-000000000004'),
  -- revocada
  ('e0000000-0000-4000-8000-000000000006', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'RVCADA26', null, 'socio', 100, 0, now() + interval '365 days', now(), 'a0000000-0000-4000-8000-000000000004'),
  -- individual atada a un email (canje automático al registrarse con ese email)
  ('e0000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'EMAXNV26', 'nueva.socia@ejemplo.test', 'socio', 1, 0, now() + interval '365 days', null, 'a0000000-0000-4000-8000-000000000002');

-- ---------------------------------------------------------------------------
-- Ejercicios y máquinas (C-09). La biblioteca global completa la carga C-10;
-- acá solo hay algunos de cada ámbito para desarrollo. Textos propios (RN-EJ-07).
-- ---------------------------------------------------------------------------
insert into public.ejercicio (id, ambito, clave, nombre, equipamiento, musculo_primario, musculos_secundarios, tipo, instrucciones)
values
  ('f1000000-0000-4000-8000-000000000001', 'global', 'press-de-banca', 'Press de banca', 'barra', 'pecho', '{triceps,hombros}', 'peso_reps',
   'Acostate en el banco, bajá la barra hasta el pecho y empujá hasta estirar los brazos.'),
  ('f1000000-0000-4000-8000-000000000002', 'global', 'sentadilla-con-barra', 'Sentadilla con barra', 'barra', 'cuadriceps', '{gluteos,isquiotibiales,espalda_baja}', 'peso_reps',
   'Con la barra sobre la espalda alta, bajá con la espalda recta hasta que los muslos queden paralelos al piso.'),
  ('f1000000-0000-4000-8000-000000000003', 'global', 'peso-muerto', 'Peso muerto', 'barra', 'isquiotibiales', '{gluteos,espalda_baja,trapecios}', 'peso_reps', null),
  ('f1000000-0000-4000-8000-000000000004', 'global', 'dominadas', 'Dominadas', 'ninguno', 'dorsales', '{biceps,antebrazos}', 'reps_peso_corporal', null),
  ('f1000000-0000-4000-8000-000000000005', 'global', 'dominadas-asistidas-en-maquina', 'Dominadas asistidas en máquina', 'maquina', 'dorsales', '{biceps}', 'peso_corporal_asistido', null),
  ('f1000000-0000-4000-8000-000000000006', 'global', 'fondos-con-lastre', 'Fondos con lastre', 'disco', 'triceps', '{pecho,hombros}', 'peso_corporal_lastre', null),
  ('f1000000-0000-4000-8000-000000000007', 'global', 'plancha', 'Plancha', 'ninguno', 'abdominales', '{}', 'duracion', null),
  ('f1000000-0000-4000-8000-000000000008', 'global', 'curl-de-biceps-con-mancuernas', 'Curl de bíceps con mancuernas', 'mancuerna', 'biceps', '{antebrazos}', 'peso_reps', null),
  ('f1000000-0000-4000-8000-000000000009', 'global', 'cinta-de-correr', 'Cinta de correr', 'cardio', 'cardio', '{}', 'distancia_duracion', null),
  ('f1000000-0000-4000-8000-000000000010', 'global', 'jalon-al-pecho-en-polea', 'Jalón al pecho en polea', 'polea', 'dorsales', '{biceps}', 'peso_reps', null),
  ('f1000000-0000-4000-8000-000000000011', 'global', 'paseo-del-granjero', 'Paseo del granjero', 'mancuerna', 'antebrazos', '{trapecios}', 'peso_distancia', null),
  ('f1000000-0000-4000-8000-000000000012', 'global', 'swing-con-pesa-rusa', 'Swing con pesa rusa', 'pesa_rusa', 'gluteos', '{isquiotibiales}', 'peso_reps', null);

-- Del gimnasio (Cadena Norte) y personales (el personal de la persona de dos cadenas, uno en cada una).
insert into public.ejercicio (id, ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, musculos_secundarios, tipo)
values
  ('f1000000-0000-4000-8000-000000000101', 'gimnasio', 'b0000000-0000-4000-8000-000000000001', null,
   'Hip thrust en máquina de la casa', 'maquina', 'gluteos', '{isquiotibiales}', 'peso_reps'),
  ('f1000000-0000-4000-8000-000000000102', 'gimnasio', 'b0000000-0000-4000-8000-000000000001', null,
   'Circuito funcional de la casa', 'otro', 'cuerpo_completo', '{}', 'duracion'),
  ('f1000000-0000-4000-8000-000000000201', 'personal', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000009',
   'Remo con banda en casa', 'banda_resistencia', 'dorsales', '{biceps}', 'reps_peso_corporal'),
  ('f1000000-0000-4000-8000-000000000202', 'personal', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000012',
   'Estocadas caminando', 'mancuerna', 'cuadriceps', '{gluteos}', 'peso_reps'),
  ('f1000000-0000-4000-8000-000000000203', 'personal', 'b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000012',
   'Saltos al cajón', 'ninguno', 'cuadriceps', '{gemelos}', 'reps_peso_corporal');

-- Módulo de máquinas encendido solo en Cadena Norte (en Sur queda apagado, como es lo predeterminado).
update public.gimnasio set modulo_qr_maquinas = true where id = 'b0000000-0000-4000-8000-000000000001';
insert into public.maquina (id, gimnasio_id, sede_id, nombre, ubicacion)
values ('f2000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001',
        'c0000000-0000-4000-8000-000000000001', 'Banco plano 1', 'Planta baja, al fondo');
insert into public.maquina_ejercicio (maquina_id, ejercicio_id)
values ('f2000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000001'),
       ('f2000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000006');

-- ---------------------------------------------------------------------------
-- Rutinas (C-12, design D10). Plantillas de desarrollo con los ejercicios de arriba; en
-- producción las plantillas generales las carga C-10 por `clave`. Textos propios (regla 12).
-- La asignación de ejemplo (IN-05) se inserta directo, sin consentimientos: los tests que
-- necesitan `compartir_entrenador` lo dan dentro de su transacción.
-- ---------------------------------------------------------------------------
insert into public.rutina (id, propietario, gimnasio_id, usuario_id, clave, nombre, notas, es_plantilla, orden)
values
  ('f3000000-0000-4000-8000-000000000001', 'plataforma', null, null, 'torso-pierna-torso', 'Torso/Pierna · Torso',
   'Día de torso de una división en dos días. Alternalo con el día de pierna.', true, 1),
  ('f3000000-0000-4000-8000-000000000002', 'plataforma', null, null, 'torso-pierna-pierna', 'Torso/Pierna · Pierna',
   'Día de pierna de una división en dos días.', true, 2),
  ('f3000000-0000-4000-8000-000000000003', 'plataforma', null, null, 'empuje-traccion-pierna-empuje', 'Empuje/Tracción/Pierna · Empuje',
   'Pecho, hombros y tríceps.', true, 3),
  ('f3000000-0000-4000-8000-000000000004', 'plataforma', null, null, 'empuje-traccion-pierna-traccion', 'Empuje/Tracción/Pierna · Tracción',
   'Espalda y bíceps.', true, 4),
  ('f3000000-0000-4000-8000-000000000005', 'plataforma', null, null, 'empuje-traccion-pierna-pierna', 'Empuje/Tracción/Pierna · Pierna',
   'Piernas y zona media.', true, 5),
  ('f3000000-0000-4000-8000-000000000006', 'plataforma', null, null, 'cuerpo-completo-principiantes', 'Cuerpo completo para principiantes',
   'Tres veces por semana, con un día de descanso entre sesiones.', true, 6),
  ('f3000000-0000-4000-8000-000000000101', 'gimnasio', 'b0000000-0000-4000-8000-000000000001', null, null, 'Rutina de la casa',
   'La clásica del gimnasio, con la máquina de hip thrust.', true, 1),
  ('f3000000-0000-4000-8000-000000000201', 'entrenador', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000008', null,
   'Fuerza base 3 días', 'Subí el peso cuando completes todas las series.', true, 1),
  ('f3000000-0000-4000-8000-000000000202', 'entrenador', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000008', null,
   'Plan de Santiago · Semana 1', 'Primera semana: priorizá la técnica.', false, 2),
  ('f3000000-0000-4000-8000-000000000301', 'socio', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000009', null,
   'Mi rutina de piernas', null, false, 1);

insert into public.ejercicio_de_rutina (rutina_id, ejercicio_id, orden, grupo_superserie, series_objetivo, reps_objetivo,
                                        reps_min, reps_max, peso_objetivo_kg, duracion_objetivo_s, distancia_objetivo_m, descanso_s, notas)
values
  -- Torso/Pierna · Torso
  ('f3000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000001', 1, null, 4, null, 6, 10, null, null, null, 120, null),
  ('f3000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000010', 2, null, 4, null, 8, 12, null, null, null, 90, null),
  ('f3000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000006', 3, null, 3, null, 8, 12, null, null, null, 90, null),
  ('f3000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000008', 4, null, 3, null, 10, 15, null, null, null, 60, null),
  -- Torso/Pierna · Pierna
  ('f3000000-0000-4000-8000-000000000002', 'f1000000-0000-4000-8000-000000000002', 1, null, 4, null, 6, 10, null, null, null, 150, null),
  ('f3000000-0000-4000-8000-000000000002', 'f1000000-0000-4000-8000-000000000003', 2, null, 3, null, 5, 8, null, null, null, 180, null),
  ('f3000000-0000-4000-8000-000000000002', 'f1000000-0000-4000-8000-000000000012', 3, null, 3, 15, null, null, null, null, null, 60, null),
  ('f3000000-0000-4000-8000-000000000002', 'f1000000-0000-4000-8000-000000000007', 4, null, 3, null, null, null, null, 45, null, 60, null),
  -- Empuje
  ('f3000000-0000-4000-8000-000000000003', 'f1000000-0000-4000-8000-000000000001', 1, null, 4, null, 6, 10, null, null, null, 120, null),
  ('f3000000-0000-4000-8000-000000000003', 'f1000000-0000-4000-8000-000000000006', 2, null, 3, null, 8, 12, null, null, null, 90, null),
  -- Tracción
  ('f3000000-0000-4000-8000-000000000004', 'f1000000-0000-4000-8000-000000000004', 1, null, 4, null, 6, 10, null, null, null, 120, null),
  ('f3000000-0000-4000-8000-000000000004', 'f1000000-0000-4000-8000-000000000010', 2, null, 3, null, 10, 12, null, null, null, 90, null),
  ('f3000000-0000-4000-8000-000000000004', 'f1000000-0000-4000-8000-000000000008', 3, null, 3, null, 10, 15, null, null, null, 60, null),
  ('f3000000-0000-4000-8000-000000000004', 'f1000000-0000-4000-8000-000000000011', 4, null, 3, null, null, null, null, null, 40, 90, null),
  -- Empuje/Tracción/Pierna · Pierna
  ('f3000000-0000-4000-8000-000000000005', 'f1000000-0000-4000-8000-000000000002', 1, null, 5, 5, null, null, null, null, null, 180, null),
  ('f3000000-0000-4000-8000-000000000005', 'f1000000-0000-4000-8000-000000000003', 2, null, 3, null, 6, 8, null, null, null, 180, null),
  ('f3000000-0000-4000-8000-000000000005', 'f1000000-0000-4000-8000-000000000012', 3, null, 3, 15, null, null, null, null, null, 60, null),
  -- Cuerpo completo para principiantes (curl y plancha en superserie)
  ('f3000000-0000-4000-8000-000000000006', 'f1000000-0000-4000-8000-000000000002', 1, null, 3, null, 8, 12, null, null, null, 120, 'Empezá con poco peso y cuidá la técnica.'),
  ('f3000000-0000-4000-8000-000000000006', 'f1000000-0000-4000-8000-000000000001', 2, null, 3, null, 8, 12, null, null, null, 90, null),
  ('f3000000-0000-4000-8000-000000000006', 'f1000000-0000-4000-8000-000000000005', 3, null, 3, null, 8, 12, null, null, null, 90, null),
  ('f3000000-0000-4000-8000-000000000006', 'f1000000-0000-4000-8000-000000000008', 4, 1, 2, 12, null, null, null, null, null, 0, null),
  ('f3000000-0000-4000-8000-000000000006', 'f1000000-0000-4000-8000-000000000007', 5, 1, 2, null, null, null, null, 30, null, 60, null),
  ('f3000000-0000-4000-8000-000000000006', 'f1000000-0000-4000-8000-000000000009', 6, null, 1, null, null, null, null, 600, null, null, 'Para terminar, a ritmo suave.'),
  -- Rutina de la casa (Cadena Norte)
  ('f3000000-0000-4000-8000-000000000101', 'f1000000-0000-4000-8000-000000000101', 1, null, 4, null, 10, 12, null, null, null, 90, null),
  ('f3000000-0000-4000-8000-000000000101', 'f1000000-0000-4000-8000-000000000002', 2, null, 3, null, 8, 10, null, null, null, 120, null),
  ('f3000000-0000-4000-8000-000000000101', 'f1000000-0000-4000-8000-000000000102', 3, null, 1, null, null, null, null, 900, null, null, null),
  -- Fuerza base 3 días (plantilla de la entrenadora)
  ('f3000000-0000-4000-8000-000000000201', 'f1000000-0000-4000-8000-000000000002', 1, null, 5, 5, null, null, null, null, null, 180, null),
  ('f3000000-0000-4000-8000-000000000201', 'f1000000-0000-4000-8000-000000000001', 2, null, 5, 5, null, null, null, null, null, 180, null),
  ('f3000000-0000-4000-8000-000000000201', 'f1000000-0000-4000-8000-000000000003', 3, null, 1, 5, null, null, null, null, null, null, null),
  -- Plan de Santiago · Semana 1 (asignada; curl y fondos en superserie)
  ('f3000000-0000-4000-8000-000000000202', 'f1000000-0000-4000-8000-000000000001', 1, null, 4, 8, null, null, 60, null, null, 120, 'Bajá la barra controlando.'),
  ('f3000000-0000-4000-8000-000000000202', 'f1000000-0000-4000-8000-000000000010', 2, null, 3, null, 10, 12, 45, null, null, 90, null),
  ('f3000000-0000-4000-8000-000000000202', 'f1000000-0000-4000-8000-000000000008', 3, 1, 3, 12, null, null, 12, null, null, 0, null),
  ('f3000000-0000-4000-8000-000000000202', 'f1000000-0000-4000-8000-000000000006', 4, 1, 3, 10, null, null, 5, null, null, 90, null),
  -- Mi rutina de piernas (propia de socio.centro, con su ejercicio personal)
  ('f3000000-0000-4000-8000-000000000301', 'f1000000-0000-4000-8000-000000000002', 1, null, 4, 8, null, null, 80, null, null, 150, null),
  ('f3000000-0000-4000-8000-000000000301', 'f1000000-0000-4000-8000-000000000201', 2, null, 3, 15, null, null, null, null, null, 60, null);

insert into public.carpeta_rutina (id, gimnasio_id, usuario_id, nombre, orden)
values ('f4000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001',
        'a0000000-0000-4000-8000-000000000009', 'Lunes y jueves', 1);
update public.rutina set carpeta_id = 'f4000000-0000-4000-8000-000000000001'
 where id = 'f3000000-0000-4000-8000-000000000301';

insert into public.asignacion_rutina (id, gimnasio_id, rutina_id, entrenador_id, socio_id)
values ('f5000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001',
        'f3000000-0000-4000-8000-000000000202', 'a0000000-0000-4000-8000-000000000008',
        'a0000000-0000-4000-8000-000000000009');

-- ---------------------------------------------------------------------------
-- Entrenamientos (C-14, design D12). Dos entrenamientos terminados de socio.centro en
-- Cadena Norte, con calentamientos y series normales. El primero es visible para su
-- entrenadora (sin consentimiento en el seed: los tests que lo necesitan lo dan en su
-- transacción). Volumen y récords los calcula el servidor, como en la sincronización.
-- ---------------------------------------------------------------------------
insert into public.entrenamiento (id, usuario_id, gimnasio_id, sede_id, rutina_id, dispositivo_id, titulo, notas,
  inicio, fin, peso_corporal_kg, visible_entrenador, version)
values
  ('f6000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000009', 'b0000000-0000-4000-8000-000000000001',
   'c0000000-0000-4000-8000-000000000001', 'f3000000-0000-4000-8000-000000000202', 'dispositivo-de-desarrollo',
   'Plan de Santiago · Semana 1', 'Me costó la última serie de fondos.',
   date_trunc('day', now()) - interval '3 days' + interval '18 hours',
   date_trunc('day', now()) - interval '3 days' + interval '19 hours 5 minutes', 78, true, 1),
  ('f6000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000009', 'b0000000-0000-4000-8000-000000000001',
   'c0000000-0000-4000-8000-000000000001', 'f3000000-0000-4000-8000-000000000301', 'dispositivo-de-desarrollo',
   'Mi rutina de piernas', null,
   date_trunc('day', now()) - interval '1 day' + interval '8 hours',
   date_trunc('day', now()) - interval '1 day' + interval '9 hours', 78, false, 1);

insert into public.ejercicio_de_entrenamiento (id, entrenamiento_id, ejercicio_id, orden, grupo_superserie, descanso_s)
values
  ('f6000000-0000-4000-8000-000000000101', 'f6000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000001', 1, null, 120),
  ('f6000000-0000-4000-8000-000000000102', 'f6000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000006', 2, null, 90),
  ('f6000000-0000-4000-8000-000000000103', 'f6000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000007', 3, null, 60),
  ('f6000000-0000-4000-8000-000000000201', 'f6000000-0000-4000-8000-000000000002', 'f1000000-0000-4000-8000-000000000002', 1, null, 150),
  ('f6000000-0000-4000-8000-000000000202', 'f6000000-0000-4000-8000-000000000002', 'f1000000-0000-4000-8000-000000000201', 2, null, 60);

insert into public.serie_registrada (ejercicio_entrenamiento_id, numero, tipo_serie, peso_kg, reps, duracion_s, rpe, completada, completada_en)
select d, n, t::public.tipo_serie, p, r, s, e, true, i.inicio + make_interval(mins => 5 * n)
  from (values
    ('f6000000-0000-4000-8000-000000000101'::uuid, 1, 'calentamiento', 40, 10, null::integer, null::numeric),
    ('f6000000-0000-4000-8000-000000000101'::uuid, 2, 'normal', 60, 8, null, 7.5),
    ('f6000000-0000-4000-8000-000000000101'::uuid, 3, 'normal', 60, 8, null, 8),
    ('f6000000-0000-4000-8000-000000000102'::uuid, 1, 'normal', 5, 10, null, 8.5),
    ('f6000000-0000-4000-8000-000000000102'::uuid, 2, 'fallo', 5, 8, null, 10),
    ('f6000000-0000-4000-8000-000000000103'::uuid, 1, 'normal', null, null, 45, null),
    ('f6000000-0000-4000-8000-000000000201'::uuid, 1, 'calentamiento', 40, 10, null, null),
    ('f6000000-0000-4000-8000-000000000201'::uuid, 2, 'normal', 80, 8, null, 8),
    ('f6000000-0000-4000-8000-000000000201'::uuid, 3, 'normal', 80, 7, null, 9),
    ('f6000000-0000-4000-8000-000000000202'::uuid, 1, 'normal', null, 15, null, null)
  ) as x(d, n, t, p, r, s, e)
  join public.ejercicio_de_entrenamiento de on de.id = x.d
  join public.entrenamiento i on i.id = de.entrenamiento_id;

select privado.recalcular_entrenamiento(id) from public.entrenamiento where id::text like 'f6000000-%';
select privado.recalcular_records('a0000000-0000-4000-8000-000000000009', 'b0000000-0000-4000-8000-000000000001',
  array(select distinct ejercicio_id from public.ejercicio_de_entrenamiento where id::text like 'f6000000-%'));

-- ---------------------------------------------------------------------------
-- Nutrición (C-20): unos pocos alimentos genéricos de la plataforma con porciones caseras,
-- para desarrollar C-22 y C-23 antes del importador (C-21). Valores aproximados por 100 g.
-- Sin datos de nutrición de socios.
-- ---------------------------------------------------------------------------
insert into public.alimento (id, ambito, nombre, categoria, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g,
                             fibra_100g, fuente, verificado)
values
  ('f7000000-0000-4000-8000-000000000001', 'global', 'Arroz blanco cocido', 'cereales_y_derivados', 130, 2.7, 28, 0.3, 0.4, 'plataforma', true),
  ('f7000000-0000-4000-8000-000000000002', 'global', 'Pechuga de pollo a la plancha', 'carnes', 165, 31, 0, 3.6, 0, 'plataforma', true),
  ('f7000000-0000-4000-8000-000000000003', 'global', 'Banana', 'frutas', 89, 1.1, 23, 0.3, 2.6, 'plataforma', true),
  ('f7000000-0000-4000-8000-000000000004', 'global', 'Leche entera', 'lacteos', 61, 3.2, 4.8, 3.3, 0, 'plataforma', true),
  ('f7000000-0000-4000-8000-000000000005', 'global', 'Pan francés', 'cereales_y_derivados', 270, 9, 55, 1.5, 2.5, 'plataforma', true),
  ('f7000000-0000-4000-8000-000000000006', 'global', 'Huevo duro', 'huevos', 155, 13, 1.1, 11, 0, 'plataforma', true);

insert into public.porcion_alimento (alimento_id, nombre, gramos)
values
  ('f7000000-0000-4000-8000-000000000001', 'taza', 160),
  ('f7000000-0000-4000-8000-000000000001', 'plato', 250),
  ('f7000000-0000-4000-8000-000000000002', 'unidad', 150),
  ('f7000000-0000-4000-8000-000000000003', 'unidad', 120),
  ('f7000000-0000-4000-8000-000000000004', 'taza', 240),
  ('f7000000-0000-4000-8000-000000000005', 'unidad', 60),
  ('f7000000-0000-4000-8000-000000000005', 'rodaja', 25),
  ('f7000000-0000-4000-8000-000000000006', 'unidad', 50);
