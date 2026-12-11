# Proposal

## Why

El entrenador ya ve en el panel la lista de socios de sus sedes que le comparten su progreso (C-36), pero no puede abrir a ninguno: no ve sus entrenamientos ni su progreso, y no tiene dónde comentar. Del otro lado, el socio no tiene en la app ningún lugar donde leer lo que su entrenador le dice. La base ya tiene la tabla `comentario` y una primera RLS del entrenador desde C-14; falta la vista (US-078), el aviso al socio y cerrar los huecos de esa RLS antes de abrirla a una interfaz real (RN-CO-03, RN-EN-10, IN-02).

## What Changes

- **Panel, vista del entrenador**: desde Socios, el entrenador abre la ficha de un socio que le comparte sus entrenamientos y ve su actividad (entrenamientos por semana, volumen, última vez que entrenó) y la lista de entrenamientos que el socio marcó visibles. Al abrir uno ve ejercicios y series, y el progreso por ejercicio calculado **solo con entrenamientos visibles**. Nunca ve medidas corporales, fotos ni nutrición (PA-03, resuelta el 2026-12-01).
- **Comentarios desde el panel**: el entrenador comenta un entrenamiento visible, edita y borra sus propios comentarios. No puede comentar sus propios entrenamientos de socio.
- **Aviso al socio en la app**: los comentarios nuevos aparecen marcados como no leídos en una tarjeta de Inicio y en una pantalla "Comentarios de tu entrenador" que muestra cada comentario con su entrenamiento; al abrirla quedan leídos. El push queda para C-43, que crea la infraestructura de notificaciones.
- **Base de datos**: lectura de no leídos por socio, RPC de lectura para la ficha y para la lista de comentarios (con el nombre del autor sin exponer su email) y RPC para marcar como leídos. Se cierra la RLS final del entrenador sobre `entrenamiento`, `ejercicio_de_entrenamiento`, `serie_registrada` y `comentario`: corte inmediato al retirar el consentimiento, al ocultar el entrenamiento, al dejar de compartir sede o al darse de baja el entrenador; sin acceso a `record_personal` de otros ni a la foto del entrenamiento.
- **Tests pgTAP** de acceso cruzado: entrenador no asignado (otra sede u otra cadena), sin consentimiento, con entrenamiento no visible, de baja, o que es socio de la misma sede, no ve nada; ningún rol de staff ve nutrición.
- El alcance de `CHANGES.md` habla de "medidas solo si el consentimiento las incluye": con PA-03 resuelta, el entrenador **no** ve medidas. La tabla `medida_corporal` todavía no existe; el change que la cree debe nacer sin política para el entrenador.

## Capabilities

### New Capabilities
- `seguimiento-del-entrenador`: ficha del socio en el panel para el entrenador (actividad, entrenamientos visibles, detalle con series, progreso por ejercicio) y comentarios desde el panel.
- `comentarios-en-la-app`: cómo el socio recibe y lee en la app los comentarios de su entrenador (tarjeta en Inicio, pantalla de comentarios, no leídos).

### Modified Capabilities
- `entrenamientos-y-sincronizacion`: se precisan "Quién ve los entrenamientos" (cortes inmediatos, sin récords ni fotos para el entrenador, el entrenador no se ve a sí mismo como socio) y "Comentarios del entrenador" (no comentar lo propio, comentarios que siguen siendo del socio después del corte, estado de lectura).
- `socios-del-gimnasio`: la lista del entrenador enlaza a la ficha del socio y muestra la última actividad visible.

## Impact

- **Base**: nueva migración en `supabase/migrations/` (columna o tabla de lectura de comentarios, RPC de lectura y de marcado, ajuste de `privado.puede_comentar` y de las funciones de visibilidad). Tests nuevos en `supabase/tests/` y casos en la matriz de acceso (`440_matriz_acceso`).
- **Panel** (`apps/web`): rutas `/panel/[cadena]/socios/[socio]` y `/panel/[cadena]/socios/[socio]/entrenamientos/[id]`, acciones de comentario, i18n `es-AR`. Usa los cálculos de `packages/shared` (Epley, volumen) sin duplicarlos.
- **App** (`apps/mobile`): tarjeta en Inicio, pantalla de comentarios y textos en `es-AR`.
- **Governance**: CRÍTICO (RLS, consentimientos, datos de salud). Visual: requiere mockups aprobados antes de `apply`.
- Dependencias cumplidas: C-06, C-14, C-36. No depende de C-39.
