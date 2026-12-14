# Design

## Context

Ver `proposal.md`. Datos que condicionan el enfoque:

- `registro_comida` ya tiene `hora_local` y `nota` (≤ 500), con grant de `update` y RLS por titular y consentimiento. Nada las escribe hoy.
- `foto_comida.registro_id` es único cuando no es nulo: una foto por comida.
- `useUrlDeFoto` (C-29) firma por 600 s con `staleTime` de 8 minutos.
- El trigger de C-53 marca `borrado_en` cuando una comida se queda sin ítems.

## Goals / Non-Goals

**Goals:** leer solo lo que se ve, sin migración y con las piezas de C-23, C-29 y C-53.

**Non-Goals:** caché sin conexión, miniaturas en el servidor, edición de ítems (sigue en el diario).

## Decisions

**D1. Consulta directa con RLS, sin RPC.** `registro_comida` con sus ítems y su foto embebidos, `borrado_en is null`, filtro por titular y cadena, orden `fecha_local desc, momento asc, id`. Una RPC sumaría una migración sin dar nada: la RLS ya limita todo. Los totales los suma la función de `packages/shared` que usa el diario; no se repite la cuenta.

**D2. Páginas de 30 comidas con `useInfiniteQuery`.** El agrupado por día se hace en el teléfono sobre todas las páginas juntas, así un día partido entre dos páginas queda en un solo grupo. Se usa `range` (offset); si se agrega una comida con la lista abierta, se invalidan las páginas, y la unión descarta ids repetidos. Alternativa: cursor por fecha y momento, más complejo de lo que esta lista necesita.

**D3. Filtros en la consulta, no en el teléfono.** Fecha y momento van a la consulta y a la clave de caché. Los rangos rápidos y la validación del rango viven en `packages/shared`. El rango se escribe en dos campos `dd/mm/aaaa` con la máscara que ya existe; el calendario de C-18 solo deja tocar días entrenados y habría que rehacerlo.

**D4. Hora.** `hora_local`; si no, la hora de `creado_en` en la zona del teléfono cuando su día local coincide con `fecha_local`; si no, nada. No se completa `hora_local` en la base: no sabemos si la hora de carga es la de la comida. El detalle aclara "hora de carga" cuando es la calculada.

**D5. Hora y nota se editan en el detalle.** Una hoja con los dos campos y un `update` de `hora_local` y `nota` (vacío guarda `null`). Alternativa descartada: pedirlas al agregar, porque suma pasos a una carga frecuente.

**D6. Borrar la foto: primero el archivo, después la fila.** La política de Storage necesita la fila para dejar ver y borrar el archivo. Si falla el segundo paso, la comida muestra el ícono y se puede reintentar. Borrar la fila borra sus análisis, pero no la cuota ni el gasto (migraciones `20270106120000` y `20270107120000`).

**D7. Fotos.** Las URLs de cada página se firman juntas con `createSignedUrls`, con la constante compartida de 600 s y renovación a los 8 minutos o al volver a primer plano. `expo-image` usa la ruta como clave de caché solo en memoria (`cachePolicy="memory"`), para no dejar fotos sensibles en el disco. Si la imagen falla, se pide una URL nueva una sola vez y después queda el ícono.

**D8. Grilla de 2 columnas** con `SectionList` y filas de a dos; con texto muy grande o pantallas angostas pasa a 1. El filtro de comida elegido se desplaza hasta quedar a la vista. Sin animaciones de entrada: es una lista que se recorre seguido.

## Risks / Trade-offs

- [Fotos de hasta 1024 px en una grilla chica gastan datos] → solo se montan las visibles; miniaturas si se nota en la prueba del teléfono.
- [Muchas comidas sin foto hacen una grilla de íconos] → el lugar sin foto es más bajo que una foto y deja más lugar a los alimentos.
- [La hora de carga puede no ser la de la comida] → se aclara en el detalle y se puede corregir.
- [Al borrar todos los ítems de una comida, su foto queda guardada y fuera de la app: la limpieza diaria solo mira fotos sin comida] → viene de C-27 y no lo arregla este change; va aparte porque cambia la base.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-14)
- Mockups: `mockups/`
- Approval: approved (2026-12-14, by user)
- Preview: rendered (2026-12-14, `mockups/previews/`)
- Visual verify: differences (2026-12-14, capturas en `mockups/verify/`). Todas menores: el texto de borrar la foto dice "La comida queda…" y no "El almuerzo queda…" (evita concordar el género de cada comida); los gramos del detalle van como "42 g"; en 1440 px la app web estira el contenido a todo el ancho, como el resto de las pantallas. Sin revisar en navegador: vacío (10), sin conexión (11), foto que no carga (13) y texto muy grande; los tres primeros tienen test de pantalla o de componente.
