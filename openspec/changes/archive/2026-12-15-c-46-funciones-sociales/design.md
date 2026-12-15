# Design

## Context

Ver proposal.md (Why). Lo que ya existe y se reutiliza:

- `consentimiento` por cadena con `otorgar_consentimiento` y `retirar_consentimiento` (C-06), que ya vacían datos de otros dominios al retirar.
- `autorizacion_tutor` con `privado.autorizar_tutor` y `privado.revocar_tutor` (C-52).
- `entrenamiento`, `serie` y `record_personal` (C-14); `logro_usuario` (C-41), que solo lee su dueño.
- `aliasSchema` de `packages/shared/src/desafios` (formato del alias).
- La app muestra un entrenamiento terminado en `/sesion/resumen` (no hay historial de entrenamientos navegable) y los logros en `/logros`.

## Goals / Non-Goals

**Goals**: compartir logros y entrenamientos dentro de la cadena sin exponer nada que el socio no haya elegido; que apagarlo borre todo.

**Non-Goals**: reacciones, comentarios, mensajes, texto libre, fotos, push, reportes, ranking social, feed entre cadenas, compartir entrenamientos viejos desde un historial.

## Decisions

### D1. Cuatro tablas cerradas, todo por RPC
`perfil_social (usuario_id, gimnasio_id, alias, alias_normalizado, creado_en)`, PK `(usuario_id, gimnasio_id)`, única `(gimnasio_id, alias_normalizado)` con `privado.normalizar`. `seguimiento_social (gimnasio_id, seguidor_id, seguido_id)`. `bloqueo_social (gimnasio_id, bloqueador_id, bloqueado_id)`. `publicacion_social (id, gimnasio_id, usuario_id, tipo, logro, entrenamiento_id, datos jsonb, creado_en)`, única por `(usuario_id, gimnasio_id, logro)` y por `(usuario_id, entrenamiento_id)`. Seguimientos, bloqueos y publicaciones cuelgan de `perfil_social` con `on delete cascade`: borrar el perfil borra todo de una vez. RLS habilitada y forzada, sin políticas ni grants para `authenticated`: ningún rol lee las tablas; solo las RPC `security definer`.
*Alternativa*: políticas de `select` por fila. Se descarta: las reglas de bloqueo, membresía y consentimiento quedarían repartidas en varias políticas y cualquier consulta directa sería una superficie más.

### D2. «Visible» se define en un solo lugar
`privado.social_visible(p_gimnasio, p_usuario)` = tiene perfil, consentimiento `perfil_social` vigente, membresía de socio activa y, si es menor, autorización del tutor vigente. `privado.social_bloqueo(p_gimnasio, a, b)` mira los dos sentidos. Búsqueda, perfil ajeno, listas, contadores y feed pasan por las dos. El que llama también tiene que ser visible (si no, `SIN_PERFIL_SOCIAL`).

### D3. Activar es una sola operación
`activar_perfil_social(p_gimnasio, p_alias, p_version)` otorga el consentimiento y crea el perfil en la misma transacción; si el alias está en uso (`ALIAS_EN_USO`) no queda consentimiento otorgado. `otorgar_consentimiento` rechaza `perfil_social` para que no exista consentimiento sin perfil. `desactivar` es `retirar_consentimiento(..., 'perfil_social')`, que además borra el perfil (cascada).

### D4. Cascadas por retiro, revocación y borrado
`retirar_consentimiento` borra el perfil al retirar `perfil_social`; `privado.revocar_tutor` lo borra al revocar la autorización de un menor; el borrado de cuenta (C-25) lo incluye. La baja de membresía no borra: solo deja de ser visible (D2).

### D5. Publicación armada por el servidor
`publicar_logro(p_gimnasio, p_logro)` y `publicar_entrenamiento(p_gimnasio, p_entrenamiento)` leen las tablas propias del socio y arman `datos`: `{ganadoEn}` o `{inicio, duracionS, ejercicios, series, volumenKg, records}`. `vista_previa_publicacion` devuelve lo mismo sin guardar. El cliente nunca manda contenido. Zod en `packages/shared` valida la forma al leer; los kg se convierten solo al mostrar, con la preferencia de quien mira.

### D6. Feed por cursor
`feed_social(p_gimnasio, p_antes, p_antes_id)` devuelve hasta 20 publicaciones propias y de seguidos visibles, ordenadas por `(creado_en desc, id desc)`, con el alias actual por `join`. Índice `(gimnasio_id, usuario_id, creado_en desc)`. Sin tabla de feed materializado: a la escala de una cadena no hace falta.

### D7. Búsqueda sin enumeración
`buscar_perfiles_sociales(p_gimnasio, p_texto)`: mínimo 3 caracteres ya recortados, prefijo sobre `alias_normalizado` (con `%` y `_` escapados), máximo 20. Un bloqueado recibe `NO_DISPONIBLE`, igual que un perfil que no existe. El perfil ajeno se pide por un identificador opaco (`perfil_social.id uuid`), nunca por `usuario_id`.

### D8. Alias ofensivo: aviso, sin filtro automático
La activación y el cambio de alias avisan que no puede ser ofensivo y que lo ven los socios del gimnasio; la política de privacidad y el texto del consentimiento lo repiten. No hay lista de palabras ni reportes (decisión del usuario, 2026-12-15): un filtro de palabras falla mucho en los dos sentidos. Queda como riesgo aceptado.

### D9. App
Rutas bajo `/social` (activar, feed, buscar, perfil/[id], seguidores, siguiendo, bloqueados, ajustes) y una hoja de vista previa para «Compartir». Fila «Social» en Perfil. TanStack Query sin persistir en SQLite: lo social no se guarda en el teléfono.

## Risks / Trade-offs

- [Alias ofensivo] → aviso al elegirlo y bloqueo entre socios; sin intervención del gimnasio en este change.
- [Acoso mediante seguimiento] → bloquear corta todo y no se avisa; quitar seguidor.
- [Identificar a alguien por sus horarios de entrenamiento] → la publicación es explícita y muestra la fecha, no la hora ni la sede.
- [Menores] → autorización del tutor, borrado al revocarla.
- [Fuga por una RPC futura] → tablas sin grants y matriz pgTAP que falla si alguien las abre.

## Migration Plan

Dos archivos: el valor nuevo del enum `tipo_consentimiento` en el suyo (como en C-34) y el resto aparte. Es aditiva. Vuelta atrás: quitar las RPC y las cuatro tablas y restaurar `otorgar_consentimiento`, `retirar_consentimiento`, `revocar_tutor`, el borrado y el export.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-15)
- Mockups: `mockups/`
- Approval: approved (2026-12-15, by user)
- Preview: rendered (2026-12-15, `mockups/previews/`)
- Visual verify: passed (2026-12-15, `mockups/verify/`, web a 390×844). Diferencias menores: el feed vacío lleva ícono; el botón «Compartir» de cada logro va debajo de la fecha y no a la derecha; en el feed las publicaciones propias muestran «Borrar publicación»; el buscador tiene la etiqueta «Alias». No se capturó en un teléfono real.
