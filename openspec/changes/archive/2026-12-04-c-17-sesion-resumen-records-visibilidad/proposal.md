## Why

Hoy, al terminar una sesión (C-16), la app solo confirma que se guardó: el socio no ve qué logró, no puede ponerle título ni foto, y no tiene forma de elegir si su entrenador ve ese entrenamiento. US-032 pide un resumen al terminar con duración, volumen, series, récords nuevos y músculos trabajados, y la elección de visibilidad (RN-EN-10). El servidor (C-14) y la capa sin conexión (C-15) ya calculan, guardan y sincronizan récords, foto y visibilidad. Falta la pantalla que lo muestra y la preferencia que lo controla.

## What Changes

- Nueva pantalla de resumen al terminar la sesión:
  - Muestra duración, volumen, series hechas, récords nuevos y músculos trabajados.
  - Las métricas se calculan en el teléfono con `packages/shared` (volumen, series que cuentan, distribución muscular), así que se ven también sin conexión.
  - Las series de calentamiento y las no marcadas no cuentan para el volumen ni para los récords (RN-EN-05, RN-EN-07).
- Se pueden editar el título, la foto (galería o cámara, con subida diferida) y la visibilidad para el entrenador:
  - La visibilidad empieza en "privado" (RN-EN-10).
  - Solo se puede activar si el socio tiene vigente el consentimiento `compartir_entrenador` en la cadena (IN-02). Si no lo tiene, la app explica por qué y lleva a Privacidad.
- Récords nuevos:
  - Los confirma el servidor al sincronizar (RN-PR-02) y el resumen los celebra con una animación breve que respeta "reducir movimiento".
  - Sin conexión, el resumen dice que los récords se calculan al sincronizar.
  - Queda pendiente de decidir si hay una celebración provisoria calculada en el teléfono (ver design.md).
- Nueva preferencia "Visible para mi entrenador por defecto":
  - Se guarda en `perfil_cadena` (por cadena, DD-13) mediante una migración con una columna nueva y su `grant update` de columna.
  - Solo tiene efecto con el consentimiento vigente. Si el socio retira el consentimiento, los entrenamientos nuevos vuelven a ser privados.
- Los músculos trabajados necesitan los músculos secundarios de cada ejercicio en la caché local de catálogo. Hoy esa caché guarda solo el músculo principal.

## Capabilities

### New Capabilities
- `resumen-de-entrenamiento`: la pantalla que se ve al terminar una sesión.
  - Muestra las métricas (duración, volumen, series, récords nuevos, músculos trabajados).
  - Permite editar el título, la foto y la visibilidad para el entrenador.
  - Celebra los récords nuevos.

### Modified Capabilities
- `sesion-en-vivo`: "Terminar la sesión" ya no termina en una confirmación de guardado sino en el resumen. La visibilidad inicial sale de la preferencia del socio y del consentimiento.
- `apariencia-y-preferencias`: suma la preferencia "visible para mi entrenador por defecto", guardada por cadena y aplicada solo con el consentimiento vigente.
- `entrenamiento-sin-conexion`: la caché de catálogo guarda también los músculos secundarios, para calcular los músculos trabajados sin conexión. Los récords confirmados por el servidor llegan al resumen después de sincronizar.

## Impact

- **Móvil** (`apps/mobile`):
  - Nueva ruta `sesion/resumen` y sus componentes.
  - Cambios en el flujo de terminar (`sesion/index.tsx`), en la caché de catálogo (`offline/cache-catalogo.ts`), en la lectura de récords nuevos (`offline/lectura.ts`), en el perfil (preferencia) y en `i18n/es-AR.ts`.
  - Agrega `expo-image-picker` si todavía no está.
- **Base de datos**: una migración en `supabase/migrations/`:
  - columna en `perfil_cadena`;
  - `grant update` de esa columna;
  - test pgTAP de que el socio solo cambia la suya y de que otra cadena no la ve.

  Sin tablas nuevas.
- **Shared** (`packages/shared`): se reutilizan `volumenEntrenamiento`, `serieCuenta`, `recordsDeSerie` y `distribucionMuscular`. Puede agregarse un helper `resumenDeEntrenamiento` con tests, para no repetir cálculos en la UI.
- **Governance**: MEDIO. Toca la visibilidad de datos al entrenador, pero el control de acceso ya lo hace el RLS de C-14, que no cambia.
- **Diseño**: es un change visual. Requiere un mockup aprobado (design-system rev. 1) antes de apply.
