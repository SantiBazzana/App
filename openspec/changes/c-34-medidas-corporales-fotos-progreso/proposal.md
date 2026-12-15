# Proposal

## Why

El socio hoy ve su progreso solo en el gimnasio (series, volumen, récords), pero no puede registrar cómo cambia su cuerpo: peso, % de grasa, perímetros, pliegues y fotos (US-043, RN-PR-06). Son datos que suele medir un profesional y que el socio quiere tener en un solo lugar, privados y suyos (DD-05). Con C-18 y C-31 cerrados, es el último hueco de la épica de Progreso antes de C-33 (profesional externo), que va a poder ver estas medidas.

## What Changes

- **Medidas corporales**: el socio carga una medición por fecha con peso, % de grasa, cintura, cadera, brazo y pierna (todos opcionales, al menos uno), y ve su evolución en un gráfico por medida.
- **Zonas personalizadas**: como cada profesional mide distinto, el socio agrega sus propias zonas con nombre y tipo (perímetro en cm o pliegue cutáneo en mm), por ejemplo «Subescapular» o «Abdomen». Quedan guardadas para las próximas mediciones y también tienen gráfico.
- **Fotos de progreso**: hasta 3 fotos por fecha con pose opcional (frente, perfil, espalda), siempre privadas (RN-PR-06), en un bucket privado `fotos-progreso`, y una vista que compara dos fechas lado a lado.
- **Consentimiento nuevo `medidas_corporales`**, opcional y apagado por defecto, que se pide la primera vez. Retirarlo corta el acceso sin borrar nada. Para menores aplica la regla de la autorización del tutor (ver D3 del diseño).
- **Tarjeta «Cuerpo» en Progreso** con el último peso y su variación, que abre la pantalla de Medidas y Fotos.
- **Solo con conexión**: cargar y ver necesita red; sin red la app lo avisa (no entra al outbox de entrenamientos).
- **Exportación y borrado** (C-25): la exportación incluye mediciones, zonas y fotos (con enlace firmado); el borrado de la cuenta en la cadena elimina todo, archivos incluidos.
- **Política de privacidad versión nueva**: describe medidas y fotos de progreso, que nadie del gimnasio las ve y que nunca entran en el enlace ni en el PDF.
- **Corrección de scope**: `CHANGES.md` decía «medidas visibles para el entrenador con opt-in»; PA-03 se resolvió el 2026-12-01 al revés. El entrenador **no** ve medidas ni fotos; quedan para el profesional de C-33.

## Capabilities

### New Capabilities
- `medidas-corporales`: mediciones por fecha (medidas fijas y zonas personalizadas), validaciones, unidades, gráfico de evolución y acceso solo del titular.
- `fotos-de-progreso`: fotos privadas por fecha con pose, almacenamiento, comparación entre fechas y acceso solo del titular.

### Modified Capabilities
- `consentimientos`: consentimiento opcional nuevo `medidas_corporales`, regla para menores y versión nueva de la política de privacidad.
- `datos-del-titular`: la exportación y el borrado de la cuenta incluyen medidas, zonas y fotos de progreso.
- `progreso-y-estadisticas`: tarjeta «Cuerpo» en la pantalla de Progreso.

## Impact

- **Base**: migración nueva (`supabase/migrations/20270112120000_medidas_fotos_progreso.sql`): valor `medidas_corporales` en `tipo_consentimiento`, tablas `medida_corporal`, `zona_medida`, `valor_zona_medida`, `foto_progreso`, bucket `fotos-progreso`, RPCs y políticas; ajuste de `otorgar_consentimiento` y `revocar_tutor`. Tests pgTAP nuevos.
- **Shared** (`packages/shared`): esquemas Zod, rangos, conversión kg/lb (ya existe), textos legales nuevos.
- **Edge Functions**: `exportar-mis-datos`, `borrar-mi-cuenta` y `limpiar-media-huerfana` suman el bucket nuevo.
- **Móvil**: tarjeta en Progreso, pantallas de Medidas, Nueva medición, Fotos y Comparar; pedido del consentimiento; i18n.
- **Docs**: KB (`04_modelo_de_datos.md`, `03_actores_y_roles.md`, `05_reglas_de_negocio.md`) y scope de C-34 en `CHANGES.md`.
- Sin cambios en el panel web ni en el enlace compartido o el PDF (siguen sin medidas, RN-CO-04).
