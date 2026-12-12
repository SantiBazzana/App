# Proposal

## Why

El gimnasio no tiene en la app nada que invite al socio a volver: la racha y los récords existen, pero nadie los celebra ni los comparte. Los desafíos mensuales con ranking opcional (US-075, RN-GI-03) le dan al gimnasio una herramienta de retención, y los logros por hitos (US-080, RN-MO-01) reconocen la constancia de cada socio. Los entrenamientos ya se calculan en el servidor (C-14) y el panel ya tiene la sección Desafíos marcada como "Pronto" (C-35).

## What Changes

- **Panel, sección Desafíos** (Jefe y admin de sede): crear, editar y borrar desafíos de la cadena de tres tipos: días entrenados, kilos movidos en un ejercicio y semanas seguidas. Cada uno dura de 7 a 31 días (por defecto, el mes calendario siguiente), tiene un objetivo y, si el gimnasio quiere, un ranking. El panel muestra cuántos participan, cuántos llegaron al objetivo y el ranking **solo con alias**; nunca quién está detrás de un alias. El admin puede ocultar un alias inapropiado.
- **App, Desafíos**: el socio ve los desafíos en curso y próximos de su cadena, decide si participa, elige su alias cuando hay ranking, sigue su progreso, ve el ranking si participa y puede salir cuando quiera. Una tarjeta en Inicio muestra el desafío activo.
- **Progreso calculado por el servidor** al sincronizar cada entrenamiento, con la hora de la cadena. Los entrenamientos que llegan tarde (sin conexión) suman hasta 3 días después del final; después el resultado queda fijo.
- **Logros automáticos**: catálogo inicial de 10 (primer entrenamiento, 10, 50, 100 y 250 entrenamientos, récord nuevo, 4, 12 y 26 semanas seguidas, desafío cumplido). Se otorgan en el servidor al sincronizar, se celebran en el resumen del entrenamiento y se ven en una pantalla Logros, con lo que falta para los siguientes. Un logro ganado no se pierde. Son privados: no los ve nadie del gimnasio.
- **Base**: tablas `desafio`, `participacion_desafio`, `logro` y `logro_usuario` con RLS, y tests pgTAP de cruce entre cadenas y roles. Las dos tablas personales se suman a la exportación y al borrado de datos del titular.
- Fuera de alcance: push de desafíos y logros (C-43), compartir logros con otros socios (C-46), desafíos por sede y premios dentro de la app.

## Capabilities

### New Capabilities
- `desafios-del-gimnasio`: reglas de los desafíos (tipos, fechas, progreso, cierre, ranking y privacidad) y su gestión desde el panel.
- `desafios-en-la-app`: cómo el socio ve los desafíos, participa con un alias, sigue su progreso y sale.
- `logros`: catálogo, otorgamiento automático y cómo el socio los ve y los celebra.

### Modified Capabilities
- `panel-del-gimnasio`: la sección Desafíos pasa a estar disponible para el Jefe y el admin de sede ("Navegación por rol").
- `datos-del-titular`: la exportación y el borrado incluyen participaciones en desafíos y logros.

## Impact

- **Base**: una migración nueva (4 tablas, RPC de panel y de app, y la actualización de desafíos y logros dentro de `sync_entrenamiento`, cuya respuesta suma `logrosNuevos`). Tests pgTAP nuevos y filas en la matriz de acceso y en la cobertura de datos del titular.
- **Panel** (`apps/web`): rutas bajo `/panel/[cadena]/desafios`, acciones, i18n.
- **App** (`apps/mobile`): pantallas Desafíos y Logros, tarjetas en Inicio, filas en Perfil y logros en el resumen.
- **`packages/shared`**: esquemas Zod, enums del tipo de desafío y claves de logro, tipos de la base regenerados.
- **Excepción a la regla dura 6**: la mejor racha de semanas se calcula en SQL, porque el servidor decide el ranking y los logros (ver `design.md` D3). Aprobada por el usuario el 2026-12-12.
- **Governance**: MEDIO, con RLS nueva. Visual: requiere mockups aprobados antes de `apply`.
- Dependencias cumplidas: C-14 y C-35. Desbloquea C-46.
