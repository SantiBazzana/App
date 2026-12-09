# Proposal

## Why

C-23 dejó el diario del día y separó a C-53 lo que ahorra tiempo al cargar y lo que muestra la tendencia (decisión del usuario del 2026-12-07):
- favoritos;
- comidas guardadas;
- copiar una comida o un día (RN-NU-07);
- historial semanal y mensual (US-051 y US-052).

Hoy el socio tiene que cargar todos los días, uno por uno, los mismos ítems. Además, no tiene forma de ver cómo viene en la semana o en el mes. La tabla `comida_guardada` existe desde C-20, pero nada la usa.

Decisiones del usuario del 2026-12-08 ("todo lo recomendado"):

1. **Favoritos:** estrella en alimentos y recetas. Los marcados aparecen primero en Agregar. Hace falta una tabla nueva, `favorito_nutricion`.
2. **Comidas guardadas:** "Guardar como comida" guarda con un nombre lo que hay en un momento del diario. Desde Agregar se carga entera con un toque. Se pueden renombrar y borrar. No hay editor desde cero.
3. **Copiar:**
   - un momento a otra fecha y momento, o el día entero a otra fecha (por defecto, hoy);
   - lo copiado se suma a lo que ya hay;
   - los valores se recalculan con el alimento actual (origen `copia`);
   - la carga rápida copia sus valores tal cual.
4. **Alimento o receta dados de baja:** ese ítem no se copia ni se carga, se carga el resto y se avisa cuáles quedaron afuera.
5. **Historial:** Semana y Mes. Muestra las kcal de cada día contra la meta de ese día (de entreno o de descanso) y el promedio de kcal y macros. El promedio cuenta solo los días con registro y se muestra cuántos son ("3 de 7 días con registro").
6. **Comidas vacías:** al borrar el último ítem, la base marca la comida como borrada. Una migración limpia las que ya quedaron vacías.

## What Changes

- **Base:**
  - **tabla `favorito_nutricion`:** con RLS y pgTAP.
  - **comidas guardadas:**
    - RPC para guardar una comida desde un momento del diario;
    - RPC para cargarla en una fecha y momento;
    - el validador de `comida_guardada` acepta también ítems de carga rápida.
  - **copias:** RPC `copiar_comida` y `copiar_dia`, que devuelven lo copiado y lo omitido.
  - **historial:** RPC con los totales por día en un rango de fechas.
  - **comidas vacías:** trigger que marca como borrada una comida que se quedó sin ítems, y limpieza de las que ya están vacías.
  - **datos del titular:** la tabla nueva entra en la exportación y el borrado de C-25.
- **`packages/shared`:** resumen del historial: kcal contra la meta de cada día, promedios y días con registro (regla dura 6).
- **App:**
  - en Agregar, las secciones Favoritos y Comidas guardadas, arriba de Recientes;
  - estrella en el detalle del alimento y de la receta;
  - en cada momento del diario, las acciones "Guardar como comida" y "Copiar a…";
  - "Copiar día" en el diario;
  - una pantalla de Historial con Semana y Mes, a la que se entra desde Nutrición;
  - avisos de los ítems no disponibles;
  - sin conexión, igual que el diario: avisa y deshabilita.

## Capabilities

### New Capabilities
- `favoritos-y-comidas-guardadas`: marcar favoritos, guardar comidas y cargarlas en el diario.
- `historial-nutricional`: la vista semanal y mensual con kcal contra la meta y promedios.

### Modified Capabilities
- `diario-de-comidas`: copiar una comida o un día y limpiar las comidas sin ítems.

## Impact

- **Datos:**
  - una tabla nueva con RLS;
  - RPC nuevas, `security invoker`, que filtran por `auth.uid()` y por cadena;
  - un cambio en el validador de `comida_guardada`;
  - un trigger en `item_registro_comida`.
- **C-25:** la cobertura de exportar y borrar suma la tabla nueva. El pgTAP de cobertura lo exige.
- **Regla dura 4:** nada de esto llega al panel del gimnasio.
- **Visual: SI.** Hace falta un mockup aprobado antes de `apply`.
- **Fuera de alcance:**
  - un editor de comidas guardadas desde cero;
  - compartir comidas guardadas;
  - gráficos de macros por día;
  - historial en el panel web.
