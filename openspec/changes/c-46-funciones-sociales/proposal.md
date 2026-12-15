# Proposal

## Why

Hoy cada socio entrena solo: ve su progreso, sus logros y los desafíos de la cadena, pero no tiene forma de compartir un logro con la gente del gimnasio ni de ver cómo les va a los demás. Las funciones sociales (US-111) suman motivación y retención, pero son lo más delicado del producto en privacidad: tienen que ser opcionales, quedar adentro de la cadena y estar apagadas hasta que el socio las active (RN-MO-03, RN-GL-02). Este change las arma con el menor alcance que sirve y deja afuera todo lo que pueda exponer datos de más.

## What Changes

- **Consentimiento nuevo `perfil_social`**, por cadena como los demás (RN-CO-07). Sin él, el socio no existe para el resto. Se otorga y se retira desde la app; retirarlo corta todo de inmediato (RN-CO-03).
- **Perfil social**: solo un alias elegido por el socio, único en la cadena sin distinguir mayúsculas ni acentos. Tiene el formato del alias de los desafíos (de 3 a 20 caracteres entre letras, números, espacio, punto y guiones) pero es otro dato: el de cada desafío sigue igual. Al elegirlo, la app avisa que lo ven los socios del gimnasio y que no puede ser ofensivo ni llevar el nombre completo. Nunca aparecen el nombre real, una foto, la edad ni las medidas.
- **Buscar y seguir**: se busca por alias (desde 3 letras, solo entre socios de la misma cadena con perfil social activo) y se sigue con un toque, sin aprobación. El socio puede quitar a un seguidor y bloquear a otro; el bloqueo corta el seguimiento en los dos sentidos, oculta a cada uno del otro y no se avisa.
- **Compartir de forma explícita**: botón «Compartir» en un logro ganado y en un entrenamiento terminado. Antes de publicar, la app muestra exactamente lo que van a ver. La publicación es una vista fija armada por el servidor y sin texto libre: el logro con su fecha, o la fecha, duración, cantidad de ejercicios, series, volumen y récords del entrenamiento. Editar o borrar el entrenamiento después no cambia lo publicado; el autor puede borrar la publicación cuando quiera. Lo ven solo sus seguidores, en un feed.
- **Sin reacciones ni comentarios** en este change.
- **Nada de nutrición, fotos ni medidas corporales** entra en lo social, ni siquiera como dato derivado.
- **Retirar el consentimiento** borra las publicaciones, los seguimientos y los bloqueos del socio y libera su alias.
- **Menores**: un socio menor de 18 necesita la autorización vigente de su tutor para activar el perfil social (como las medidas corporales, C-34); si el tutor la revoca, pasa lo mismo que al retirar el consentimiento.
- **Moderación**: solo el bloqueo. El gimnasio no recibe reportes ni ve nada de lo social.
- **Datos del titular**: el export y el borrado de cuenta incluyen lo social (ley 25.326).
- **Dónde está en la app**: una fila «Social» en Perfil lleva a la activación o, si ya está activo, al feed, la búsqueda, seguidores, siguiendo y ajustes. Las cuatro pestañas no cambian.
- Solo con conexión: lo social no se guarda ni se lee sin red.

## Capabilities

### New Capabilities
- `perfil-social`: consentimiento, alias único por cadena, activación, cambio de alias, desactivación y qué se borra al retirarlo.
- `seguimiento-social`: búsqueda por alias, seguir, dejar de seguir, quitar seguidor y bloquear, siempre dentro de la cadena.
- `publicaciones-sociales`: compartir un logro o un entrenamiento, vista fija armada por el servidor, feed de los seguidores y borrado por el autor.
- `social-en-la-app`: pantallas de Social (activación, feed, búsqueda, perfil de otro socio, seguidores, siguiendo, bloqueados, ajustes) y los botones «Compartir».

### Modified Capabilities
- `consentimientos`: nuevo tipo `perfil_social` por cadena, con la misma historia inmutable y el mismo retiro inmediato.
- `autorizacion-del-tutor`: el perfil social de un menor exige la autorización vigente de su tutor.
- `datos-del-titular`: el export y el borrado de cuenta incluyen perfil, seguimientos, bloqueos y publicaciones.
- `aislamiento-entre-cadenas`: la matriz de acceso incorpora las tablas sociales (nadie las lee desde otra cadena ni desde un rol de staff).

## Impact

- **Base**: migración nueva con `perfil_social`, `seguimiento_social`, `bloqueo_social` y `publicacion_social`, todas con RLS forzada y lectura solo por RPC; valor nuevo `perfil_social` en `tipo_consentimiento`; RPC para activar, cambiar alias, buscar, seguir, bloquear, publicar, borrar y leer el feed; limpieza al retirar el consentimiento, al revocar la autorización del tutor y al borrar la cuenta; ajuste del export. pgTAP de aislamiento entre cadenas y roles, de «sin consentimiento sos invisible», de bloqueo y de retiro.
- **Shared**: Zod del alias (reusa `aliasSchema`) y de la vista fija de la publicación (campos cerrados), textos.
- **Móvil**: pantallas de Social bajo `/social`, fila en Perfil, botón «Compartir» en logros y entrenamientos.
- **Web**: sin pantallas nuevas.
- **KB**: modelo de datos, RN-MO-03 y RN-GL-02 detalladas, US-111, matriz de roles, política de privacidad.
- **Gobernanza**: ALTO. No se escribe código hasta que apruebes la propuesta y los mockups.

Fuera de alcance: reacciones y comentarios, mensajes directos, texto libre o fotos en publicaciones, notificaciones de seguidores nuevos, ranking social, reportes al gimnasio, funciones sociales entre cadenas y métricas de adopción en el panel.
