# Design

## Context

Motivación en `proposal.md` (Why). Lo que ya existe y condiciona el diseño:

- `entrenamiento.series_total` lo calcula el servidor y cuenta las series completadas que no son de calentamiento. `series_total > 0` con `fin` y sin borrar equivale a `privado.entrenamientos_que_cuentan` (C-41), pero sin recorrer las series.
- La app guarda `entrenamiento.sede_id` solo cuando la sesión empieza escaneando una máquina. En el resto queda nulo, así que no sirve para repartir entrenamientos por sede.
- `socios_de_mi_alcance` (C-36) ya define qué socios alcanza cada rol: las sedes abiertas del socio, o las que se cerraron con su baja.
- `privado.aplicar_invitacion` reactiva la membresía sin tocar `alta_en`; las altas de staff sí la renuevan.
- El panel dibuja sus gráficos con SVG de servidor (`Graficos.tsx`, C-40). Recharts figura en el stack y no está instalado.
- La política de privacidad vigente (`packages/shared/src/legal/textos.ts`) dice que el gimnasio recibe números "sin datos de cada persona". Subir su `version` hace que la app vuelva a pedirla.
- El superadmin nunca ve entrenamientos (`440_matriz_acceso`).

## Goals / Non-Goals

**Goals:**
- Que los números y la lista sean siempre los del momento, sin copias de datos personales.
- Que la base no pueda devolver de más: ni personas en las métricas, ni contenido en la lista, ni alimentación en ninguna.
- Dejar en la base una función que C-43 use como segmento.

**Non-Goals:**
- Predecir el abandono con algo más que los días sin entrenar.
- Guardar la historia del riesgo (cuántos había el mes pasado).
- Elegir el período: siempre son 12 semanas. Se suma si un gimnasio lo pide.
- Medir a quien va al gimnasio y no usa la app (C-50 suma los ingresos).

## Decisions

### D1. Qué se lee
Las dos lecturas parten de `membresia` (rol `socio`), `membresia_sede` y `entrenamiento` (`usuario_id`, `inicio`, `fin`, `borrado_en`, `series_total`). Nada más. Un test pgTAP revisa que el cuerpo de las funciones no nombre ninguna tabla de nutrición ni de medidas, y otro compara la respuesta antes y después de registrar comidas.

### D2. Riesgo calculado en el momento, sin pg_cron
`privado.socios_en_riesgo(p_gimnasio)` devuelve `membresia_id`, `usuario_id`, `ultimo` (fecha) y `dias`, con el último entrenamiento de cada socio activo por el índice `(usuario_id, gimnasio_id, inicio desc)`.

Se aparta del scope de `CHANGES.md`, que pide un pg_cron diario. Un cron necesita una tabla con personas y fechas (RLS, matriz de acceso, exportación y borrado del titular), muestra hasta un día a quien ya volvió y tiene que recalcularse cuando cambia el umbral o una zona horaria. En el momento nada de eso existe, y C-43 obtiene el segmento exacto al enviar.
*Alternativa*: el cron del scope. Conviene si hace falta la historia del riesgo o si la medición de D8 no da. La interfaz sería la misma.

### D3. Socios por sede, no entrenamientos por sede
El filtro y el alcance del admin de sede se aplican al socio (sus sedes habituales). Un entrenamiento suma en cada sede de su socio; en el total de la cadena suma una vez, así que las sedes pueden sumar más que la cadena. La pantalla lo aclara al filtrar.
*Alternativa*: `entrenamiento.sede_id`. Se descarta: casi siempre es nulo.

### D4. RPC
- `metricas_del_gimnasio(p_gimnasio, p_sede default null) returns jsonb`: `hoy`, `socios`, `suficientes`, `enRiesgo`, `umbral`, `semanas[]` (`lunes`, `socios`, `activos`, `entrenamientos`), `horarios[]` (`dia` 1 a 7, `franja` 0 a 22, `entrenamientos`), `semanasDeHorarios` y `retencion[]` (`dias`, `grupo`, `retenidos`). Con menos de 5 socios activos, `suficientes` es falso y las listas van vacías; en un grupo de retención con menos de 5, `retenidos` es nulo.
- `socios_en_riesgo_panel(p_gimnasio, p_sede, p_tramo, p_limite, p_desde)`: `membresia_id`, `nombre`, `apellido`, `email`, `sedes`, `alta` (fecha), `ultimo_entrenamiento` (fecha, nula si nunca), `dias_sin_entrenar` y `total`. Orden: días ascendente, los que nunca entrenaron al final, y apellido.
- `panel_guardar_umbral_riesgo(p_gimnasio, p_dias)`: solo el Jefe, con la cadena activa. La columna `gimnasio.dias_riesgo` (`smallint`, 10, check de 5 a 60) no tiene grant de escritura directa.

Las tres son `security definer` con `search_path` vacío. Las de lectura exigen `jefe_admin` o `admin_sede` activo en la cadena y no usan `gestiona_cadena`, porque esa función deja pasar al superadmin. Con `p_sede`, exigen además alcanzarla. Errores: `SIN_PERMISO`, `CADENA_SUSPENDIDA` y `DATOS_INVALIDOS`.

### D5. Mínimo de 5 socios
Con pocos socios, un número agregado es el dato de una persona: en una sede con un socio, los horarios pico son su agenda. El corte lo hace la base, no la pantalla. Cinco es un mínimo razonable, no una garantía: alguien con acceso a toda la cadena puede restar sedes entre sí.

### D6. Definiciones
- **Socios de una semana**: membresía de socio que se cruza con esa semana. Es el denominador del porcentaje.
- **Retención a N días**: activo en el día N y con al menos un entrenamiento en los 14 días anteriores. La ventana es fija y no usa el umbral, para que cambiarlo no reescriba la historia.
- **Horarios pico**: por la hora de inicio y la zona de la cadena. Promedio por semana desde el primer entrenamiento, hasta 12 semanas.

### D7. Alta renovada al volver
`aplicar_invitacion` pone `alta_en = now()` al reactivar, igual que las altas de staff. Sin esto, quien vuelve después de un año queda en riesgo ese mismo día y ensucia la retención. Se pierde la fecha de alta original, que hoy no usa ninguna otra parte del producto.

### D8. Rendimiento
Se reemplaza el índice `entrenamiento (gimnasio_id)` por `(gimnasio_id, inicio)`. Se mide con una cadena de 5.000 socios y 300.000 entrenamientos; el tope es 500 ms por lectura. Si no da, se vuelve al cron de D2.

### D9. Panel
Rutas `metricas` (Uso) y `metricas/riesgo`, con pestañas y guarda de sección. Filtros por URL, como en Socios. Gráficos en SVG y tablas HTML de servidor, con los tokens del acento: barras por semana (la semana en curso, más clara), una tabla de calor con el número escrito en cada celda y barras de retención. Cada gráfico de barras trae su tabla en un desplegable. Sin Recharts: son formas simples y el panel no suma JavaScript de cliente; la única parte interactiva es el diálogo del umbral.
Los porcentajes, el horario más usado y la escala de calor se calculan en `packages/shared`, con tests.

### D10. Texto de privacidad
Propuesta para "Quién los ve" (versión `2026-12-provisorio-2`), en lugar de la frase sobre el gimnasio:

> La administración del gimnasio ve tu nombre, tu email, tus sedes, tus fechas de alta y baja y la fecha de tu último entrenamiento. La usa para acercarse si dejás de venir.
>
> El gimnasio no ve qué entrenás, qué comés, tus medidas ni tus fotos. Además recibe números de uso de toda la app, sin nombres.

Sigue siendo provisorio hasta la revisión legal de C-49.

## Risks / Trade-offs

- [Un socio que va y no usa la app figura en riesgo] → la pantalla lo aclara arriba de la lista; C-50 lo corrige con ingresos reales.
- [Un entrenamiento sin sincronizar deja a alguien en riesgo de más] → sale solo al sincronizar.
- [Cambiar el texto de privacidad interrumpe a todos los socios una vez] → hoy no hay usuarios reales; después del lanzamiento costaría más.
- [Las cargas masivas dan de alta a mucha gente el mismo día y pesan en la retención] → la pantalla muestra siempre el tamaño del grupo.
- [La lista vive sin caché] → medición de D8 antes de cerrar el change.

## Migration Plan

1. Migración `20261230120000_metricas_socios_en_riesgo.sql`: columna, índice, funciones con `revoke` y `grant` explícitos, y `create or replace` de `aplicar_invitacion`.
2. Panel y texto de privacidad. La app actual sigue funcionando.
3. Rollback: migración inversa que borra funciones y columna, y restaura el índice y `aplicar_invitacion`. No se pierde ningún dato personal.

## Decisiones aprobadas

Aprobadas por el usuario el 2026-12-12, junto con la propuesta y los mockups:

1. El gimnasio ve la fecha del último entrenamiento de cada socio, con el texto de privacidad de D10.
2. El riesgo se calcula en el momento, sin pg_cron (D2).
3. Por sede se cuenta a los socios según sus sedes habituales (D3).
4. Hacen falta al menos 5 socios activos para mostrar métricas (D5).
5. Retenido: activo al día N y con un entrenamiento en los 14 días anteriores (D6).
6. Umbral de 5 a 60 días, uno por cadena, que solo cambia el Jefe.
7. El entrenador no tiene la sección Métricas; la KB se aclara.
8. La fecha de alta se renueva al volver después de una baja (D7).

## Notas de implementación (2026-12-12)

Precisiones tomadas al implementar, dentro de lo aprobado:

- Semana: el denominador de "socios activos" son los socios con membresía esa semana más quienes entrenaron en ella (por la renovación del alta, D7).
- El listado de semanas empieza en la del primer entrenamiento del alcance (hasta 12 completas y la actual); los horarios promedian esas semanas completas.
- El mínimo de 5 son membresías de socio activas en el alcance; el número de socios en riesgo se devuelve igual.
- Las tres RPC fallan con `CADENA_SUSPENDIDA` si la cadena está suspendida.
- Rendimiento con 5.000 socios y 300.000 entrenamientos (local): métricas 226 ms (cadena y sede), lista 30 ms. La función fija `work_mem = '32MB'`.
- La lista pide de a 200 filas y acumula con "Ver más" hasta 2.000.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-12)
- Mockups: `openspec/changes/c-42-metricas-socios-en-riesgo/mockups/` (`panel.html`, `README.md`)
- Approval: approved (2026-12-12, by user)
- Preview: rendered (2026-12-12, `mockups/previews/`, 1440×900 y 390×844)
- Visual verify: differences (2026-12-12), solo menores. Capturas en `mockups/verify/` (pantallas 1 a 8, 1440×900 y 390×844, sin errores de consola, respuestas 4xx/5xx ni desborde). Los estados vacíos usan el componente del panel (borde punteado, no la tarjeta lisa); con una sede filtrada, la bajada de la lista la nombra (el mockup 8 no); el diálogo trae el botón de cerrar del panel; la pantalla 2 se capturó con 3 semanas de historia en la misma cadena. Los números difieren por los datos ficticios.
