## Context

Ver proposal.md — Why. Estado actual relevante:

- **Cálculo** (C-03), en `packages/shared/src/nutricion/`:
  - `calcularMetas(perfil, fecha, parametros)` devuelve `{kcal, proteinasG, grasasG, carbohidratosG}`, o el error `DEFICIT_NO_HABILITADO_MENOR` (RN-NU-01, RN-NU-02, RN-NU-08);
  - `calcularEdad`, y los parámetros por defecto en `parametros.ts` (SU-10, SU-11);
  - `pesoIngresadoAKg` y `mostrarPeso` en `unidades/`.
  - `SEXOS` es `femenino | masculino | otro`; "otro" incluye "prefiero no decirlo" (PA-08).
- **Base** (C-20), tabla `meta_nutricional`:
  - columnas: `vigente_desde`, `tipo_dia` (`entreno | descanso | todos`), kcal y macros, `agua_ml` opcional, `objetivo`, `origen` (`calculada | manual`; `profesional` está prohibido en F1) y `parametros jsonb`;
  - única por `(usuario, cadena, tipo_dia, vigente_desde)`;
  - RLS: solo el titular, con membresía de socio y consentimiento `registro_nutricional` vigente;
  - un trigger rechaza "bajar grasa" si la persona es menor o no tiene fecha de nacimiento en esa cadena.
- **Perfil** (C-51): `perfil_cadena` guarda `fecha_nacimiento`, `sexo` y `altura_cm` por cadena, y el socio los puede editar. No existe una columna de peso corporal: las medidas llegan con C-34.
- **App**:
  - la pestaña Nutrición muestra el pedido de consentimiento (C-06), o un estado vacío con "Configurar mis objetivos" deshabilitado;
  - los entrenamientos del teléfono viven en SQLite (C-15), con los pendientes de sincronizar incluidos;
  - el perfil no tiene todavía una pantalla para editar los datos personales.

## Goals / Non-Goals

**Goals:**
- Que el socio cargue sus datos una vez, vea metas razonables, las ajuste y sepa cuál es su meta de hoy.
- Ninguna fórmula en la UI: todo el cálculo sale de `packages/shared`, con tests escritos antes (reglas duras 6 y 8).
- Que un menor no pueda elegir "bajar grasa", ni en la app ni en la base.

**Non-Goals:**
- Diario de comidas, barras de consumido/restante y agua registrada: son de C-23.
- Que un profesional edite las metas o habilite el déficit a un menor: llega con C-33. En F1 ninguna habilitación existe.
- Pantalla de edición de datos personales en Perfil, e historial de peso o medidas (C-34).
- Funcionamiento sin conexión de la nutrición: en F1 es solo online (PA-06, supuesto).
- Cambiar los parámetros por defecto: se validan con un nutricionista (PA-07).

## Decisions

### D1. Forma del cuestionario — decidido: A (usuario, 2026-12-06)

- **A (recomendada)**: un asistente de tres pasos con barra de avance y "Atrás":
  1. **Tus datos**: sexo, fecha de nacimiento, altura y peso.
  2. **Actividad**: cinco opciones con una línea de ejemplo cada una.
  3. **Objetivo**: bajar grasa, mantener o ganar músculo.
  
  Después viene la pantalla **Tus metas**, con el resultado editable. Cada paso entra en una pantalla sin scroll y deja una sola decisión a la vista.
- **B**: una sola pantalla con todos los campos en secciones y el resultado abajo, que se recalcula en vivo. Es más rápida para quien vuelve a editar, pero larga y pesada para el primer uso.

Con A, la edición posterior (D5) abre directo **Tus metas**, con un enlace "Volver a calcular" que reabre el asistente con los datos cargados.

### D2. Dónde se guardan las respuestas

- **Sexo, fecha de nacimiento y altura** se guardan en `perfil_cadena`, que es donde ya viven: el cuestionario los completa de antemano y, si el socio los cambia, actualiza el perfil.
  - Excepción: la fecha de nacimiento se muestra de solo lectura si ya está cargada (ver D6).
- **Peso y nivel de actividad** se guardan como parte del cálculo en `meta_nutricional.parametros`, junto con la fecha del cálculo y los parámetros usados: `{pesoKg, nivelActividad, edad, sexo, alturaCm, version: 1}`. No se crea una columna de peso: el historial de peso es de C-34, y acá el peso es solo una entrada del cálculo.
- **Unidades**: el peso se ingresa en la unidad de preferencia (kg o lb) y se convierte con `pesoIngresadoAKg` (regla dura 7). La altura va en cm.

### D3. Metas por tipo de día — decidido: A (usuario, 2026-12-06)

Por defecto hay una sola meta, `tipo_dia = 'todos'`. Con el interruptor **"Metas distintas para días de entreno y de descanso"** se guardan dos filas, `entreno` y `descanso`, y ninguna `todos`.

- **A (recomendada)**: al prender el interruptor, las dos metas arrancan con los mismos valores calculados y el socio ajusta la de descanso a mano. No se inventa una regla que la KB no tiene; PA-07 puede definir una más adelante.
- **B**: la meta de descanso se calcula con un nivel de actividad menos que el elegido (por ejemplo, moderado → ligero). Da un punto de partida más útil, pero es un supuesto nuevo sin validar.

### D4. Guardado: una función de la base que reemplaza la configuración del día

Migración nueva con `guardar_metas_nutricionales(p_gimnasio uuid, p_fecha_local date, p_metas jsonb, p_perfil jsonb)`:
- `language plpgsql security invoker`, con `set search_path = ''`. Pasa por el RLS y los grants de C-20 y C-51, y por el trigger de menores; no salta ningún control.
- En una transacción:
  1. Actualiza `perfil_cadena` (sexo y altura; la fecha de nacimiento solo si estaba vacía).
  2. Borra las metas del socio en esa cadena con `vigente_desde = p_fecha_local`.
  3. Inserta la configuración nueva: una fila `todos`, o el par `entreno`/`descanso`.
- La fecha la manda el teléfono (fecha local, como `registro_comida.fecha_local`).
- Así, cambiar dos veces en un día no choca con la clave única, y lo de días anteriores queda como historial sin tocarse.
- `origen`: `calculada` si los valores no se tocaron, y `manual` si el socio editó alguno.
- Errores con código estable para la UI: `OBJETIVO_NO_PERMITIDO_MENOR` y `FALTA_FECHA_NACIMIENTO` (desde el trigger de C-20), `SIN_ACCESO_NUTRICION` (sin consentimiento, sin membresía o cadena suspendida), `FECHA_INVALIDA` (más de un día de diferencia con la fecha del servidor) y `DATOS_INVALIDOS`. Un valor fuera de rango lo rechaza el check de la tabla (23514).

**Alternativa descartada**: hacer upserts desde el teléfono, tabla por tabla. No es atómico: el perfil podría quedar cambiado y la meta no, o una meta del par sin la otra.

### D5. Edición manual con aviso de diferencia

- En **Tus metas** se editan kcal, proteínas, carbohidratos, grasas y la meta de agua (opcional, en ml).
- Debajo se muestra "Tus macros suman X kcal", con `kcalDeMacros` de shared (4/4/9). Si la diferencia con las kcal supera el 5 %, aparece un aviso: "Tus macros suman X kcal y tu meta es Y kcal". El aviso no bloquea el guardado: el socio puede querer valores redondos.
- Los límites de la base (500–10 000 kcal; 0–1 000 g; agua 0–10 000 ml) se validan antes con Zod en shared, y se muestran junto al campo.
- **"Restablecer los valores calculados"** vuelve a los del cálculo.

### D6. Menores y fecha de nacimiento

- La edad se calcula con `calcularEdad` y la fecha local de hoy.
- **Menor de 18**: "Bajar grasa" aparece deshabilitado, con el texto "Solo lo puede habilitar un profesional de la salud". Si el objetivo guardado era otro, no cambia. Si la base rechaza con `OBJETIVO_NO_PERMITIDO_MENOR` (por ejemplo, porque la fecha cambió en otro teléfono), se muestra el mismo motivo.
- **Sin fecha de nacimiento**: el paso 1 la pide como obligatoria. Hace falta para la edad, y la base rechaza "bajar grasa" sin ella.
- **Con fecha de nacimiento**: se muestra de solo lectura en el cuestionario, porque cambiarla cambia lo que la app permite.
- **Riesgo conocido, fuera de este change**: hoy el socio puede editar `perfil_cadena.fecha_nacimiento` por la API (grant de C-51). Un menor podría ponerse mayor de edad para elegir "bajar grasa" o para esquivar la autorización del tutor. Se propone como follow-up, a revisar con C-52 (CRÍTICO): que la fecha solo se pueda cargar si está vacía, o que el cambio lo haga el staff.

### D7. Meta de hoy y día de entrenamiento

- `metaDelDia(metas, fecha, huboEntreno)`, en shared:
  1. Toma las metas con el `vigente_desde` más reciente que sea menor o igual a `fecha`: esa es la configuración vigente.
  2. Si es `todos`, la devuelve.
  3. Si es el par, devuelve `entreno` cuando `huboEntreno` es verdadero, y `descanso` cuando no.
  
  Si no hay ninguna, devuelve `null`.
- `huboEntreno` (hoy): hay al menos un entrenamiento terminado y no borrado con inicio en la fecha local de hoy, en el SQLite del teléfono (C-15). Esto incluye los pendientes de sincronizar. Un entrenamiento en curso no cuenta hasta guardarse (RN-NU-03: "registrado").
- La tarjeta **Tus metas de hoy** en Nutrición muestra:
  - "Día de entreno" o "Día de descanso" (solo con metas distintas);
  - kcal y los tres macros, y el agua si está cargada;
  - el enlace "Editar metas".
  
  Para días que no son hoy, C-23 usará la misma función con datos del servidor.

### D8. Datos en la app

- `estado/metas.ts` con TanStack Query:
  - `useMetas()` lee `meta_nutricional` de la cadena activa: las vigentes y la configuración del día más reciente;
  - `useGuardarMetas()` llama a la RPC e invalida la caché.
  - Si el consentimiento se retira, el RLS devuelve vacío y la pestaña vuelve al pedido de consentimiento (comportamiento de C-06).
- **Sin conexión**: el cálculo sí funciona; "Guardar" muestra "Necesitás conexión para guardar tus metas" y no pierde lo cargado. No se guarda nada en SQLite.
- **Rutas nuevas**:
  - `nutricion/objetivos` (asistente);
  - `nutricion/metas` (Tus metas: resultado y edición).
  
  Las dos son de pila, sobre las pestañas, con "Volver".

### D9. Aviso de valores orientativos

- En **Tus metas** va un aviso informativo fijo: "Calculamos con valores de referencia que todavía estamos validando con un nutricionista. Si tenés uno, seguí sus indicaciones" (PA-07).
- El aviso que ya está en Nutrición (`nutricion.avisoProfesional`) se mantiene.

## Risks / Trade-offs

- **Fecha de nacimiento editable** (D6): un menor puede cambiarla y elegir "bajar grasa". El trigger de C-20 confía en ese dato. Se mitiga en el follow-up propuesto; este change no lo empeora.
- **Día de entreno solo con datos del teléfono**: si el socio entrenó desde otro dispositivo hoy y el teléfono no lo tiene, la meta de hoy se muestra como de descanso. Es un caso raro en F1 (una app por cadena, un teléfono); C-23 puede consultar el servidor.
- **Peso solo dentro de `parametros`**: si C-34 suma un historial de peso, el cuestionario lo va a poder tomar de ahí. La versión en `parametros` permite migrar.
- **Aviso no bloqueante en macros** (D5): el socio puede guardar metas incoherentes. Es intencional, porque son suyas, y el aviso lo hace visible.

## Migration Plan

- Una migración nueva, solo con la función y sus grants; no cambia tablas.
- Rollback: `drop function`.
- Se regenera `database.types.ts`.

## Open Questions

- PA-07: validar los ajustes por objetivo y el reparto de macros con un nutricionista. No bloquea.
- Follow-up de la fecha de nacimiento (D6, ver Risks): definirlo con C-52.

## UI Mockups

- Design system revision: 1
- Decision: yes — 2026-12-06 (política `system-and-mockups`; pantallas nuevas y cambio en la pestaña Nutrición)
- Mockups: `openspec/changes/c-22-mobile-nutricion-objetivos-metas/mockups/` (`index.html`; ver `mockups/README.md`)
- Approval: approved (2026-12-06, by user)
- Preview: rendered (2026-12-06, `mockups/previews/desktop-1440-*.png` y `mobile-390-*.png`)
- Visual verify: differences (2026-12-07) — Expo web contra la Supabase local (stack de prueba con la migración de C-22), socio ficticio del seed (`socio.centro`); capturas en `mockups/verify/`. Consola sin errores. Recorrido: Nutrición vacía → pasos 1 a 3 → Tus metas → metas distintas → guardar → Nutrición (día de descanso) → Editar metas con el aviso de macros. Diferencias menores:
  - La fecha de Nutrición usa el formato de Inicio ("Lunes, 7 de diciembre", con coma), no el del mockup.
  - La fecha de nacimiento de solo lectura se ve como un campo normal (sin el fondo atenuado del mockup); no se puede editar.
  - Las barras de los macros usan los tokens `macroProtein`, `macroCarbs` y `macroFat` del design system (azul, amarillo, rosa) en lugar de info, advertencia y éxito.
  - A 1440 × 900 la app web ocupa todo el ancho (como el resto de las pantallas de la app); el mockup la mostraba dentro del marco del teléfono.
  - No verificado en el navegador: el día de entreno (lo cubren los tests RNTL) y el menor de 18 (tests RNTL y pgTAP).
