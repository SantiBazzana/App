# Design

## Context

- **C-20:** dejó las tablas de nutrición con RLS: `registro_comida`, `item_registro_comida`, `comida_guardada` y `meta_nutricional`.
  - El trigger `calcular_item_comida` recalcula el snapshot de los ítems con alimento o receta y rechaza un alimento o receta dados de baja (`ALIMENTO_NO_PERMITIDO`, `RECETA_NO_PERMITIDA`).
  - Los ítems sin alimento ni receta conservan el nombre y las kcal que reciben.
- **`comida_guardada.items`:** acepta tres formas:
  - `{alimentoId, gramos}`;
  - `{alimentoId, porcionId, cantidadPorciones}`;
  - `{recetaId, cantidadPorciones}`.

  Lo valida el trigger `validar_comida_guardada`. Nada la usa todavía.
- **C-23 y C-24:** dejaron el diario.
  - `agregar_a_comida` crea la comida del momento si no existe, con un lock por socio, cadena, fecha y momento.
  - Recientes, búsqueda, recetas, editar y borrar con deshacer de 5 s. El borrado real ocurre cuando vence el deshacer.
- **Meta del día:** `metaDelDia(metas, fecha, huboEntreno)` en `packages/shared` elige la meta de entreno o de descanso.
- **Gráficos:** C-18 dejó `GraficoBarras` (react-native-svg) en `componentes/progreso/Graficos.tsx`.
- **C-25:** el pgTAP de cobertura exige que toda tabla con datos de una persona entre en exportar y borrar.

## Goals / Non-Goals

**Goals:**
- favoritos y comidas guardadas que se cargan con un toque;
- copiar un momento o un día;
- historial semanal y mensual;
- que no queden comidas sin ítems.

**Non-Goals:**
- un editor de comidas guardadas desde cero;
- copiar a fechas futuras;
- historial de agua;
- gráficos de macros por día;
- nada de esto en el panel web (regla dura 4).

## Decisions

### D1. Favoritos: tabla `favorito_nutricion`
- **Columnas:** `id`, `usuario_id` (default `auth.uid()`), `gimnasio_id`, `alimento_id` o `receta_id` (exactamente uno, por check), `creado_en`.
- **Índices únicos parciales:** `(usuario_id, gimnasio_id, alimento_id)` y `(usuario_id, gimnasio_id, receta_id)`.
- **RLS:** `select`, `insert` y `delete` solo sobre lo propio en una cadena de la que es socio, con el mismo criterio que `comida_guardada`. Sin `update`.
- **Validación:** un trigger exige `alimento_permitido` o `receta_permitida` al insertar.
- **Lectura:** RPC `favoritos_nutricion(p_gimnasio)` (`security invoker`). Devuelve los favoritos sin los dados de baja, en la misma forma que `alimentos_recientes` y `buscar_recetas`: id, tipo, nombre, valores por 100 g o por porción, y porciones.
- **App:** marcar es `insert` y desmarcar es `delete` directos con supabase-js. Un `insert` repetido no falla: la app toma el error `23505` del índice único como marcado (no hay `upsert` porque la tabla no da permiso de `update`).

### D2. Comidas guardadas
- **Ítems de carga rápida:** `validar_comida_guardada` acepta una cuarta forma, `{nombre, kcal, proteinas, carbohidratos, grasas}`. Los números van de 0 al máximo del ítem del diario y el nombre tiene de 1 a 120 caracteres.
- **`guardar_comida(p_gimnasio, p_fecha, p_momento, p_nombre)` → `comida_guardada`:**
  - arma `items` con los ítems de esa comida;
  - con porción usa `{alimentoId, porcionId, cantidadPorciones}`, sin porción usa `{alimentoId, gramos}`;
  - las recetas usan `{recetaId, cantidadPorciones}` y la carga rápida usa sus valores;
  - un ítem `ia` sin alimento se guarda como carga rápida;
  - sin ítems devuelve `DATOS_INVALIDOS`.
- **`cargar_comida_guardada(p_gimnasio, p_comida, p_fecha, p_momento)` → `{agregados, omitidos: [nombre]}`:**
  - inserta cada ítem en la comida del destino (con el mismo lock que `agregar_a_comida`), con origen `copia`;
  - los ítems de alimento o receta que ya no están permitidos se omiten;
  - el nombre del omitido es el del alimento o la receta, aunque estén dados de baja.
- **`comidas_guardadas(p_gimnasio)`:** lista para Agregar con `id`, `nombre`, cantidad de ítems, kcal con los valores actuales y los nombres de los ítems.
- **Renombrar y borrar:** `update (nombre)` y `delete` directos, con los permisos que ya dio C-20.

### D3. Copias
- **Funciones:**
  - `copiar_comida(p_gimnasio, p_desde_fecha, p_desde_momento, p_hasta_fecha, p_hasta_momento)`;
  - `copiar_dia(p_gimnasio, p_desde, p_hasta)`, que copia cada momento al mismo momento.
  - Las dos devuelven `{agregados, omitidos: [nombre]}`, la misma forma que `cargar_comida_guardada`.
- **Implementación:** las dos usan `privado.copiar_items(origen registro, destino fecha y momento)`.
  - Los ítems con alimento o receta copian `alimento_id`, `receta_id`, `porcion_id`, `cantidad_porciones` y `gramos`. El trigger recalcula el snapshot (snapshot nuevo, RN-NU-06).
  - La carga rápida y los ítems `ia` sin alimento copian nombre y valores.
  - Todo con origen `copia`.
  - Antes de insertar se revisa `alimento_permitido` o `receta_permitida`: si no está permitido, el ítem va a `omitidos`. No se dejan fallar ítems sueltos adentro de la transacción.
- **Destino:** la fecha va hasta hoy en la zona del teléfono (la app no ofrece otra). La base conserva su check de "hasta mañana" (C-20).
- **Mismo origen y destino:** se permite y duplica los ítems, igual que cargarlos dos veces.
- **Origen sin ítems:** `DATOS_INVALIDOS`.
- **Permisos:** las cuatro RPC de D2 y D3 son `security invoker` con filtros por `auth.uid()` y cadena, y tienen `execute` solo para `authenticated`.

### D4. Comidas sin ítems
- **Trigger** `after delete on item_registro_comida`, `for each row`: si la comida se quedó sin ítems, se le pone `borrado_en = now()`. Corre como `security definer`, con la misma comprobación de dueño que hoy usa el delete.
- **Comida reusada:** `agregar_a_comida` y las copias ya buscan una comida no borrada, así que el próximo ítem crea una nueva.
- **Migración:** marca como borradas las comidas no borradas que ya no tienen ítems.
- **Deshacer:** el de 5 s no cambia, porque el borrado real ocurre cuando vence.

### D5. Historial
- **`dias_nutricion(p_gimnasio, p_desde date, p_hasta date)`** (`security invoker`): devuelve `fecha_local`, `kcal`, `proteinas_g`, `carbohidratos_g` y `grasas_g` sumados por día. Solo trae los días con ítems, de comidas no borradas. El rango es de 62 días como máximo.
- **Días con entreno:** salen de `entrenamientos_para_progreso` (C-18), con la fecha local del teléfono (`fechaLocal`).
- **`resumenHistorialNutricion` en `packages/shared` (`nutricion/historial.ts`)**, con los días, las metas, los días con entreno, el período y hoy:
  - una fila por día del período hasta hoy, con kcal, meta (`metaDelDia`) y si tuvo registro;
  - promedios de kcal, proteínas, carbohidratos, grasas y meta sobre los días con registro;
  - `diasConRegistro` y `diasTranscurridos`.
  - Función pura, con tests (regla dura 6).
- **Períodos:**
  - semana de lunes a domingo, como la racha de C-17;
  - mes calendario;
  - funciones `semanaDe(fecha)` y `mesDe(fecha)` en el mismo módulo.

### D6. Pantallas
- **Agregar:**
  - sin texto de búsqueda, las secciones son Favoritos, Comidas guardadas y Recientes;
  - tocar una comida guardada la carga y vuelve al diario con un aviso, incluidos los omitidos;
  - el botón "+" de una comida guardada la carga; tocar la fila abre una hoja con sus ítems, "Cambiar el nombre" y "Borrar" (más fácil de descubrir que mantener apretado).
- **Detalle del alimento y de la receta:** estrella en el encabezado, con su etiqueta accesible ("Marcar como favorito" o "Quitar de favoritos").
- **Diario:**
  - cada momento con ítems suma un botón "Más" con "Guardar como comida" y "Copiar a…";
  - debajo del selector de día, "Copiar día", desactivado si el día está vacío;
  - "Copiar a…" abre una hoja con la fecha (hoy, ayer u otra hasta hoy, con el `SelectorDia`) y, para una comida, el momento;
  - el resultado se muestra en un aviso abajo, en el mismo lugar que deshacer, con "Listo" y los omitidos.
  - "Guardar como comida" es una hoja con el nombre (sugerido: "{Momento} de siempre") y los ítems.
- **Historial (`/nutricion/historial`):** se entra desde una fila de Nutrición, junto a "Mis alimentos y recetas".
  - Arriba, Semana o Mes (`SelectorSegmentado`) y la navegación ‹ ›.
  - Barras de kcal por día con la meta de cada día como una marca (`GraficoHistorial`, nuevo: `GraficoBarras` no tiene meta por barra).
  - El resumen de promedios y "N de M días con registro".
  - La lista de días, que abre el diario de cada uno: `/(tabs)/nutricion` con `fecha`. La pestaña lee ese parámetro.
- **Sin conexión:** se usa `useHayRed`, como en el diario.
- **Textos:** todo en `es-AR` (regla dura 10).

### D7. Datos del titular (C-25)
- `exportar-mis-datos` suma `favoritos_nutricion`.
- `borrar-mi-cuenta` borra `favorito_nutricion` de la cadena.
- El pgTAP de cobertura (`400_datos_del_titular`) cuenta la tabla nueva.

### D8. Tests
- **pgTAP** (`430_favoritos_copias_historial.test.sql`):
  - RLS de `favorito_nutricion` entre socios, entre cadenas y entre roles;
  - favorito de un alimento ajeno, rechazado;
  - guardar y cargar una comida guardada, con un alimento dado de baja;
  - la carga rápida en una comida guardada;
  - copiar una comida con snapshot nuevo, y copiar un día;
  - ítems omitidos;
  - la comida vacía queda borrada, y la migración limpia;
  - `dias_nutricion` con los totales y el rango;
  - anónimo sin acceso.
- **Vitest en shared:** `resumenHistorialNutricion` con días sin registro, meta según entreno, semana en curso, mes y período vacío; también `semanaDe` y `mesDe`.
- **Jest con RNTL:** un test por escenario de las tres specs, con la RPC reemplazada por dobles.

## Risks / Trade-offs

- **Ítems que no son del socio:** las copias y las cargas leen ítems del socio y escriben ítems nuevos. Un error en el filtro copiaría ítems de otro. Por eso cada RPC filtra por `auth.uid()` además de la RLS, y el pgTAP lo prueba.
- **Historial sin tiempo real:** las kcal por día se suman al vuelo. Con el índice `registro_comida_usuario_idx` y como mucho 62 días, alcanza para F1.
- **Fecha del entreno:** el día de entreno se calcula en el teléfono con su zona horaria. Un socio que viaja puede ver un día corrido, igual que en la racha de C-17.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-08)
- Mockups: `openspec/changes/c-53-nutricion-favoritos-copias-historial/mockups/`
- Approval: approved (2026-12-08, by user)
- Preview: rendered (2026-12-08, `mockups/previews/desktop-1440.png`, `mobile-390.png`, `desktop-1440-claro-sur.png`)
- Visual verify: passed (2026-12-09, `mockups/verify/`; dos diferencias menores anotadas en `mockups/README.md`)
