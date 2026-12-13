# Mockups C-42 · Métricas y socios en riesgo

- Design system: revisión 1 (`design-system/`). Los tokens se importan desde `tokens.css` y la marca de ejemplo desde `brand.js`. El marco del panel es el de C-41.
- Fuente: specs `metricas-del-gimnasio` y `socios-en-riesgo` de este change.
- Datos ficticios. Hoy: sábado 12/12/2026.
- Approval: approved (2026-12-12, by user)

## Panel (`panel.html`)

El selector de arriba elige la pantalla; también `?p=<n>&tema=dark|light`.

| # | Pantalla | Quién |
|---|---|---|
| 1 | Uso: números destacados, semanas, horarios pico y retención | Jefe |
| 2 | Uso en una cadena de 3 semanas, con retención sin datos | Jefe |
| 3 | Uso con menos de 5 socios activos: sin números | Admin de sede |
| 4 | Socios en riesgo, con el botón para cambiar el umbral | Jefe |
| 5 | Socios en riesgo de Centro, sin botón ni filtro de sede | Admin de sede |
| 6 | Nadie en riesgo | Jefe |
| 7 y 7b | Cambiar el umbral, y valor fuera de rango | Jefe |
| 8 | Los filtros no dan resultados | Jefe |

Los gráficos de barras muestran el valor al pasar el mouse y traen su tabla en "Ver como tabla".

La política de privacidad cambia solo de texto (`design.md` D10), en pantallas que ya existen, así que no tiene mockup.

## Capturas

En `previews/`, a 1440 × 900 (`-desktop`) y 390 × 844 (`-mobile`): `panel-<n>-*.png`, más `panel-1-claro-*` y `panel-4-claro-*`. Son de página completa, salvo las de los diálogos 7 y 7b.

## Ver el mockup

Hay que servir el repo por HTTP, porque `file://` bloquea los estilos en algunos navegadores. Desde la raíz del repo:

```powershell
npx.cmd http-server . -p 4742
```

Después abrir `http://127.0.0.1:4742/openspec/changes/c-42-metricas-socios-en-riesgo/mockups/panel.html`.
