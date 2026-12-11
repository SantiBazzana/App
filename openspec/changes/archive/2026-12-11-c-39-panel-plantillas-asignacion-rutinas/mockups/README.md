# Mockups C-39 · Rutinas del panel: plantillas y asignación

- Design system: revisión 1 (`design-system/`). Los tokens se importan desde `tokens.css`. La base del marco del panel (C-35 a C-38) es la misma que en los mockups aprobados de C-38.
- Archivo: `index.html` (interactivo). Los controles de arriba eligen la pantalla y el tema. También se puede abrir con `?p=<n>&tema=dark|light`.
- Datos ficticios.
- Approval: approved (2026-12-11, by user)

## Pantallas

| # | Pantalla | Quién |
|---|---|---|
| 1 | Rutinas · Mis rutinas: plantillas y rutinas para asignar, con "Asignar" y "Editar" | Entrenadora (Elena E., Centro) |
| 2 | Rutinas · Del gimnasio: editar, duplicar y borrar; pestañas Del gimnasio, Generales y Asignaciones | Admin de sede Centro |
| 3 | Detalle de una plantilla del gimnasio: la entrenadora puede duplicarla o asignarla, pero no editarla | Entrenadora |
| 4 | Editor de una rutina asignada: aviso "Asignada a 1 socio", superserie, objetivos por tipo, error de rango y barra de Guardar fija | Entrenadora |
| 5 | Agregar ejercicios: selección múltiple, General o Del gimnasio | Entrenadora |
| 6 | Asignar a socios: lista de los socios que le comparten su progreso y las rutinas que se van a crear | Entrenadora |
| 6b | Asignar: error de todo o nada (un socio ya la tiene asignada) | Entrenadora |
| 7 | Mis asignaciones y confirmación de desactivar | Entrenadora |
| 8 | Asignaciones de la cadena, solo lectura, con filtros de entrenador y sede | Jefe |
| 9 | Borrar una rutina para asignar que está asignada | Entrenadora |

## Capturas

En `previews/`:
- `<n>-{desktop,mobile}.png`, a 1440 × 900 y 390 × 844;
- `1-claro-desktop.png`, `4-claro-desktop.png` y `6e-claro-desktop.png`;
- `4-barra-fija-{desktop,mobile}.png`: el editor como se ve al abrirlo, con la barra de Guardar fija abajo.

Las capturas de página completa muestran la barra al final. Las de diálogos (5, 7 y 9) son del área visible.

## Verificación

En `verify/`, capturas de la implementación (2026-12-11) con los mismos nombres que `previews/`, más `6b-*` y `7-lista-*`. Resultado: passed (ver `design.md`).

## Ver el mockup

Hay que servir el repo por HTTP, porque `file://` bloquea los estilos. Por ejemplo:

```powershell
npx.cmd http-server . -p 4739
```

Después abrir `http://127.0.0.1:4739/openspec/changes/c-39-panel-plantillas-asignacion-rutinas/mockups/index.html`.
