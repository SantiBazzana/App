-- C-09: spec biblioteca-de-ejercicios — duplicar un ejercicio y búsqueda sin acentos con filtros.
begin;
\ir _helpers.psql

select plan(24);

\set norte '''b0000000-0000-4000-8000-000000000001'''
\set sur   '''b0000000-0000-4000-8000-000000000002'''
\set banca    '''e9100000-0000-4000-8000-000000000001'''
\set g_norte  '''e9100000-0000-4000-8000-000000000002'''
\set g_sur    '''e9100000-0000-4000-8000-000000000003'''
\set p_dos    '''e9100000-0000-4000-8000-000000000004'''

-- Datos de prueba (como postgres). "Zeta" los separa del resto del seed.
insert into public.ejercicio (id, ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, musculos_secundarios, tipo, borrado_en)
values
  (:banca,   'global',   null,   null, 'Zeta press de banca',          'barra',     'pecho',     '{triceps,hombros}', 'peso_reps', null),
  (gen_random_uuid(), 'global', null, null, 'Curl zeta de bíceps martillo', 'mancuerna', 'biceps',  '{antebrazos}',      'peso_reps', null),
  (gen_random_uuid(), 'global', null, null, 'Press zeta militar',           'mancuerna', 'hombros', '{triceps}',         'peso_reps', null),
  (gen_random_uuid(), 'global', null, null, 'Elevación zeta lateral',       'mancuerna', 'hombros', '{}',                'peso_reps', null),
  (gen_random_uuid(), 'global', null, null, 'Remo zeta al mentón',          'mancuerna', 'trapecios', '{hombros}',       'peso_reps', null),
  (gen_random_uuid(), 'global', null, null, 'Zeta borrado',                 'barra',     'pecho',   '{}',                'peso_reps', now()),
  (:g_norte, 'gimnasio', :norte, null, 'Zeta del gimnasio norte',     'maquina',   'cuadriceps', '{}',               'peso_reps', null),
  (:g_sur,   'gimnasio', :sur,   null, 'Zeta del gimnasio sur',       'maquina',   'cuadriceps', '{}',               'peso_reps', null),
  (:p_dos,   'personal', :norte, tests.id('socio.dos.cadenas@ejemplo.test'), 'Zeta personal de Dolores', 'otro', 'gluteos', '{}', 'peso_reps', null);

-- Requirement: Búsqueda sin acentos con filtros
select tests.como('socio.centro@ejemplo.test');
select results_eq(
  format($$ select nombre from public.buscar_ejercicios(%L, 'BICEPS martillo') $$, :norte),
  $$ values ('Curl zeta de bíceps martillo'::text) $$,
  'Busca sin acentos ni mayúsculas'
);
select results_eq(
  format($$ select nombre from public.buscar_ejercicios(%L, 'zeta martilo') $$, :norte),
  $$ values ('Curl zeta de bíceps martillo'::text) $$,
  'Tolera un error de tipeo'
);
select results_eq(
  format($$ select nombre from public.buscar_ejercicios(%L, 'zeta', '{mancuerna}', '{hombros}') $$, :norte),
  $$ values ('Elevación zeta lateral'::text), ('Press zeta militar'), ('Remo zeta al mentón') $$,
  'Filtra por equipamiento y músculo primario o secundario'
);
select is(
  (select nombre from public.buscar_ejercicios(:norte, 'zeta press') limit 1),
  'Zeta press de banca', 'Primero los que empiezan con el texto'
);
select is_empty(
  format($$ select 1 from public.buscar_ejercicios(%L, 'zeta borrado') $$, :norte),
  'No devuelve ejercicios borrados'
);
select isnt_empty(
  format($$ select 1 from public.buscar_ejercicios(%L, 'zeta del gimnasio norte') $$, :norte),
  'Devuelve los del gimnasio de la cadena'
);
select is_empty(
  format($$ select 1 from public.buscar_ejercicios(%L, 'zeta personal') $$, :norte),
  'No devuelve personales ajenos'
);
select is(
  (select count(*)::int from public.buscar_ejercicios(:norte, 'zeta', null, null, 2, 0)), 2,
  'Pagina: primera página de 2'
);
select is(
  (select nombre from public.buscar_ejercicios(:norte, 'zeta', null, null, 1, 1)),
  (select nombre from public.buscar_ejercicios(:norte, 'zeta', null, null, 2, 0) offset 1 limit 1),
  'Pagina: el desplazamiento sigue el mismo orden'
);
select tests.como('socio.sur@ejemplo.test');
select is_empty(
  format($$ select 1 from public.buscar_ejercicios(%L, 'zeta del gimnasio') where id = %L $$, :sur, :g_norte),
  'Otra cadena no encuentra los del gimnasio de Norte'
);
select tests.como('socio.dos.cadenas@ejemplo.test');
select isnt_empty(
  format($$ select 1 from public.buscar_ejercicios(%L, 'zeta personal') $$, :norte),
  'Encuentra su personal en la cadena donde lo creó'
);
select is_empty(
  format($$ select 1 from public.buscar_ejercicios(%L, 'zeta personal') $$, :sur),
  'No lo encuentra en su otra cadena'
);
select tests.anonimo();
select throws_ok(format($$ select * from public.buscar_ejercicios(%L, 'zeta') $$, :norte),
  '42501', null, 'Sin sesión: no busca');

-- Requirement: Duplicar un ejercicio
-- Cada duplicado va en su propia sentencia: una consulta no ve las filas que inserta su propia RPC.
select tests.como('socio.centro@ejemplo.test');
select public.duplicar_ejercicio(:banca, :norte) as copia1 \gset
select public.duplicar_ejercicio(:banca, :norte) as copia2 \gset
select public.duplicar_ejercicio(:banca, :norte) as copia3 \gset
select public.duplicar_ejercicio(:g_norte, :norte) as copia_gimnasio \gset
select results_eq(
  format($$ select ambito::text, gimnasio_id, usuario_id, nombre, duplicado_de, musculos_secundarios::text[]
              from public.ejercicio where id = %L $$, :'copia1'),
  format($$ values ('personal'::text, %L::uuid, tests.id('socio.centro@ejemplo.test'), 'Zeta press de banca'::text, %L::uuid, '{triceps,hombros}'::text[]) $$, :norte, :banca),
  'Duplicar un global: copia personal en su cadena que apunta al original'
);
select is((select nombre from public.ejercicio where id = :'copia2'),
  'Zeta press de banca (copia)', 'Segunda copia: sufijo (copia)');
select is((select nombre from public.ejercicio where id = :'copia3'),
  'Zeta press de banca (copia 2)', 'Tercera copia: sufijo (copia 2)');
select lives_ok(
  format($$ update public.ejercicio set nombre = 'Mi press de banca' where id = %L $$, :'copia1'),
  'La copia es editable'
);
select is((select ambito::text from public.ejercicio where id = :'copia_gimnasio'),
  'personal', 'Duplicar uno del gimnasio de su cadena');
select throws_ok(format($$ select public.duplicar_ejercicio(%L, %L) $$, :p_dos, :norte),
  'P0001', 'EJERCICIO_INEXISTENTE', 'Duplicar un personal ajeno: inexistente');
select throws_ok(format($$ select public.duplicar_ejercicio(%L, %L) $$, :banca, :sur),
  'P0001', 'SIN_PERMISO', 'Duplicar en una cadena de la que no es miembro');
select tests.como('socio.dos.cadenas@ejemplo.test');
select throws_ok(format($$ select public.duplicar_ejercicio(%L, %L) $$, :g_sur, :norte),
  'P0001', 'EJERCICIO_INEXISTENTE', 'Un ejercicio del gimnasio de otra cadena no se copia en esta');
select throws_ok(format($$ select public.duplicar_ejercicio(%L, %L) $$, gen_random_uuid(), :norte),
  'P0001', 'EJERCICIO_INEXISTENTE', 'Un id que no existe');

-- Requirement: Cadena suspendida
reset role;
update public.gimnasio set estado = 'suspendido' where id = :norte;
select tests.como('socio.centro@ejemplo.test');
select throws_ok(format($$ select public.duplicar_ejercicio(%L, %L) $$, :banca, :norte),
  'P0001', 'CADENA_SUSPENDIDA', 'Cadena suspendida: no duplica');
select isnt_empty(format($$ select 1 from public.buscar_ejercicios(%L, 'zeta') $$, :norte),
  'Cadena suspendida: sigue buscando');

select * from finish();
rollback;
