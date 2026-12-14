# Mockups C-43 · Avisos, notificaciones, recordatorios y resumen

- Design system: revisión 1 (`design-system/`). Los tokens se importan desde `tokens.css` y la marca de ejemplo desde `brand.js`. El marco del panel es el de C-42; el de la app, el de C-41.
- Fuente: specs `notificaciones-push`, `avisos-del-gimnasio`, `recordatorios` y `resumen-semanal` de este change.
- Datos ficticios. Hoy: domingo 13/12/2026.
- Approval: approved (2026-12-13, by user)

## Panel (`panel.html`)

El selector de arriba elige la pantalla; también `?p=<n>&tema=dark|light`.

| # | Pantalla | Quién |
|---|---|---|
| 1 | Avisos: formulario, vista previa, destinatarios e historial | Jefe |
| 2 | Confirmar el envío (con el número de destinatarios) | Jefe |
| 3 | Avisos con el destino limitado a su sede | Admin de sede |
| 4 | Límite de 5 avisos del día alcanzado | Jefe |
| 5 | Sin avisos enviados | Jefe |
| 6 | Socios en riesgo con el botón "Mandar un aviso a estos socios" | Jefe |
| 7 | Segmento sin socios | Jefe |

## App (`app.html`)

Selector de tema, app de la cadena y tamaño de texto arriba.

| # | Pantalla |
|---|---|
| 1 | Inicio con campana y contador, y tarjeta del resumen |
| 2 | Notificaciones (nuevas y anteriores) |
| 3 | Preferencias de notificaciones |
| 4 | Permiso del teléfono denegado |
| 5 | Recordatorios de entrenar y de registrar comidas |
| 6 | Resumen de la semana |
| 7 | Resumen sin nutrición |
| 8 | Sin notificaciones |

## Capturas

En `previews/`: `panel-<n>-desktop.png` (1440 × 900), `panel-1-mobile.png`, `panel-2-mobile.png` y `panel-6-mobile.png` (390 × 844), y `app-desktop.png` / `app-mobile.png` (página completa).

## Ver el mockup

Desde la raíz del repo:

```powershell
npx.cmd http-server . -p 4743
```

Después abrir `http://127.0.0.1:4743/openspec/changes/c-43-push-avisos-recordatorios-resumen/mockups/panel.html` o `app.html`.
