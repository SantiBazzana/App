# Design

## Context

- C-09 creó `public.ejercicio`, con una clave estable para los globales (`ejercicio_clave_global_uk`, parcial) y un nombre único por ámbito y dueño, sin distinguir acentos (`privado.normalizar`).
- C-12 creó las rutinas, con una clave estable para las plantillas de la plataforma (`rutina_clave_uk`, parcial), y `ejercicio_de_rutina`, al que no apunta ninguna otra tabla.
- El seed tiene 12 ejercicios globales y 6 plantillas generales con clave. Los tests (pgTAP, mobile, web) usan esos IDs.
- C-21 dejó un patrón probado para datos de referencia: archivos versionados en `data/`, esquema y revisión en `@app/shared`, una función de la base solo para la service role y un comando en `tools/` con `revisar` y `cargar`. C-10 lo repite.

## Goals / Non-Goals

**Goals**: biblioteca de al menos 300 ejercicios propios y plantillas generales, validadas sin base, cargadas de forma idempotente y probadas contra Supabase local.

**Non-Goals**: imágenes (PA-04), sinónimos de ejercicios, plantillas del gimnasio, UI nueva, la carga en producción (C-49).

## Decisions

### D1. Archivos en `data/ejercicios/`
- `ejercicios.json`: un arreglo de `{clave, nombre, equipamiento, musculoPrimario, musculosSecundarios, tipo, instrucciones, erroresComunes}`. Se usa JSON y no CSV porque las instrucciones son párrafos.
- Ordenado por músculo primario y después por nombre, para que los diffs se lean fácil.
- `plantillas.json`: un arreglo de `{clave, nombre, notas, orden, ejercicios: [{clave, orden, grupoSuperserie?, seriesObjetivo, repsObjetivo? | repsMin?+repsMax?, duracionObjetivoS?, distanciaObjetivoM?, descansoS, notas?}]}`.
- Las claves salen del nombre en minúsculas, sin acentos y con guiones. No cambian aunque después se corrija el nombre.
- Los 12 ejercicios y las 6 plantillas del seed conservan clave y nombre, así la carga los actualiza en vez de chocar con el índice de nombres.
- Resultado de la apply: 322 ejercicios. Al integrar los grupos se quitaron 6 repetidos entre grupos (swing, buenos días, pullover, empuje de trineo, caminata del granjero, face pull) y los ejercicios con banda elástica pasaron a `reps_peso_corporal` (no llevan kilos).

### D2. Validación en `@app/shared` (`src/ejercicios/biblioteca.ts`)
- `ejercicioGlobalSchema` reutiliza las reglas de `ejercicioPersonalizadoSchema` y agrega dos cosas: la clave con el mismo formato que la restricción de la base, e instrucciones y errores comunes obligatorios.
- `plantillaGeneralSchema` tiene las mismas restricciones que `ejercicio_de_rutina`: rangos, una sola forma de repeticiones y rango ordenado.
- `revisarBiblioteca(ejercicios, plantillas)` devuelve una lista de problemas con su clave; una lista vacía significa que la biblioteca está bien. Revisa:
  - al menos 300 ejercicios;
  - claves únicas;
  - nombres únicos según `normalizarTexto`, la versión de la app de `privado.normalizar`. Si no existe una equivalente, se agrega con test de paridad;
  - cobertura de los 19 músculos como primario, los 12 equipamientos y los 8 tipos;
  - cada ejercicio de una plantilla existe en la biblioteca;
  - los objetivos de cada ejercicio de plantilla corresponden a su tipo. Los tipos de repeticiones llevan reps; `duracion` y `duracion_peso` llevan duración; `distancia_duracion` y `peso_distancia` llevan distancia.
- Es la misma función que usan `revisar` y los tests. No hay una segunda copia de la regla (regla dura 6).

### D3. Funciones de carga en la base
Una migración nueva agrega dos funciones `security definer`, con `search_path = ''` y `execute` solo para `service_role`, como `importar_alimentos`.

- `public.importar_ejercicios(p_ejercicios jsonb) returns jsonb`:
  - Inserta los ejercicios nuevos con `ambito = 'global'`.
  - En los existentes por clave actualiza nombre, equipamiento, músculos, instrucciones y errores comunes, solo si cambió algo (así `actualizado_en` no se mueve en vano).
  - No toca `media_path` ni `borrado_en`. Un ejercicio dado de baja queda **omitido**: no se revive lo que decidió el superadmin.
  - No cambia `tipo`: el historial de series depende de él. Si difiere, devuelve la clave en `tipoDistinto` y actualiza el resto.
  - Devuelve `{insertados, actualizados, sinCambios, omitidos: [clave], tipoDistinto: [clave]}`.
  - Valida lo mínimo en SQL (las restricciones de la tabla ya cubren el resto): una clave repetida dentro del mismo pedido es un error.
- `public.importar_plantillas(p_plantillas jsonb) returns jsonb`:
  - Busca cada ejercicio por clave global, entre los no borrados; si falta uno, error con la clave.
  - Inserta o actualiza la rutina con `propietario = 'plataforma'`, `es_plantilla = true` y la clave.
  - Reemplaza sus filas de `ejercicio_de_rutina` (borrar e insertar) solo si difieren de lo pedido. Ninguna tabla apunta a `ejercicio_de_rutina`, y las copias de los socios son rutinas aparte (`origen_rutina_id`), así que no cambian.
  - Una plantilla que el superadmin dio de baja queda **omitida**, igual que los ejercicios.
  - Devuelve `{insertadas, actualizadas, sinCambios, omitidas: [clave]}`.
- Se mandan en lotes de 500 ejercicios, como en C-21. Las plantillas van después de los ejercicios.

### D4. Comando `tools/importar-ejercicios.ts`
- `pnpm tools:importar-ejercicios revisar`: lee los archivos, aplica los esquemas y `revisarBiblioteca`, e imprime los problemas. Sale con código 1 si hay alguno.
- `pnpm tools:importar-ejercicios cargar`: hace lo mismo que `revisar` y después llama a las dos funciones con `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`. Imprime el resumen; si hay `omitidos` o `tipoDistinto`, los lista.
- Exporta `armarBiblioteca(raiz)` y `cargar(biblioteca, entorno)` para los tests, igual que `importar-alimentos.ts`.

### D5. Tests
- **pgTAP** (`supabase/tests/410_importar_ejercicios.test.sql`):
  - solo la service role ejecuta las funciones;
  - insertar, segunda carga sin cambios, actualizar;
  - un ejercicio borrado queda omitido;
  - el tipo distinto se informa y no se cambia;
  - la clave repetida en el pedido da error;
  - plantilla nueva, plantilla del seed actualizada sin duplicar;
  - una copia de socio no cambia;
  - un ejercicio de plantilla inexistente da error.
- **Vitest en shared**: los esquemas y cada problema de `revisarBiblioteca`, con bibliotecas chicas armadas en el test.
- **Vitest en web** (`apps/web/src/lib/ejercicios/biblioteca.test.ts`, sin base): la biblioteca versionada real pasa la revisión y conserva las claves y los nombres del seed. Va junto al test del catálogo de alimentos.
- **Integración** (`importar-ejercicios.integracion.test.ts`, en `test:integracion` de web, que ya corre en CI): carga dos veces una biblioteca chica con claves únicas por corrida y verifica que la segunda no inserta nada. No carga los 300 ejercicios, para no ensuciar la base de las otras suites.

### D6. Contenido
- **Fuente:** escrito desde cero, sin copiar de otras apps ni sitios (regla dura 12, RN-EJ-07).
- **Instrucciones:** de 2 a 4 oraciones con voseo ("Acostate en el banco, bajá la barra…").
- **Errores comunes:** 2 o 3 errores, cada uno en una oración.
- **Nombres:** los de uso común en los gimnasios de Argentina ("Vuelos laterales", "Remo con barra", "Prensa 45°"), con el equipamiento en el nombre cuando hay variantes ("Press de hombros con mancuernas" / "… en máquina Smith").
- **Reparto aproximado:**
  - más ejercicios para pecho, dorsales, espalda superior, hombros, cuádriceps, glúteos, isquiotibiales, bíceps, tríceps y abdominales;
  - menos para gemelos, antebrazos, trapecios, aductores, abductores, espalda baja y cuerpo completo;
  - unos 15 de cardio y unos 4 de cuello.
- **Cómo se escribe:** para la apply, el contenido se arma por grupos musculares en paralelo y se integra pasando `revisar`.

### D7. Seed y uso diario
- El seed no cambia: sigue con 12 ejercicios y 6 plantillas, que es lo que usan los tests.
- La biblioteca completa se carga con el comando después de `pnpm db:reset`, como el catálogo de alimentos, y queda documentado en `data/importadores/README.md`.
- Las plantillas del archivo van a usar más ejercicios que el seed. Después de `cargar`, las 6 plantillas quedan con su versión completa.

### D8. Documentación
- `knowledge-base/10_preguntas_abiertas.md`: PA-04 resuelta para el lanzamiento (sin imágenes), abierta para las imágenes de después.
- `CHANGES.md`: alcance de C-10 y, en C-49, la revisión de las instrucciones por un entrenador y la carga de la biblioteca en producción.
- `data/importadores/README.md`: sección de ejercicios con archivos, comandos y guía de nombres.

## Risks / Trade-offs

- **Calidad del contenido:** 300 ejercicios escritos de una vez pueden tener instrucciones flojas o nombres poco usados. Se mitiga con la revisión del entrenador antes del lanzamiento (C-49). Corregir es editar el JSON y volver a cargar.
- **Tipo congelado:** no actualizar `tipo` evita romper series, pero un error de tipo en la biblioteca hay que corregirlo a mano. La carga lo hace visible.
- **Plantillas reemplazadas:** si el superadmin edita a mano una plantilla general, la próxima carga la pisa. Es aceptable porque el archivo es la fuente de las plantillas de la plataforma; queda dicho en el README.

## UI Mockups

- Design system revision: 1
- Decision: no (no UI), 2026-12-08. La lista y la ficha ya muestran el marcador con la inicial del músculo primario cuando no hay foto (C-11).
