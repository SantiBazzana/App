# Proposal

## Why

El socio no tiene forma de mostrarle a su nutricionista o médico lo que registra, salvo capturas de pantalla. C-31 le da un enlace de solo lectura, con vencimiento y revocable, sin que el profesional cree una cuenta (US-062, RN-CO-04). Destraba además el informe PDF (C-32) y la invitación de profesionales (C-33).

## What Changes

- El socio, con `compartir_profesional` vigente, crea un enlace eligiendo rango de fechas, secciones (comidas, fotos de platos, peso, entrenamientos) y vencimiento (7, 15 o 30 días).
- El enlace se muestra una sola vez, para copiarlo o compartirlo por WhatsApp o email; se guarda solo el hash del token.
- El socio ve sus enlaces (estado, vencimiento, aperturas) y los revoca.
- Página pública `/compartido/<token>`: el servidor valida el enlace en cada pedido y muestra solo lo concedido, sin ningún dato editable.
- Retirar `compartir_profesional` anula todos los enlaces de esa cadena.
- Versión nueva de la política de privacidad, que describe los enlaces.

## Capabilities

### New Capabilities
- `enlaces-compartidos`: cómo un socio crea, comparte y revoca enlaces de solo lectura, y qué ve quien los abre.

### Modified Capabilities
- `consentimientos`: retirar `compartir_profesional` anula los enlaces.
- `datos-del-titular`: la exportación y el borrado de cuenta incluyen los enlaces.

## Impact

- **Base**: migración nueva (`enlace_compartido`, límite de intentos, RPC), pgTAP.
- **Web**: página pública `/compartido/<token>` y su regla en el proxy.
- **Móvil**: pantallas de «Compartir con un profesional» desde Perfil; usa `EXPO_PUBLIC_SITIO_URL`.
- **Shared**: esquemas Zod del alcance, texto legal nuevo.
- **Legal**: textos provisorios, a validar antes del lanzamiento (C-49).

Fuera de alcance: PDF (C-32), profesional con cuenta y edición de metas (C-33), fotos de progreso (nunca, RN-PR-06), medidas corporales e historial de peso propio (C-34).
