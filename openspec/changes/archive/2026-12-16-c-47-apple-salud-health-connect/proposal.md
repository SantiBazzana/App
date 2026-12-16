# Proposal

> **DESCARTADO por el usuario el 2026-12-16, sin implementar.** Las specs de esta carpeta no se aplicaron a `openspec/specs/`. Se guarda como referencia.

## Why

El socio que ya se pesa con una balanza conectada, o que lleva el teléfono encima todo el día, tiene su peso y sus pasos en Apple Salud o en Google Health Connect, y hoy los tiene que volver a escribir a mano (US-112). Con las medidas corporales (C-34) y el modo sin conexión (C-15) cerrados, la app ya tiene dónde poner esos datos.

## What Changes

- **Conexión opcional con la salud del teléfono**: Apple Salud en iPhone y Health Connect en Android. Está apagada por defecto, es solo de lectura y pide dos datos: peso y pasos.
- **Peso**: al abrir la app se traen los pesos de los últimos 30 días y se guardan como mediciones del socio, un peso por día. Lo que el socio cargó a mano nunca se pisa, y un peso importado que borró no vuelve a aparecer.
- **Pasos**: una tarjeta en Progreso muestra los pasos de hoy y los de los últimos 7 días. Se leen del teléfono en el momento y **no se suben al servidor**.
- **Consentimiento nuevo `salud_telefono`**, aparte del permiso que muestra el sistema. Retirarlo corta la lectura en el momento. Para menores aplica la misma regla que las medidas (autorización del tutor).
- **Origen visible**: un peso importado dice de dónde vino. Si el socio lo edita, pasa a ser manual.
- **Política de privacidad, versión nueva**, que todos vuelven a aceptar.
- **BREAKING (Android)**: la app pasa a necesitar Android 8 o más nuevo. Hoy se instala desde Android 7; Health Connect no funciona ahí.
- **Fuera de este change**: escribir datos en Apple Salud o Health Connect, leer en segundo plano, y otros datos (sueño, ritmo cardíaco, calorías, % de grasa, entrenamientos).

## Capabilities

### New Capabilities
- `salud-del-telefono`: conexión con Apple Salud y Health Connect, permisos, lectura de peso y pasos, sincronización y desconexión.

### Modified Capabilities
- `medidas-corporales`: origen del peso, importación sin duplicados y prioridad de lo cargado a mano.
- `consentimientos`: consentimiento opcional `salud_telefono`, regla para menores y versión nueva de la política de privacidad.
- `datos-del-titular`: la exportación y el borrado incluyen el origen de los pesos y los descartes.
- `progreso-y-estadisticas`: tarjeta «Pasos» en Progreso.

## Impact

- **Base**: migraciones nuevas para el valor `salud_telefono` de `tipo_consentimiento`, las columnas de origen en `medida_corporal`, la tabla `peso_salud_descartado` (con RLS) y la RPC `importar_pesos_salud`; cambios en `guardar_medida`, `borrar_medida`, `otorgar_consentimiento`, `revocar_tutor` y en la exportación y el borrado (titular y cadena). Tests pgTAP nuevos.
- **Shared**: elección del peso de cada día, esquemas Zod y textos legales.
- **Móvil**: dos librerías nativas nuevas y su configuración, pantalla «Salud del teléfono», tarjeta de Pasos, marca de origen en Medidas e i18n.
- **Builds**: hace falta un development build; la conexión real no funciona en Expo Go ni en la web. Cada cadena tiene que habilitar HealthKit en su cuenta de Apple y completar la declaración de apps de salud en Google Play.
- **Docs**: KB (reglas, modelo, US-112), `docs/lanzamiento/tiendas.md` y `docs/lanzamiento/checklist.md`.
- Sin cambios en el panel web. El enlace compartido y el PDF siguen sin medidas corporales.
