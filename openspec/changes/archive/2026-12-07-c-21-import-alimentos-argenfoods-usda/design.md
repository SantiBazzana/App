# Design

## Context

C-20 creó `alimento` y `porcion_alimento`: valores por 100 g, `fuente` (`argenfoods | usda | open_food_facts | usuario | plataforma`), `fuente_ref`, índice único parcial `(fuente, fuente_ref) where fuente_ref is not null` y la decisión de que el importador corre con la service role. `item_registro_comida.porcion_id` referencia a las porciones, así que una porción usada no se puede borrar. El seed trae 6 alimentos "plataforma" sin `fuente_ref`.

Fuentes consultadas el 2026-12-07:
- **USDA FoodData Central**: descargas CSV de Foundation Foods (octubre 2026, ~4 MB comprimido) y SR Legacy (abril 2018, final, ~7 MB comprimido). Nombres en inglés; Foundation trae casi solo medidas de 100 g. Las páginas no muestran la licencia explícita.
- **ARGENFOODS (UNLu)**: el sitio no responde (certificado inválido) y el usuario no puede conseguir la tabla. Queda fuera de C-21 (PA-16 sigue abierta).

Decisiones del usuario: USDA elegido, comidas típicas calculadas desde recetas publicadas en internet (ajuste del 2026-12-07), sin ARGENFOODS. Governance **MEDIO**. Plan aprobado (2026-12-07, by user) con ese ajuste.

## Goals / Non-Goals

**Goals**
- 400 a 600 alimentos comunes en español rioplatense, con porciones caseras y sinónimos, trazables a USDA.
- 40 a 60 comidas típicas argentinas con valores calculados desde los ingredientes de recetas publicadas.
- Carga reproducible e idempotente en cualquier base, local o de producción.

**Non-Goals**
- Búsqueda en la app (C-23), código de barras y Open Food Facts.
- Importar USDA completo o los alimentos de marca (Branded).
- ARGENFOODS: sin tabla disponible; si aparece, se suma en un change propio.

## Decisions

### D1 — Dos pasos para USDA: preparar (local) y cargar (cualquier base)
- **Lista elegida** `data/alimentos/usda/catalogo.csv`, escrita a mano: `fdc_id`, `nombre`, `categoria`, `sinonimos` (separados por `|`), `porciones` (`taza:160|plato:250`). Es la parte "nuestra": nombres, porciones y sinónimos.
- **Preparar** (`pnpm tools:importar-alimentos preparar-usda --dir <descarga>`): lee de la descarga oficial `food.csv`, `nutrient.csv` y `food_nutrient.csv`, toma kcal, proteínas, carbohidratos por diferencia, grasas, fibra, azúcares y sodio de cada `fdc_id` de la lista y escribe `data/alimentos/usda/valores.json` (versionado, ordenado por `fdc_id`). Los ids de nutrientes se leen de `nutrient.csv` por nombre y unidad, no se asumen.
- **Cargar** lee solo archivos versionados: no necesita la descarga (~90 MB descomprimida) ni internet.
- *Alternativa descartada*: descargar USDA en cada carga. Más lento, depende de la red y no se puede revisar en un PR qué valores cambian.

### D2 — Comidas típicas calculadas desde recetas publicadas
- **Origen de la receta**: por plato se busca en internet una receta argentina publicada (sitios de cocina, diarios, organismos públicos) y se toman solo sus ingredientes y cantidades, convertidos a gramos de alimento crudo. Se anota `receta.url` y `receta.consultada` (fecha). No se copia el texto ni las fotos de la receta. Si una receta da cantidades caseras ("2 cucharadas de aceite"), se convierten con las porciones de la lista USDA.
- **Peso final**: las recetas rara vez dicen cuánto pesa el plato cocido. Se estima con un factor de rendimiento por método de cocción (por ejemplo, fritura, horno, hervido), documentado en el mismo archivo junto a su fuente; si el plato no pierde peso, es la suma de ingredientes.
- `data/alimentos/platos/platos.json`: por plato, `clave` (por ejemplo `milanesa-de-carne-frita`), nombre, categoría `comidas_preparadas`, sinónimos, `receta` (`url`, `consultada`), ingredientes `[{ fdcId, gramos }]` (crudos, de la lista USDA), `pesoFinalG` y porciones (`unidad:180`, `plato:350`).
- Valores por 100 g = totales de `calcularRecetaPorPorcion` (con 1 porción) × 100 / `pesoFinalG`. Así la merma de cocción concentra los valores. Se guardan con `fuente = 'plataforma'` y `fuente_ref = 'plato:<clave>'`.
- La receta queda en el repo con su enlace: cualquier corrección (más aceite, otro corte, otra receta) es un cambio revisable.

### D3 — Sin ARGENFOODS en este change
- El usuario no puede conseguir la tabla (2026-12-07). No se escribe un lector para un formato desconocido. El valor `argenfoods` del enum de fuentes queda en la base para un change futuro. Las comidas típicas cubren lo propio de la cocina argentina que USDA no tiene.

### D4 — Función de base `importar_alimentos(p_alimentos jsonb)` solo para la service role
- PostgREST no puede expresar el `on conflict` contra el índice único **parcial**, así que la carga pasa por una función: `insert … on conflict (fuente, fuente_ref) where fuente_ref is not null do update`.
- **Actualiza** nombre, categoría, sinónimos y valores. **No toca** `verificado` ni `borrado_en` (decisiones del superadmin). Los nuevos entran con `verificado = true` (lista revisada).
- **Porciones**: inserta las que faltan y actualiza los gramos de las existentes (mismo nombre normalizado). **Nunca borra**: el historial las referencia; una porción que ya no está en la fuente se informa en el resultado.
- Solo acepta `fuente` en `usda | plataforma` y `fuente_ref` obligatorio; valida rangos con los checks de C-20.
- Devuelve conteos (insertados, actualizados, sin cambios, porciones nuevas) para el resumen del comando.
- `revoke` a `anon` y `authenticated`; `grant execute` solo a `service_role`. Lotes de hasta 500 alimentos por llamada.

### D5 — Sinónimos en una columna
- `alimento.sinonimos text[] not null default '{}'`, hasta 10, cada uno de 1 a 60 caracteres. Índice trigram sobre el texto normalizado de los sinónimos para C-23. Los alimentos personales pueden dejarlo vacío.

### D6 — Validación en `@app/shared` y tests del catálogo versionado
- `alimentoImportadoSchema` (Zod) con los mismos rangos que la base (C-20), nombre recortado de 1 a 120, porciones con gramos > 0 y ≤ 5000 y sin nombres repetidos sin acentos.
- Tests sobre los archivos versionados: 400 a 600 alimentos USDA y 40 a 60 platos; sin `fdc_id` ni nombres normalizados repetidos; todas las categorías salvo `suplementos` con al menos un alimento; cada ingrediente de un plato existe en la lista; coherencia kcal–macros (RN-AL-04) dentro del 15 %, salvo lo listado en `data/alimentos/excepciones-margen.json` con su motivo.
- Los nombres siguen una guía corta en `data/importadores/README.md`: español rioplatense, sin marcas, estado de cocción cuando cambia los valores ("Arroz blanco cocido", "Papa hervida").

### D7 — Desarrollo y producción
- El seed sigue con sus 6 alimentos (los tests de C-20 los usan). Después de `pnpm db:reset`, `pnpm tools:importar-alimentos cargar` suma el catálogo a la base local (lo documenta el README).
- En producción se corre el mismo comando con `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` del entorno.

## Risks / Trade-offs

- **Licencia de USDA**: no figura explícita en lo consultado. Mitigación: anotada para revisión legal en C-49; la carga es reversible (dar de baja por fuente).
- **Recetas de terceros**: se toman solo ingredientes y cantidades (datos, no el texto ni las fotos) y se cita el enlace. Se prefieren fuentes públicas o institucionales cuando existan.
- **Calidad de los platos típicos**: son estimaciones desde una receta y un factor de rendimiento, no análisis de laboratorio; la misma comida varía mucho entre casas. Mitigación: receta y enlace versionados, aviso de que es estimado en C-23 si hace falta, y revisión con nutricionista (PA-07).
- **Descarga de USDA**: preparar los valores requiere bajar ~11 MB comprimidos de fdc.nal.usda.gov. Se pide permiso antes de bajarla y no se versiona.
- **Nombres traducidos**: una mala equivalencia da valores equivocados. Mitigación: el `fdc_id` y la descripción original de USDA quedan en `valores.json` para revisar cada fila.

## Migration Plan

1. Tests pgTAP en rojo de `importar_alimentos` y de `sinonimos`; migración hasta verde; tipos regenerados.
2. `@app/shared`: esquema, lectores y cálculo de platos con TDD.
3. `tools/importar-alimentos.ts` con prueba de integración contra la base local.
4. Datos: descarga de USDA (con permiso), lista elegida, `valores.json`, búsqueda de recetas, platos y excepciones.
5. Documentación: README de importadores, KB (modelo de datos, PA-16), `CHANGES.md`.

**Rollback**: revertir la rama. Los alimentos cargados se pueden dar de baja por fuente desde el superadmin; las porciones usadas en el historial se mantienen.

## Open Questions

- Licencia de USDA FoodData Central para uso comercial: confirmar antes de C-49.
- ARGENFOODS (PA-16): sin tabla; se retoma solo si aparece.

## UI Mockups

- Decision: no (no UI) — 2026-12-07
