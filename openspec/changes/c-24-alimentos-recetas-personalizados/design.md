# Design

## Context

- **C-20** dejó:
  - `alimento` con ámbito `personal` (dueño, cadena, fuente `usuario`, sin verificar, baja lógica) y valores por 100 g con límites (kcal ≤ 900, macros ≤ 100 g);
  - `porcion_alimento` con los permisos de su alimento;
  - `receta` e `ingrediente_receta` (hasta 50 ingredientes, 1 a 100 porciones), con totales por porción que mantiene la base (`privado.calcular_totales_receta`) cuando cambian los ingredientes o las porciones;
  - `privado.alimento_permitido` y `privado.receta_permitida`;
  - el trigger de snapshot del ítem, que ya calcula una receta: cantidad × valores por porción.
- **C-20** no recalcula una receta cuando cambian los valores de un alimento que la compone.
- **C-23** dejó el diario, `buscar_alimentos` (ya incluye los personales propios), `alimentos_recientes` y `agregar_a_comida` (alimento o carga rápida).
- `@app/shared` ya tiene `alimentoPersonalizadoSchema` y `advertenciaKcalMacros` (RN-AL-03, RN-AL-04).
- La nutrición es solo con conexión en F1 (PA-06).

Decisiones del usuario (2026-12-07): 1a, 2a, 3a y 4a de la propuesta. Governance **MEDIO**. Visual: mockup antes de implementar.

## Goals / Non-Goals

**Goals**
- Crear, editar y dar de baja alimentos y recetas propios desde la app.
- Usar las recetas en el diario como cualquier alimento.
- Que una receta siempre refleje los valores actuales de sus alimentos.

**Non-Goals**
- Código de barras y Open Food Facts (C-45).
- Favoritos y comidas guardadas (C-53).
- Recetas en "Recientes", varias porciones por alimento propio, compartir recetas, fotos.
- Uso sin conexión (PA-06).

## Decisions

### D1 — Alimento propio por porción de referencia
- El formulario pide los valores de **una porción** (nombre, gramos y valores), como la etiqueta. Por defecto "100 g".
- La app convierte a 100 g con `valoresPor100g(porcion)` de `@app/shared` (regla dura 6) y manda los valores por 100 g. La base no repite la conversión: guarda lo que llega y valida los límites de C-20.
- Límites que el formulario explica antes de mandar: los que surgen de los checks (por ejemplo, 90 kcal en una porción de 10 g son 900 kcal por 100 g, el máximo).
- **RPC `guardar_alimento_personal(p_gimnasio, p_alimento jsonb)`**, `security invoker`:
  - `p_alimento`: `{ id?, nombre, marca?, kcal100g, proteinas100g, carbohidratos100g, grasas100g, fibra100g?, azucares100g?, sodioMg100g?, porcion: { nombre, gramos } }`;
  - sin `id`, crea el alimento (ámbito personal, fuente `usuario`) y su porción; con `id`, edita el alimento y reemplaza su porción de referencia;
  - una transacción; devuelve el id.
- Cada alimento propio tiene **una** porción de referencia en C-24.
- El aviso del 15 % (RN-AL-04) se calcula sobre la porción con `advertenciaKcalMacros`: avisa y deja guardar.
- **Baja**: `borrado_en` directo sobre la tabla (C-20 lo permite al dueño). No aparece más en la búsqueda ni se puede sumar a recetas nuevas; las recetas que ya lo tienen lo conservan.

### D2 — Recetas en una operación
- **RPC `guardar_receta(p_gimnasio, p_receta jsonb)`**, `security invoker`:
  - `p_receta`: `{ id?, nombre, porciones, ingredientes: [{ alimentoId, gramos }] }`, de 1 a 50 ingredientes;
  - sin `id` crea la receta; con `id` la edita y reemplaza los ingredientes;
  - una transacción; los totales por porción los calcula el trigger de C-20; devuelve la receta.
- Ingredientes: alimentos globales o propios no dados de baja (`alimento_permitido` de C-20). Al editar, un ingrediente ya dado de baja puede quedar, pero no se puede agregar uno dado de baja.
- **Baja**: `borrado_en` directo. Los ítems del diario conservan su snapshot.
- **Vista previa** del editor: `totalesDeReceta(ingredientes, porciones)` en `@app/shared`, el mismo cálculo que el trigger, con test de paridad. Lo guardado es siempre el valor de la base.

### D3 — Recetas al día con sus alimentos
- Trigger `after update of kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g on alimento`: recalcula las recetas no borradas que usan ese alimento, con el mismo cálculo de C-20.
- Los ítems del diario ya guardados no cambian (snapshot, RN-NU-06).
- Vale también para los alimentos globales que corrige el superadmin o la importación de C-21.

### D4 — Recetas en el diario
- **RPC `buscar_recetas(p_gimnasio, p_texto, p_limite default 20)`**, `security invoker`, `stable`: recetas no borradas del socio en esa cadena; con texto vacío devuelve todas por nombre; con texto, coincidencia sin acentos (contiene o similitud ≥ 0,3).
- `agregar_a_comida` acepta además `{ recetaId, cantidadPorciones }`. El snapshot lo calcula el trigger de C-20.
- En "Agregar":
  - con texto, los resultados muestran primero "Tus recetas" y después los alimentos;
  - sin texto, arriba de los recientes, "Crear alimento" y "Crear receta".
- **Detalle de receta**: porciones de a ½ y vista previa (`vistaPreviaReceta`, mismo redondeo que el trigger). La misma pantalla edita un ítem de receta del diario (solo la cantidad).

### D5 — Pantallas
- **Nutrición**: enlace "Mis alimentos y recetas" debajo del diario.
- **Mis alimentos y recetas**: dos secciones (recetas y alimentos) con sus valores, vacías con explicación, y botones de crear.
- **Formulario de alimento**: nombre, marca, porción de referencia (nombre y gramos), kcal y macros, opcionales plegados, aviso del 15 %, "Guardar" y "Dar de baja" al editar.
- **Formulario de receta**: nombre, porciones (de 1 a 100), lista de ingredientes con gramos editables y quitar, "Agregar ingrediente" (buscador de alimentos que vuelve con gramos), valores por porción a la vista, "Guardar" y "Dar de baja".
- Creado desde "Agregar", al guardar vuelve al detalle para sumarlo a la comida.

### D6 — Sin conexión y errores
- Igual que C-23: aviso, guardar deshabilitado, lo tipeado se conserva. Errores de la base en español.

## Risks / Trade-offs

- **Recalcular recetas al editar un alimento global** recorre las recetas que lo usan. Con pocas recetas por alimento está bien; la importación de C-21 actualiza en lotes de 500 y ahora dispara recálculos (lo cubre un test).
- **Conversión solo en la app**: un cliente con otra conversión guardaría valores distintos, pero son datos del propio socio y la base valida los rangos.
- **Paridad de la vista previa de recetas**: test con casos fijos contra el trigger; el valor guardado es siempre el de la base.

## Migration Plan

1. Tests pgTAP en rojo; migración hasta verde; tipos.
2. `@app/shared`: `valoresPor100g`, `totalesDeReceta` y `vistaPreviaReceta` con TDD y paridad.
3. Mockup aprobado.
4. App: servicio, estado y pantallas; tests de pantalla por escenario.
5. Verificación contra Supabase local y comparación con el mockup.
6. `CHANGES.md` y KB.

**Rollback**: revertir la rama. La migración agrega funciones y un trigger, y reemplaza `agregar_a_comida` con una versión compatible.

## Open Questions

Ninguna de producto: el usuario decidió el alcance el 2026-12-07.

## UI Mockups

- Design system revision: 1
- Decision: yes — 2026-12-07 (política `system-and-mockups`; pantallas nuevas)
- Mockups: `openspec/changes/c-24-alimentos-recetas-personalizados/mockups/` (12 pantallas, ver `mockups/README.md`)
- Approval: approved (2026-12-07, by user)
- Preview: rendered (2026-12-07, `mockups/previews/desktop-1440-oscuro-norte.png`, `desktop-1440-claro-sur.png`, `mobile-390-viewport.png`)
- Visual verify: differences (2026-12-07, `mockups/verify/`, 390 × 844 tema oscuro Cadena Norte, app web contra Supabase local): estructura, textos, cálculos y estados coinciden con las pantallas 1–5, 7, 9–11. Diferencias menores: (1) los botones de Agregar y de las secciones vacías no llevan ícono; (2) "Volver" es solo la flecha, como en C-23; (3) en el editor de receta "Dar de baja" va en el pie; (4) el campo se llama "Nombre de la porción". Corregido en la verificación: una porción cuyo nombre ya trae número ("1 unidad", "100 g") se mostraba "1 1 unidad". Sin verificar en el navegador: 6 (fuera de límites), 8 con la hoja abierta, 12 (sin conexión), tema claro y Cadena Sur; los cubren los tests de pantalla.
