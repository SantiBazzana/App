# Design

## Context

- `compartir_profesional` existe y se otorga y retira desde C-06; `privado.tiene_consentimiento` es por cadena.
- Nutrición y entrenamientos tienen RLS de solo el titular. La página pública no tiene sesión.
- El patrón de página pública con token ya existe (`/autorizar/<token>`, C-52): `noindex`, `referrer: no-referrer`, RPC solo para `service_role`.
- No hay historial de peso propio (llega con C-34): solo `entrenamiento.peso_corporal_kg`.
- Governance **CRÍTICO**: nada de código hasta que el usuario apruebe D1–D9 y los mockups.

## Goals / Non-Goals

**Goals:** enlace de solo lectura, alcance mínimo, corte inmediato. **Non-Goals:** PDF, cuenta de profesional, descarga desde la página.

## Decisions

Todas **aprobadas por el usuario el 2026-12-14**.

- **D1 Datos en vivo dentro de un rango cerrado.** Se guardan fechas «desde» y «hasta» (máximo 366 días, «hasta» no futuro); lo que el socio corrija dentro del rango se ve. Alternativa: foto congelada; duplica datos sensibles.
- **D2 Contenido por sección.** Comidas: por día, ítems con gramos, kcal y macros, totales, agua y la meta vigente. Fotos: solo de platos, con URL firmada de 10 minutos. Peso: el registrado en los entrenamientos del rango. Entrenamientos: fecha, duración, ejercicios, series y volumen. Sin notas ni comentarios (texto libre, puede nombrar terceros). Identidad: solo el nombre.
- **D3 Token de 32 bytes, se guarda SHA-256 y se muestra una sola vez.** Alternativa: guardarlo cifrado para volver a copiarlo; contradice RN-CO-04.
- **D4 La crea el socio por RPC desde la app**, que genera el token en la base y lo devuelve una vez. A diferencia de C-52, acá quien crea es el dueño de los datos. La lectura es una RPC `security definer` solo para `service_role`, que valida hash, vencimiento, revocación, consentimiento, membresía y autorización del menor en cada pedido y arma la respuesta filtrada. La service role queda en el servidor de Next.
- **D5 Cortes.** Vencido, revocado, consentimiento retirado, autorización del tutor revocada o membresía/cadena dada de baja: no abre. Cadena **suspendida**: los enlaces ya creados siguen y no se pueden crear nuevos (modo solo lectura, RN-TE-04). Retirar el consentimiento además marca `revocado_en`. Si se retira `registro_nutricional`, el enlace sigue pero sin comidas, agua ni fotos.
- **D6 Menores: solo con autorización del tutor vigente**, para cualquier sección. Alternativa: prohibirlo hasta C-33; les cierra el uso con nutricionista. Sin fecha de nacimiento tampoco se crean (`FALTA_FECHA_NACIMIENTO`, como C-52).
- **D7 Máximo 5 enlaces vigentes** por persona y cadena.
- **D8 Límite de intentos en la base**: hash de la IP, 30 fallidos en 10 minutos; se purga al día. Con 256 bits adivinar es inviable: el límite protege el servidor. Alternativa: límite en el proxy; no se comparte entre instancias.
- **D9 Política de privacidad versión nueva** (se vuelve a aceptar), porque cambia qué datos pueden salir de la app.

Modelo: `enlace_compartido` (id, usuario_id, gimnasio_id, token_hash único, desde, hasta, secciones, vence_en, revocado_en, accesos, ultimo_acceso_en, creado_en). Columnas en lugar de `alcance` jsonb para que la base valide con restricciones; difiere de la KB, que se actualiza. RLS forzada; el titular solo lee sus filas (sin `token_hash`), sin insert, update ni delete directos. `intento_enlace` sin acceso para `anon`/`authenticated`.

## Risks / Trade-offs

- [El enlace se reenvía a terceros] → vencimiento, revocación, contador de aperturas y aviso al crear.
- [Queda en el historial del navegador o en la vista previa de WhatsApp] → `no-store`, `noindex`, `no-referrer`; la vista previa no muestra datos en el título. Los robots de vista previa suman aperturas: el contador es orientativo y así se rotula.
- [Capturas o copia por el profesional] → inevitable; se avisa al crear.
- [URL firmada de una foto sigue viva tras revocar] → hasta 10 minutos; aceptado.

## Migration Plan

Migración aditiva. Vuelta atrás: quitar tablas y RPC; la ruta responde «no disponible».

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-14)
- Mockups: `mockups/`
- Approval: approved (2026-12-14, by user)
- Preview: rendered (2026-12-14, `mockups/previews/`)
- Visual verify: differences (2026-12-14, `mockups/verify/`; dos menores, abajo)
  - Revisadas en pantalla: app 2, 3, 4, 5, 6 (solo un enlace vigente), 7 (390×844); web 9 y 11 (390 y 1440).
  - Sin revisar en pantalla (cubiertas por tests): app 8 (menor y errores); web 10 (rango sin datos) y 12 (límite de intentos).
  - Menor: en "Enlace creado" el aviso usa el tono informativo del componente existente, no el verde del mockup.
  - Menor: el acento es el de la marca de la cadena del seed (marca blanca), no el del mockup.
