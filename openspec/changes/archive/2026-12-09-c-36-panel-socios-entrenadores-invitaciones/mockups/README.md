# Mockups C-36 · Socios, equipo, invitaciones y sedes

- Design system: revisión 1 (`design-system/tokens.css`, `brand.js`). Reusa el marco y los componentes del mockup aprobado de C-35.
- Abrir `index.html` servido desde la raíz del repo (las rutas a `design-system/` son relativas). El selector de arriba cambia pantalla, tema y cadena. Parámetros: `?p=<pantalla>&theme=dark|light&gym=norte|sur`.
- Datos y nombres ficticios. El QR es un dibujo de ejemplo y no se puede escanear.
- 2026-12-09: se sacó el QR fijo por sede (cartel imprimible y regenerar) por decisión del usuario; lo reemplaza el código de mostrador de C-07 abierto desde el panel.

| # | Pantalla (`p=`) | Quién |
|---|---|---|
| 1 | `socios`: listado con filtros y paginación | admin de sede |
| 2 | `buscar`: búsqueda con un socio dado de baja | admin de sede |
| 3 | `invitar`: invitar por email | admin de sede |
| 4 | `enlace`: enlace y QR de un uso | admin de sede |
| 5 | `baja`: confirmar la baja (no borra datos) | admin de sede |
| 6 | `invitaciones`: pendientes, con reenviar y revocar | admin de sede |
| 7 | `lotes`: altas masivas | admin de sede |
| 8 | `alta`: revisión del CSV (incluye "sede fuera de tu alcance") | admin de sede |
| 9 | `lote`: avance de un lote | admin de sede |
| 10 | `mostrador`: código de mostrador, elegir sede | admin de sede |
| 11 | `mostrador-abierto`: código grande, QR, renovación y personas sumadas | admin de sede |
| 12 | `mostrador-movil`: elegir entre varias sedes | jefe |
| 13 | `entrenador`: socios en solo lectura | entrenadora |
| 14 | `vacio`: sede sin socios | admin de sede |
| 15 | `equipo`: equipo de la cadena | jefe |
| 16 | `sumar`: sumar al equipo | jefe |
| 17 | `equipo-admin`: equipo de su sede | admin de sede |
| 18 | `sedes`: sedes activas y cerradas | jefe |
| 19 | `sede-editar`: editar o crear una sede | jefe o admin |
| 20 | `cerrar-sede`: confirmar cierre | jefe |

Capturas en `previews/` a 1440 × 900 y 390 × 844 (más Socios y el código de mostrador en tema claro), sin scroll horizontal ni errores de consola.

Approval: approved (2026-12-09, by user), las 20 pantallas
