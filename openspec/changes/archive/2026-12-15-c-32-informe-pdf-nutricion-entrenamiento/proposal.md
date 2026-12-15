# Proposal

## Why

Con C-31 el socio comparte un enlace, pero muchos nutricionistas y médicos trabajan con un archivo que guardan en la historia clínica, imprimen o reenvían, y que no depende de que un enlace siga vigente. US-062 y RN-CO-05 piden un informe PDF de un rango de fechas con fotos de platos, detalle de comidas, totales diarios, promedios semanales, peso corporal y resumen de entrenamientos.

## What Changes

- El socio, con `compartir_profesional` vigente, elige rango de fechas y secciones (las mismas de C-31: comidas, fotos de platos, peso, entrenamientos) y genera un PDF desde «Compartir con un profesional».
- La Edge Function `generar-informe` arma el PDF en el servidor con los datos del socio en la cadena activa, solo dentro del rango y del alcance elegido, y lo devuelve; la app lo abre con la hoja de compartir del sistema (WhatsApp, mail, Archivos).
- El PDF tiene portada (nombre, cadena, rango, fecha de generación, aviso de confidencialidad), promedios semanales, días con comidas, totales contra la meta y fotos de platos, peso del rango y resumen de entrenamientos.
- Mismos cortes que el enlace: consentimiento, autorización del tutor para menores, membresía activa; sin registro nutricional vigente no salen comidas, agua ni fotos.
- Tope de pedidos por persona y cadena, y de tamaño (rango y cantidad de fotos).
- Versión nueva de la política de privacidad que describe el informe.

## Capabilities

### New Capabilities
- `informe-pdf`: cómo el socio genera un informe PDF de un rango y un alcance, qué contiene, qué nunca contiene y cuándo no se puede generar.

### Modified Capabilities
- `consentimientos`: la política de privacidad describe el informe PDF (versión nueva, se vuelve a aceptar).

## Impact

- **Base**: migración nueva que separa el armado de datos de `leer_enlace_compartido` para reusarlo, RPC `datos_informe` solo para `service_role` y tabla privada de pedidos para el tope; pgTAP.
- **Edge Functions**: `generar-informe` con `pdf-lib` (dependencia nueva en Deno), tests de integración.
- **Shared**: esquemas Zod del pedido, promedios semanales y armado del contenido del informe; texto legal nuevo.
- **Móvil**: pantalla «Informe PDF» desde «Compartir con un profesional»; guarda el archivo en la caché y abre la hoja de compartir.
- **KB**: Flujo 5 paso 2 (sin archivo temporal en el servidor, si se aprueba D2).

Fuera de alcance: profesional con cuenta (C-33), medidas corporales y fotos de progreso (C-34; las fotos de progreso nunca), descarga del PDF desde la página del enlace, informes programados o enviados por mail.
