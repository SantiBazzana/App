# Proposal

## Why

C-27 y C-28 dejaron listos el bucket privado, la cuota y el análisis con IA, pero el socio todavía no tiene cómo usarlos: no hay pantallas para sacar la foto ni para confirmar el resultado (US-060).

## What Changes

- Captura o selección de la foto del plato desde la pantalla "Agregar" de un momento, con vista previa: "Usar esta foto" o "Sacar otra". Descartarla no sube nada ni consume cuota.
- Pedido del consentimiento `fotos_ia` antes del primer análisis (RN-IA-01).
- Compresión en el teléfono (lado mayor <= 1024 px, JPEG 0,7), registro, subida y pedido del análisis.
- Pantalla de resultado: lista editable (gramos, quitar, sumar un alimento), macros recalculados, preguntas por lo que no se ve, aviso de estimación.
- Guardado solo tras confirmar, con `origen = ia` y la foto vinculada, mediante una RPC nueva (hoy la base no deja que el teléfono cree ítems `ia`).
- Estados: analizando, reintentando, sin alimentos, cuota agotada, error y sin conexión; siempre con salida a la carga manual.
- "Fotos por revisar" en el diario, para retomar un análisis que terminó después.
- La bandeja de Notificaciones muestra los avisos de análisis terminado (hoy solo salen por push).

Fuera de alcance: galería "Mis comidas" (C-30), elección del modelo (C-28b), carga sin conexión.

## Capabilities

### New Capabilities
- `foto-del-plato-en-la-app`: captura, análisis, revisión y confirmación de la foto de un plato desde la app del socio.

### Modified Capabilities
- `registro-nutricional`: los ítems de origen IA se crean solo al confirmar una foto propia analizada.
- `notificaciones-push`: la pantalla Notificaciones incluye los análisis de comida terminados y los abre.

## Impact

- `apps/mobile`: rutas nuevas en `nutricion/`, acceso en `agregar`, tarjeta en el diario, i18n, destino de push, texto del permiso de fotos en `app.config.ts`. Sin dependencias nuevas (`expo-image-picker` y `expo-image-manipulator` ya están).
- `packages/shared`: recálculo de macros por gramos y armado de los ítems a confirmar.
- `supabase`: una migración (`fecha_local` y `momento` en `foto_comida`, RPC `confirmar_comida_ia` y `fotos_por_revisar`, bandeja) con pgTAP. Sin cambios en las políticas RLS existentes.
