# Mockups · C-25 Exportar mis datos y borrar mi cuenta

- Design system revision: 1
- Approval: approved (2026-12-08, by user)
- Fuente: `design.md` (D3 a D7) y la spec `datos-del-titular` de este change. Sigue el estilo de los mockups aprobados de C-06 (Privacidad) y C-24 (estilos, listas y avisos).

## Pantallas (`index.html`)

| # | Pantalla | Estado |
|---|---|---|
| 1 | Privacidad | Sección nueva "Tus datos" al final: Exportar y Borrar (en rojo) |
| 2 | Exportar | Qué incluye y "Preparar el archivo" |
| 3 | Exportar · pendientes | Aviso de 1 entrenamiento sin sincronizar; "Preparar igual" |
| 4 | Exportar · listo | Compartir o abrir; el enlace y las fotos vencen en 15 minutos |
| 5 | Exportar · error | Límite de una exportación cada 5 minutos |
| 6 | Borrar · paso 1 | Qué se borra, que no se puede deshacer, exportar primero |
| 7 | Borrar · personal | Entrenadora: primero le tienen que quitar el rol |
| 8 | Borrar · paso 2 con email | Reingreso con la contraseña; el email no se cambia |
| 9 | Borrar · paso 2 con Google | Reingreso con Google (igual con Apple); otra cuenta no sigue |
| 10 | Borrar · paso 3 | Escribir "BORRAR"; botón rojo |
| 11 | Borrando | Sin botones, para no cortarlo a mitad |
| 12 | Listo | Bienvenida con la confirmación |
| 13 | Sin conexión | Aviso; no se puede seguir |

Controles: **tema**, **app de** (Cadena Norte o Cadena Sur) y **tamaño de texto**. Por URL: `?theme=light&gym=sur&scale=1.15`.

Datos ficticios (`lucia.prueba@ejemplo.test`).

## Cómo verlo

Serví la raíz del repo por HTTP (por ejemplo `npx http-server -p 8765 -c-1 .`) y abrí `/openspec/changes/c-25-exportar-datos-borrar-cuenta/mockups/index.html`.

Capturas en `previews/`:
- `desktop-1440-oscuro-norte.png` y `desktop-1440-claro-sur.png`: página completa a 1440 × 900;
- `mobile-390-viewport.png`: 390 × 844, sin scroll horizontal.
