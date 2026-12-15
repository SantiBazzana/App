-- C-26 (D1): matriz de acceso por tabla, rol y cadena (spec plataforma-de-desarrollo).
-- Recorre TODAS las tablas de `public`. Si agregás una tabla, sumala a la matriz en
-- `_matriz_datos.psql` con su condición de cadena y, si guarda datos de una persona, la personal.
-- Las pruebas finas de cada regla siguen en los tests de cada change; esta asegura que nada quedó
-- afuera y que ninguna tabla filtra datos entre cadenas ni al personal (regla dura 4).
begin;
\ir _helpers.psql
\ir _matriz.psql
\ir _matriz_datos.psql

select plan(20);

-- -----------------------------------------------------------------------------
-- La matriz cubre todo
-- -----------------------------------------------------------------------------
select set_eq(
  $$ select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p') $$,
  $$ select tabla from tests.matriz $$,
  'cada tabla de public figura en la matriz de acceso (y la matriz no nombra tablas que no existen)'
);
select is_empty(
  $$ select tabla from tests.matriz m
      where not exists (select 1 from tests.objetivo o where o.tabla = m.tabla and o.grupo = 'cadena') $$,
  'cada tabla tiene filas de Cadena Norte para probar'
);
select is_empty(
  $$ select tabla from tests.matriz m
      where m.personal is not null
        and not exists (select 1 from tests.objetivo o where o.tabla = m.tabla and o.grupo = 'personal') $$,
  'cada tabla con datos personales tiene filas de un socio de Norte para probar'
);

-- -----------------------------------------------------------------------------
-- Desde otra cadena (o sin sesión) no se ve ni se toca nada de Norte
-- -----------------------------------------------------------------------------
select tests.anonimo();
select is_empty($$ select * from tests.violaciones('cadena') $$, 'sin sesión: no ve ni escribe nada de Cadena Norte');
select tests.como('sin.gimnasio@ejemplo.test');
select is_empty($$ select * from tests.violaciones('cadena') $$, 'persona sin cadena: no ve ni escribe nada de Cadena Norte');
select tests.como('socio.sur@ejemplo.test');
select is_empty($$ select * from tests.violaciones('cadena') $$, 'socio de Sur: no ve ni escribe nada de Cadena Norte');
select tests.como('entrenador.sur@ejemplo.test');
select is_empty($$ select * from tests.violaciones('cadena') $$, 'entrenador de Sur: no ve ni escribe nada de Cadena Norte');
select tests.como('admin.sur@ejemplo.test');
select is_empty($$ select * from tests.violaciones('cadena') $$, 'admin de sede de Sur: no ve ni escribe nada de Cadena Norte');
select tests.como('jefe.sur@ejemplo.test');
select is_empty($$ select * from tests.violaciones('cadena') $$, 'Jefe de Sur: no ve ni escribe nada de Cadena Norte');

-- -----------------------------------------------------------------------------
-- Dentro de Norte, los datos personales de un socio solo los ve quien la matriz permite
-- -----------------------------------------------------------------------------
select tests.como('socio.dos.cadenas@ejemplo.test');
select is_empty($$ select * from tests.violaciones('personal', 'socio') $$, 'otro socio de Norte: no ve ni toca datos personales ajenos');
select tests.como('socio.menor@ejemplo.test');
select is_empty($$ select * from tests.violaciones('personal', 'socio') $$, 'socio menor de Norte: no ve ni toca datos personales ajenos');
select tests.como('entrenador.centro@ejemplo.test');
select is_empty($$ select * from tests.violaciones('personal', 'entrenador') $$, 'entrenador de la sede: solo lo compartido, nada de nutrición');
select tests.como('entrenador.dos@ejemplo.test');
select is_empty($$ select * from tests.violaciones('personal', 'entrenador') $$, 'otro entrenador de Norte: solo lo compartido, nada de nutrición');
select tests.como('admin.centro1@ejemplo.test');
select is_empty($$ select * from tests.violaciones('personal', 'admin_sede') $$, 'admin de la sede: membresías y asignaciones, nada personal');
select tests.como('admin.norte@ejemplo.test');
select is_empty($$ select * from tests.violaciones('personal', 'admin_sede') $$, 'admin de otra sede: membresías y asignaciones, nada personal');
select tests.como('jefe.norte@ejemplo.test');
select is_empty($$ select * from tests.violaciones('personal', 'jefe_admin') $$, 'Jefe de Norte: membresías y asignaciones, nada personal');
select tests.como('profesional@ejemplo.test');
select is_empty($$ select * from tests.violaciones('personal', 'profesional') $$, 'profesional sin compartir: no ve nada personal');
select tests.como('superadmin@ejemplo.test');
select is_empty($$ select * from tests.violaciones('personal', 'superadmin') $$, 'superadmin: cuentas y consentimientos, nunca entrenamientos ni nutrición');

-- Control positivo: el detector sí detecta. El titular de la nutrición del seed ve y escribe lo suyo,
-- así que como "otro socio" aparecería con violaciones.
select tests.como('socio.norte@ejemplo.test');
select isnt_empty($$ select v from tests.violaciones('personal', 'socio') v where v like 'registro_comida:%' $$,
  'control: el titular aparece viendo sus propias comidas (el detector funciona)');

-- Regla dura 4, explícita: nadie del personal ni de la plataforma ve la nutrición de un socio.
reset role;
select is_empty(
  $$ select tabla from tests.matriz
      where tabla in ('alimento', 'porcion_alimento', 'receta', 'ingrediente_receta', 'comida_guardada',
                      'favorito_nutricion', 'meta_nutricional', 'registro_comida', 'item_registro_comida', 'registro_agua', 'foto_comida', 'analisis_ia',
                      'medida_corporal', 'zona_medida', 'valor_zona_medida', 'foto_progreso')
        and (cardinality(ven) > 0 or cardinality(escriben) > 0 or personal is null) $$,
  'la matriz no le permite a nadie más ver ni escribir datos de nutrición'
);

select * from finish();
rollback;
