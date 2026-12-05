# Design

## Context

- Ya existen la tenencia por cadena (C-02, C-51), los consentimientos por cadena con `privado.tiene_consentimiento(usuario, gimnasio, tipo)` (C-06), las extensiones `pg_trgm` y `unaccent` con `privado.normalizar` (C-09) y el patrón de datos personales por cadena de los entrenamientos (C-14): `usuario_id` + `gimnasio_id`, funciones `security definer` con `search_path = ''`, `force row level security`.
- DD-13: toda tabla de datos personales lleva `gimnasio_id`, y su RLS exige `usuario_id = auth.uid()` y membresía en esa cadena.
- RN-GI-04 y la matriz RBAC (`03_actores_y_roles.md`): el admin y el superadmin **nunca** leen comidas; el profesional leerá si el socio comparte (F2, C-33).
- En F1 la nutrición funciona solo online (PA-06): no hace falta una RPC de sincronización; el socio escribe directo en las tablas, con RLS, grants por columna y triggers.

## Goals / Non-Goals

**Goals**
- Modelo completo de nutrición de la KB (`meta_nutricional` a `registro_agua`), salvo fotos e IA.
- Permisos en la base: solo el titular, en su cadena, con consentimiento vigente.
- Snapshot de valores calculado y congelado por la base.
- Bloqueo del déficit para menores en la base.

**Non-Goals**
- `foto_comida` y `analisis_ia` (C-27), importador (C-21), búsqueda como RPC (C-23), pantallas (C-22 a C-24), acceso del profesional y su habilitación del déficit (C-33), exportar y borrar (C-25), cifrado por columna (PA-10).

## Decisions

### D1. Tablas y columnas

Todas con `creado_en` y `actualizado_en` (trigger `privado.tocar_actualizado_en`). Las personales llevan `usuario_id → perfil` y `gimnasio_id → gimnasio`.

| Tabla | Columnas principales | Checks |
|---|---|---|
| `meta_nutricional` | `vigente_desde date`, `tipo_dia` (`entreno \| descanso \| todos`), `kcal`, `proteinas_g`, `carbohidratos_g`, `grasas_g`, `agua_ml` (nullable), `objetivo` (`bajar_grasa \| mantener \| ganar_musculo`, enum ya existente en `@app/shared`), `origen` (`calculada \| manual \| profesional`), `editada_por → perfil`, `parametros jsonb` (nullable, objeto) | kcal 500–10 000; macros 0–1 000 g; agua 0–10 000 ml; único `(usuario, gimnasio, tipo_dia, vigente_desde)` |
| `alimento` | `ambito` (`global \| personal`), `usuario_id`, `gimnasio_id`, `nombre`, `marca`, `categoria` (enum, nullable), `kcal_100g`, `proteinas_100g`, `carbohidratos_100g`, `grasas_100g`, `fibra_100g`, `azucares_100g`, `sodio_mg_100g` (las tres últimas nullable), `fuente` (`argenfoods \| usda \| open_food_facts \| usuario \| plataforma`), `fuente_ref`, `codigo_barras`, `verificado`, `borrado_en` | global: sin dueño y `fuente <> 'usuario'`; personal: con dueño, `fuente = 'usuario'` y `verificado = false`; nombre 1–120; kcal 0–900; macros, fibra y azúcares 0–100 g; sodio 0–100 000 mg; código de barras de 8 a 14 dígitos |
| `porcion_alimento` | `alimento_id`, `nombre` (texto: unidad, rodaja, cucharada, taza, plato, presa…), `gramos` | nombre 1–40; gramos > 0 y ≤ 5 000; único `(alimento_id, nombre normalizado)` |
| `receta` | `usuario_id`, `gimnasio_id`, `nombre`, `porciones`, y por porción: `gramos_porcion`, `kcal_porcion`, `proteinas_porcion_g`, `carbohidratos_porcion_g`, `grasas_porcion_g` (los mantiene la base, D6), `borrado_en` | nombre 1–120; porciones 1–100 |
| `ingrediente_receta` | `receta_id`, `alimento_id`, `gramos` | gramos > 0 y ≤ 10 000; hasta 50 por receta |
| `comida_guardada` | `usuario_id`, `gimnasio_id`, `nombre`, `items jsonb` | nombre 1–80; ítems válidos (D7) |
| `registro_comida` | `id` (puede venir del teléfono), `usuario_id`, `gimnasio_id`, `fecha_local date`, `momento` (enum `momento_comida`), `momento_nombre` (nullable), `hora_local time` (nullable), `nota`, `borrado_en` | fecha local entre 2000-01-01 y mañana (D8); `momento_nombre` 1–40; nota ≤ 500 |
| `item_registro_comida` | `registro_id`, `alimento_id` o `receta_id` (o ninguno), `porcion_id`, `cantidad_porciones`, `gramos`, `origen` (`manual \| ia \| rapida \| copia`), `confianza_ia`, y el snapshot: `nombre`, `kcal`, `proteinas_g`, `carbohidratos_g`, `grasas_g` | alimento y receta excluyentes; `porcion_id` solo con alimento y de ese alimento; gramos > 0 y ≤ 5 000; cantidad > 0 y ≤ 100; hasta 50 ítems por registro |
| `registro_agua` | `usuario_id`, `gimnasio_id`, `fecha_local`, `ml` | ml 1–5 000; fecha como en `registro_comida` |

Enums nuevos (mismos ids en `packages/shared/src/dominio/enums.ts`, comparados por `enums-db.test.ts`): `ambito_alimento`, `fuente_alimento`, `categoria_alimento`, `tipo_dia`, `origen_meta`, `origen_item_comida`, `momento_comida` (ya existe en el dominio, RN-NU-04) y `objetivo_nutricional` (= `OBJETIVOS`).

`categoria_alimento` propuesta: `lacteos`, `carnes`, `pescados_y_mariscos`, `huevos`, `cereales_y_derivados`, `legumbres`, `verduras`, `frutas`, `frutos_secos_y_semillas`, `grasas_y_aceites`, `azucares_y_dulces`, `bebidas`, `comidas_preparadas`, `snacks`, `suplementos`, `otros`. C-21 mapea las categorías de ARGENFOODS y USDA a esta lista.

### D2. Alimentos: ámbitos y catálogo global

- **Global**: lo lee cualquier usuario con sesión (no es dato personal). Lo escribe solo el superadmin; el importador de C-21 corre con la service role. `verificado` y `borrado_en` los toca solo el superadmin.
- **Personal**: del socio, en la cadena donde lo creó (DD-13). Mismas condiciones que el resto de sus datos (D4). Borrado lógico, para no romper recetas ni historial.
- Índices: GIN trigram sobre `privado.normalizar(nombre)` (búsqueda de C-23 sin acentos ni mayúsculas), `codigo_barras` (parcial, no nulo) y único `(fuente, fuente_ref)` cuando hay referencia (idempotencia de C-21). El código de barras **no** es único: dos fuentes pueden traer el mismo producto.
- Las porciones siguen al alimento: se leen y escriben con los mismos permisos que su alimento.

### D3. Snapshot de valores (RN-NU-06)

Un trigger `before insert or update` en `item_registro_comida` calcula los gramos y el snapshot **cuando hay alimento o receta**, e ignora lo que mande el teléfono en esas columnas:

- con alimento y porción: `gramos = cantidad_porciones × porcion.gramos`; con alimento sin porción, `gramos` es obligatorio;
- con receta: `cantidad_porciones` obligatorio y `gramos = cantidad × receta.gramos_porcion`;
- valores = valores por 100 g (o por porción de receta) × cantidad, redondeados a 1 decimal; `nombre` = nombre del alimento o receta.

Se recalcula solo si cambia el alimento, la receta, la porción, la cantidad o los gramos (corregir un ítem es guardarlo de nuevo). Corregir el alimento o la receta **no** toca los ítems ya guardados.

**Sin alimento ni receta** (carga rápida, y más adelante IA): el teléfono manda `nombre` y `kcal`; las macros son opcionales (0 si faltan). Esto reemplaza la columna `registro_comida.carga_rapida_kcal` de la KB: la carga rápida es un ítem con `origen = 'rapida'`, así los totales del día salen siempre de sumar ítems (pregunta 1).

`origen = 'ia'` no se puede insertar con el rol `authenticated` (lo rechaza la política, `42501`): lo crea la Edge Function de C-27. `confianza_ia` no está en los grants del socio.

La copia de una comida o de un día (RN-NU-07) inserta ítems nuevos con `origen = 'copia'`: si tienen alimento o receta, toman los valores **actuales**; si no, copian los valores del original.

### D4. Quién ve y escribe cada cosa

Dos funciones `security definer`, `stable`, `search_path = ''`:

- `privado.puede_ver_nutricion(usuario, gimnasio)`: `usuario = auth.uid()` **y** membresía activa de **socio** en esa cadena **y** `tiene_consentimiento(usuario, gimnasio, 'registro_nutricional')`.
- `privado.puede_escribir_nutricion(usuario, gimnasio)`: lo anterior **y** la cadena activa (`gimnasio_activo`).

| Tabla | Socio titular | Otro socio / otra cadena | Entrenador | Admin de sede / jefe | Superadmin | Profesional | Anónimo |
|---|---|---|---|---|---|---|---|
| `meta_nutricional` | CRUD (origen `calculada` o `manual`) | — | — | — | — | — (F2) | — |
| `alimento` global, `porcion_alimento` global | R | R | R | R | CRUD | R | — |
| `alimento` personal y sus porciones | CRUD (borrado lógico) | — | — | — | — | — (F2) | — |
| `receta`, `ingrediente_receta` | CRUD (borrado lógico de la receta) | — | — | — | — | — (F2) | — |
| `comida_guardada` | CRUD | — | — | — | — | — | — |
| `registro_comida` | CRUD (borrado lógico) | — | — | — | **nunca** | — (F2) | — |
| `item_registro_comida` | CRUD | — | — | **nunca** | **nunca** | — (F2) | — |
| `registro_agua` | CRUD | — | — | — | — | — | — |

- Las tablas hijas (`porcion_alimento`, `ingrediente_receta`, `item_registro_comida`) deciden por su padre, como `ejercicio_de_entrenamiento` en C-14.
- Un socio solo puede usar en un ítem, ingrediente o comida guardada un alimento global o **su** alimento personal de **esa** cadena, no borrado; y en un ítem, solo **su** receta de esa cadena (trigger de validación, `security definer`).
- Grants por columna: `usuario_id` y `gimnasio_id` solo al insertar (con `default auth.uid()` para `usuario_id`); nunca se actualizan. Los totales de la receta, el snapshot calculado, `verificado` (personal) y `editada_por` no están en los grants de update del socio.
- **Borrado lógico**: el titular sigue leyendo sus filas con `borrado_en` (la app las filtra). Si la política de lectura las ocultara, Postgres rechazaría el `update` que las marca como borradas.
- **Socio de dos cadenas**: la RLS decide por cadena (membresía y consentimiento en cada una); que la app de una cadena muestre solo lo suyo es un filtro de la app por `gimnasio_id`, como en entrenamientos.
- **Retiro del consentimiento**: la lectura y la escritura se cortan en la consulta siguiente; los datos quedan. Volver a otorgarlo devuelve el acceso. La exportación de C-25 los lee con una función propia.
- **Cadena suspendida o dada de baja**: el socio lee, no escribe. **Socio dado de baja**: no lee ni escribe (C-25 exporta con su función).
- **Entrenador, admin, jefe, superadmin, profesional**: no hay ninguna política que les dé filas personales de nutrición. Las del profesional y del entrenador quedan en blanco hasta F2 (C-33), y `acceso_profesional.puede_editar_metas` queda como futuro. Las métricas agregadas de uso para el panel (RN-GI-04) llegan por RPC en otro change y nunca por socio.

### D5. Menores y déficit (RN-NU-08)

Trigger `before insert or update of objetivo` en `meta_nutricional`: si `objetivo = 'bajar_grasa'` y la persona es menor de 18 según `perfil_cadena.fecha_nacimiento` de esa cadena, rechaza con `OBJETIVO_NO_PERMITIDO_MENOR`. La autorización del tutor **no** lo habilita. En F1 no existe ninguna habilitación; C-33 suma la del profesional (`acceso_profesional.deficit_habilitado_en`) en esta misma función.

- La edad se calcula a la fecha de la escritura (`current_date`).
- Sin fecha de nacimiento en la cadena: se rechaza "bajar grasa" con `FALTA_FECHA_NACIMIENTO` (pregunta 2).
- `objetivo` es obligatorio en toda meta, también en las manuales, para que el bloqueo no se pueda saltear dejándolo vacío.
- `origen = 'profesional'` no se puede escribir con el rol `authenticated` en F1: lo rechaza la política de la tabla (`42501`).
- Riesgo aceptado: un menor puede cargar a mano una meta baja en kcal con objetivo "mantener". La interfaz de C-22 limita la edición manual; la base no juzga si una cifra es un déficit.

### D6. Totales de la receta (RN-AL-05)

Un trigger `after insert or update or delete` en `ingrediente_receta`, y otro en `receta` al cambiar `porciones`, recalculan `gramos_porcion` y los valores por porción: suma de ingredientes (valores por 100 g × gramos / 100) dividida por `porciones`, redondeada a 1 decimal. Corregir un alimento no recalcula las recetas existentes (se recalculan cuando se edita la receta); C-24 puede decidir otra cosa.

### D7. Comidas guardadas

`items` es un arreglo JSON de 1 a 50 elementos `{ "alimentoId": uuid, "gramos": n }` o `{ "recetaId": uuid, "cantidadPorciones": n }` (opcional `porcionId` con `cantidadPorciones` para alimento). Un trigger valida la forma, los rangos y que cada alimento o receta pueda usarlo el dueño (D4). El esquema Zod equivalente lo suma C-23, que es quien la usa.

### D8. Fecha local

`fecha_local` es el día del socio según su zona horaria (la de la sede o la cadena); la manda el teléfono. La base solo exige que esté entre 2000-01-01 y `current_date + 1` (tolera husos horarios), porque copiar comidas a otro día (RN-NU-07) admite fechas pasadas. `creado_en` guarda el momento real en UTC.

### D9. Seed y tests

- Seed: 6 alimentos globales genéricos con `fuente = 'plataforma'` (por ejemplo, "Arroz blanco cocido", "Pechuga de pollo a la plancha", "Banana", "Leche entera", "Pan francés", "Huevo duro") con porciones caseras. Sin metas ni comidas de socios: el historial de ejemplo de 8 semanas llega con las pantallas.
- pgTAP:
  - `310_nutricion_datos`: checks y enums de cada tabla, ámbitos, snapshot con alimento, porción y receta, snapshot que **no** cambia al corregir el alimento, totales de la receta, ítem sin alimento, `ia` rechazado, comidas guardadas, fecha local.
  - `320_nutricion_permisos`: el titular lee y escribe lo suyo; otro socio de la misma cadena, un socio de otra cadena, entrenador (aun con `compartir_entrenador`), admin de sede, jefe, superadmin, profesional y anónimo ven **0 filas** en cada tabla personal y no pueden escribir; catálogo global legible y solo el superadmin lo escribe; **retiro del consentimiento** corta lectura y escritura y volver a otorgarlo las devuelve; socio con dos cadenas ve solo lo de cada una; cadena suspendida solo lectura; socio dado de baja sin acceso; no puede usar el alimento personal ni la receta de otro; no cambia `usuario_id` ni `gimnasio_id`.
  - `330_metas_nutricionales`: menor con autorización del tutor y consentimiento no puede "bajar grasa" ni al insertar ni al actualizar; sí "mantener"; adulto sí; sin fecha de nacimiento (según pregunta 2); `origen = 'profesional'` rechazado.
  - `001_rls_en_todas_las_tablas` cubre las tablas nuevas sin cambios.

## Preguntas para el usuario — resueltas

Propuesta aprobada por el usuario el 2026-12-05, con las opciones recomendadas:

1. **Carga rápida**: ítem con `origen = 'rapida'`; se quita `registro_comida.carga_rapida_kcal` de la KB.
2. **Menor sin fecha de nacimiento**: se rechaza "bajar grasa" (`FALTA_FECHA_NACIMIENTO`).
3. **Momentos**: enum con los 5 momentos por defecto más `momento_nombre` opcional.
4. **Categorías de alimento**: la lista de D1.

## Risks / Trade-offs

- **Lectura propia bloqueada tras el retiro**: el socio no ve su historial hasta volver a otorgar el consentimiento. Es lo que pide el scope y lo más seguro; la exportación (C-25) sigue disponible.
- **Escritura directa en tablas**: más simple que una RPC, pero cada regla tiene que estar en checks, triggers y grants. Si en F2 llega el modo offline, se agrega una RPC de sincronización como en C-14.
- **Recetas no se recalculan al corregir un alimento**: evita cambios silenciosos; C-24 puede ofrecer "actualizar valores".
- **Datos sensibles sin cifrado por columna** (PA-10 abierta).

## Migration Plan

Una migración `supabase/migrations/20261213120000_nutricion.sql`, solo aditiva (sin datos previos). Rollback: `drop` de las tablas y enums nuevos.

## UI Mockups

- Design system revision: 1
- Decision: no (no UI) (2026-12-05)
