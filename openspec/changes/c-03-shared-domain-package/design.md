# Design

## Context

- `packages/shared` y `packages/ui-tokens` existen desde C-01, vacíos (ver `proposal.md`). Se consumen como TypeScript fuente desde Next (`transpilePackages`) y desde Expo (Metro), y corren en Node para tests y Edge Functions.
- Las reglas vienen de `knowledge-base/05_reglas_de_negocio.md` (RN-EN, RN-PR, RN-NU, RN-AL, RN-EJ). El 2026-11-30 el usuario confirmó:
  - PA-08: sexo "otro" o no informado usa la constante −78.
  - PA-11: el volumen de ejercicios con peso corporal usa el peso del socio; sin peso registrado, la serie se excluye.
  - SU-10 y SU-11 se aceptan como valores por defecto configurables.
- El 2026-11-30 el usuario decidió además que **solo un profesional de la salud** (nutricionista o médico) puede habilitar el déficit calórico a un menor; la autorización del tutor no alcanza. C-03 recibe ese dato como `deficitHabilitadoPorProfesional: boolean`; quién y cómo lo pone en `true` se implementa en C-22 y C-33.
- Reglas duras aplicables:
  - 5: sin `any` y validación con Zod.
  - 6: cálculos en un solo lugar.
  - 7: unidades canónicas kg y m.
  - 8: TDD.
  - 9: tokens.
  - 10: textos en es-AR.

## Goals / Non-Goals

**Goals:**
- Funciones puras, deterministas y sin I/O, que corran igual en Hermes (móvil), en el navegador y en Node/Deno.
- Cobertura de tests de todos los escenarios de las specs, escritos antes que la implementación (TDD).
- Tokens derivados automáticamente del CSS aprobado, sin copiar valores a mano.

**Non-Goals:**
- Esquemas Zod de las **entidades de base de datos** (gimnasio, rutina, entrenamiento, etc.). Cada tabla los obtiene de los tipos generados (`database.types.ts`) en el change que la crea (C-02, C-09, C-12, C-14, C-20…). Definirlos ahora duplicaría migraciones que todavía no existen.
- Récords personales (RN-PR-02): necesitan historial persistido; van en C-17.
- Metas distintas para días de entrenamiento y de descanso (RN-NU-03): es una decisión de UI y datos de C-22. C-03 calcula una meta base.
- Theming en las apps: C-04 consume `@app/ui-tokens`.

## UI Mockups

- Design system revision: 1
- Decision: no (no UI) — 2026-11-30. C-03 expone lógica y tokens; no agrega ni cambia pantallas.

## Decisions

### D1 — Estructura por dominio dentro de `@app/shared`
```
src/
  dominio/            enums con ids estables (snake_case) + etiquetas es-AR
  entrenamiento/      volumen, 1rm, distribucion-muscular, racha
  nutricion/          edad, metabolismo, metas, parametros (valores por defecto SU-10/SU-11)
  validacion/         esquemas Zod (ejercicio, serie, alimento, receta, cuestionario) + advertencia 15 %
  unidades/           conversión y redondeo de presentación
  database.types.ts   (generado, ya existe)
  index.ts            exports públicos
```
Un archivo por concepto y un `*.test.ts` al lado.
- *Alternativa*: un solo `calculos.ts`. Es más difícil de testear y de recorrer.

### D2 — Ids de enums en español `snake_case`, iguales a los de la base
Los valores siguen el modelo de `04_modelo_de_datos.md` (por ejemplo, `peso_reps`, `banda_resistencia`, `bajar_grasa`) para que coincidan con los enums de Postgres que crean C-02 y siguientes (DD-06).
- Se exportan como tuplas `as const` y como `z.enum(...)`, de modo que hay una sola lista por enum.
- Las **etiquetas visibles** viven en `dominio/etiquetas.es-AR.ts`: así ambas apps las comparten y se cumple la regla 10 sin duplicar textos.

### D3 — Errores como resultado, no como excepción
Los cálculos que pueden rechazarse (por ejemplo, el menor sin habilitación) devuelven `{ ok: true, valor } | { ok: false, codigo }`, con códigos en `MAYUSCULAS_SNAKE` (`DEFICIT_NO_HABILITADO_MENOR`).
- Las validaciones de input devuelven el `safeParse` de Zod, con la ruta del campo para que la UI marque el input correcto.
- *Alternativa*: lanzar errores. Obliga a `try/catch` en cada pantalla y se pierde el tipado del error.

### D4 — Redondeo centralizado
Un helper `redondear(valor, decimales)` corrige errores de punto flotante (`Number.EPSILON`).
- Las reglas de redondeo de cada spec (kcal entera, 1RM y presentación con un decimal) se aplican solo en la salida; los cálculos intermedios no se redondean. Así se garantiza la ida y vuelta lb ↔ kg sin pérdida.

### D5 — Racha con `Intl.DateTimeFormat` y zona IANA
La semana local (lunes a domingo) se calcula con `Intl.DateTimeFormat(..., { timeZone })` para obtener la fecha local de cada entrenamiento, sin librerías de fechas. Hermes, los navegadores y Node lo soportan con zonas IANA.
- La fecha "actual" se recibe como parámetro, no se lee del reloj, para que los tests sean deterministas.
- *Alternativa*: `date-fns-tz`. Suma una dependencia para una sola función.

### D6 — Zod 4 como única dependencia nueva de `@app/shared`
Ya es parte del stack (`02_descripcion_general.md`). Se usa la API estándar (`z.object`, `z.enum`, `z.discriminatedUnion` para la serie según el tipo de ejercicio, y `superRefine` para "RPE y RIR excluyentes" y "secundario ≠ primario").

### D7 — Tokens generados desde el CSS con un script propio
`packages/ui-tokens/scripts/generar-tokens.mjs` lee `design-system/tokens.css` y escribe `src/tokens.generated.ts`:
- Parsea el bloque `:root` (tema oscuro) y `:root[data-theme="light"]` (overrides del claro). Ignora `@media` (reduced motion y alto contraste se resuelven en runtime en C-04).
- Resuelve `var(--x)` dentro del mismo tema.
- Convierte:
  - `px` y `rem` (× 16) a números;
  - `rgb(r g b / a)` a `rgba(r, g, b, a)`;
  - `ms` a números.
- Los tamaños `calc(Xrem * var(--text-scale))` se guardan como tamaño base; la escala se aplica con `tamaniosDeTexto(escala)`.
- Las sombras, el foco y los easing quedan como strings.

Un test de Vitest ejecuta el generador en memoria y compara con el archivo commiteado: si difieren, falla con "corré `pnpm --filter @app/ui-tokens generar`" (spec "Una sola fuente de verdad").
- *Alternativa*: Style Dictionary. Exigiría reescribir los tokens en JSON y dejar el CSS aprobado como derivado, lo que cambia la fuente de verdad que el usuario aprobó.

### D8 — Marca del gimnasio y contraste WCAG
`aplicarMarca(tokens, acentoHex)`:
- Valida el hex.
- Deriva `hover` (mezcla con blanco al 20 %) y el acento suave (alfa 0,14).
- Calcula `onAccent` entre `#0e0f11` y `#ffffff` según la luminancia relativa de WCAG 2.x y devuelve el ratio.
- Para `accentText`, en el tema claro oscurece el acento hasta lograr ≥ 4,5:1 sobre la superficie y en el oscuro lo aclara.
- Solo modifica las claves `brand*`.

### D9 — Knowledge base al día
En este change se actualizan:
- RN-EN-07 (fórmula completa de peso corporal, lastre y asistido) y RN-NU-01 (constante −78).
- SU-10 y SU-11 (aceptados como valores por defecto).
- PA-08 y PA-11 (resueltas).

## Risks / Trade-offs

- **[Parser de CSS propio]** Puede romperse con sintaxis que hoy no se usa en `tokens.css`. → El parser falla con un error explícito ante una declaración que no sabe convertir, nunca en silencio. El test de sincronía lo detecta en CI.
- **[`Intl` con zonas horarias en Hermes]** Una build de Hermes sin datos completos de `Intl` daría fechas en UTC. → Test unitario del borde domingo/lunes en Node. C-04 agrega un chequeo en el dispositivo. Si Hermes falla, se cambia a un polyfill sin tocar la API.
- **[Parámetros nutricionales no validados por un profesional]** (PA-07) → Viven en un único archivo y la meta siempre se puede editar a mano. Se documenta en la KB.
- **[Etiquetas de enums en `@app/shared`]** Mezclan dominio con textos. → Están aisladas en un archivo `es-AR`; si más adelante hay otro idioma, se agrega otro diccionario sin tocar los ids.

## Migration Plan

No hay datos ni pantallas que migrar. Se revierte borrando la rama.

## Open Questions

(ninguna que cambie specs, enfoque o tareas)
