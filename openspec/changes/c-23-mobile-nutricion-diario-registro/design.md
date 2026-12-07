# Design

## Context

- **C-20** dejó `registro_comida` (fecha local, momento, nombre de momento opcional, borrado lógico), `item_registro_comida` (alimento, receta o nada; porción y cantidad o gramos; snapshot de nombre, kcal y macros que calcula un trigger, también al actualizar) y `registro_agua` (ml por toma). Permisos: solo el titular, en su cadena, con el consentimiento `registro_nutricional` vigente. Los ítems se pueden borrar; las comidas se borran lógicamente.
- **C-21** cargó 612 alimentos globales con sinónimos y porciones, e índices trigram sobre el nombre y los sinónimos normalizados.
- **C-22** dejó la tarjeta "Metas de hoy", `metaDelDia(metas, fecha, huboEntreno)` en `@app/shared` y la detección de entrenamiento del día.
- La nutrición es solo con conexión en F1 (PA-06). La app ya usa TanStack Query.

Decisiones del usuario: C-23 es el diario del día; favoritos, comidas guardadas, copias e historial van a C-53; momentos fijos; agua incluida. Governance **MEDIO**. Visual: mockup antes de implementar.

## Goals / Non-Goals

**Goals**
- Registrar en segundos lo que se comió, por búsqueda o carga rápida, y ver cuánto falta para la meta del día.
- Corregir y borrar lo cargado.
- Registrar el agua.

**Non-Goals**
- Favoritos, comidas guardadas, copiar comida o día, historial semanal y mensual (C-53).
- Alimentos y recetas propios (C-24). Las recetas propias se muestran en la búsqueda solo cuando existan.
- Foto con IA (C-27 a C-29). Renombrar o agregar momentos.
- Uso sin conexión (PA-06).

## Decisions

### D1 — Una comida por día y momento, creada al agregar el primer ítem
- La comida (`registro_comida`) de un día y momento se crea con el primer ítem. **RPC `agregar_a_comida(p_gimnasio, p_fecha, p_momento, p_item jsonb)`**, `security invoker` (la RLS de C-20 decide): busca la comida no borrada de ese día y momento, la crea si no existe y agrega el ítem, en una transacción. Devuelve el ítem guardado con su snapshot. Evita dos comidas iguales por toques rápidos o dos teléfonos.
- `p_item`: `{ alimentoId, porcionId?, cantidadPorciones? }`, `{ alimentoId, gramos }` o `{ nombre, kcal, proteinas?, carbohidratos?, grasas? }` (carga rápida). El snapshot lo sigue calculando el trigger de C-20; el origen es `manual` o `rapida`.
- Editar (cantidad, porción o gramos) y borrar ítems se hace directo sobre la tabla, con los permisos de C-20. Una comida que queda sin ítems no se muestra.

### D2 — Búsqueda en la base
- **RPC `buscar_alimentos(p_gimnasio, p_texto, p_limite default 30)`**, `security invoker`, `stable`:
  - alimentos globales no borrados y personales propios en esa cadena;
  - coincidencia por nombre o sinónimo normalizados (sin acentos ni mayúsculas): contiene el texto, o similitud trigram ≥ 0,3;
  - orden: empieza con el texto, después mayor similitud, después nombre más corto;
  - devuelve id, nombre, marca, categoría, valores por 100 g, fuente y porciones (json).
- Texto de 2 a 60 caracteres; con menos, la app no busca y muestra los recientes.

### D3 — Recientes
- **RPC `alimentos_recientes(p_gimnasio, p_limite default 10)`**: alimentos de los ítems no borrados del socio en esa cadena, ordenados por el último uso, con la última porción y cantidad o gramos usados, para agregar de nuevo con un toque.

### D4 — Totales y progreso en `@app/shared`
- `totalesDelDia(items)` → kcal, proteínas, carbohidratos y grasas, y subtotales por momento.
- `progresoContraMeta(totales, meta)` → consumido, restante (puede ser negativo: "te pasaste por X") y porcentaje por macro, sin topear.
- `vistaPreviaItem(alimento, cantidad)` → valores de una porción o de unos gramos antes de guardar. **Mismo cálculo que el trigger de C-20**, con un test de paridad contra casos fijos.
- La meta del día sale de `metaDelDia` de C-22, con el entrenamiento de esa fecha.

### D5 — Pantallas
- **Nutrición**: debajo de "Metas de hoy", el selector de día (‹ hoy ›), el resumen (kcal restantes, barras P/C/G), los 5 momentos con sus ítems y "Agregar", y el agua.
- **Agregar** (pantalla completa por momento): buscador con recientes, resultados con kcal por porción, y "Carga rápida".
- **Detalle del alimento**: porciones caseras o gramos, cantidad, vista previa, "Agregar a <momento>". La misma pantalla sirve para editar un ítem.
- **Carga rápida**: nombre y kcal obligatorios; macros opcionales.
- Tocar un ítem lo edita; deslizar o el botón de borrar lo quita, con deshacer de 5 segundos.

### D6 — Agua
- Vasos de 250 ml: "+" agrega una toma de 250 ml; "−" borra la última toma de ese día. Muestra el total y la meta de agua si la hay.

### D7 — Días
- Por defecto, hoy en la zona horaria del teléfono. Se puede ir hacia atrás sin límite práctico y hacia adelante hasta hoy. Un día pasado se edita igual que hoy.

### D8 — Sin conexión y errores
- Sin conexión: aviso fijo en la pestaña; "Agregar" y "Guardar" deshabilitados; lo tipeado en el formulario se conserva. Error de la base: mensaje en español y el formulario intacto.

## Risks / Trade-offs

- **Comidas vacías**: borrar el último ítem deja la comida sin ítems; no se muestra. C-53 puede limpiarlas.
- **Búsqueda**: con ~600 alimentos, Postgres puede recorrer la tabla entera; está bien hoy. Los índices de C-21 sirven cuando crezca.
- **Paridad del cálculo**: la vista previa y el trigger podrían divergir. Mitigación: test con casos fijos y el valor guardado siempre es el de la base.

## Migration Plan

1. Tests pgTAP en rojo de las tres funciones; migración hasta verde; tipos.
2. `@app/shared`: totales, progreso y vista previa con TDD.
3. Mockup aprobado.
4. App: servicio, estado y pantallas; tests de pantalla por escenario.
5. Verificación contra Supabase local y comparación con el mockup.
6. `CHANGES.md` (C-23 y C-53 nuevo) y KB.

**Rollback**: revertir la rama; la migración solo agrega funciones.

## Open Questions

Ninguna de producto: las decisiones de alcance las tomó el usuario el 2026-12-07.

## UI Mockups

- Design system revision: 1
- Decision: yes — 2026-12-07 (política `system-and-mockups`; pantallas nuevas)
- Mockups: `openspec/changes/c-23-mobile-nutricion-diario-registro/mockups/` (`index.html`, 11 pantallas)
- Plan (proposal, design y specs): approved (2026-12-07, by user)
- Approval: approved (2026-12-07, by user)
- Preview: rendered (2026-12-07, `mockups/previews/` a 1440 oscuro y claro y 390)
- Visual verify: differences (2026-12-07, `mockups/verify/`, app web contra Supabase local con el catálogo de C-21). Pantallas revisadas: diario de hoy, diario abajo con agua, agregar con recientes, detalle por porción, editar ítem, aviso de deshacer, carga rápida (390) y diario (1440). No revisadas en captura: resultados de búsqueda, detalle por gramos, otro día y sin conexión (cubiertas por los tests de pantalla). Ninguna bloqueante; menores:
  - El "+" de recientes y los botones del agua son íconos sin el círculo relleno o con borde del mockup.
  - "Carga rápida de calorías" no lleva el ícono de rayo.
  - "Borrar" en Editar usa el color de acento, no el de peligro.
  - La cantidad no se pluraliza ("2 unidad"; el mockup dice "2 porciones").
  - La fecha lleva coma ("Lunes, 7 de diciembre"), como en Inicio.
  - Debajo del resumen sigue la explicación del tipo de día de C-22, que el mockup no muestra.
  - En 1440 el diario ocupa todo el ancho, como las otras pestañas.
- Pantallas: Nutrición con el diario (con y sin comidas, otro día, sin conexión), Agregar (recientes y resultados), Detalle del alimento (porción y gramos), Carga rápida, Editar ítem y deshacer el borrado, Agua.
