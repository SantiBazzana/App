# Mockups · C-08 Superadmin mínimo: cadenas, invitaciones y alta masiva

- Design system revision: 1
- Plan (proposal, design y specs): approved (2026-12-05, by user)
- Approval: approved (2026-12-05, by user)
- Fuente: `design.md` (D1, D5–D10) y las specs `plataforma-superadmin`, `alta-masiva-de-socios` y `mails-transaccionales` de este change.

## Pantallas (`index.html`)

Cada pantalla se abre con `?p=<id>`.

| # | id | Pantalla | Qué muestra |
|---|---|---|---|
| 1 | `cadenas` | Cadenas | Lista con el plan, el estado, las sedes, los socios y los Jefes, y "Nueva cadena". En móvil se ve como tarjetas. |
| 2 | `nueva` | Nueva cadena | Nombre, identificador (con el error de "ya está en uso") y plan |
| 3 | `marca` | Cadena: datos y marca | Nombre de la app, color de acento, logo (sin SVG), plan, vista previa en oscuro y claro y aviso de contraste |
| 4 | `sedes` | Cadena: sedes y Jefes | Cerrar y reabrir sedes, agregar sede, Jefes (no se puede dar de baja al último), "Sumar Jefe" con el aviso de la cuenta nueva |
| 5 | `invitaciones` | Cadena: invitaciones | Crear (rol, sede, usos, vencimiento), lista con estados, QR, "Descargar PNG", "Copiar enlace" y "Revocar" |
| 6 | `alta` | Alta masiva: revisar | Pasos, totales (listas, con error, ya son socios, ya invitadas), filas salteadas con su motivo, "Invitar a N personas" y lotes anteriores |
| 7 | `lote` | Alta masiva: avance | Sumadas, pendientes, sin enviar, error y vencidas, barra de avance, filtros, reenvío (con la espera de 10 min) y "Reenviar y renovar" |
| 8 | `registro` | Registro de acciones | Fecha, autor, acción, cadena y detalle sin datos personales |
| 9 | `prohibido` | 403 | Lo que ve alguien con sesión que no es superadmin |
| 10 | `mail` | Mail de invitación | Marca de la cadena, saludo, pasos, código y botón. Siempre en tema claro. |

Controles: **pantalla** y **tema**. Por URL: `?p=lote&theme=light`.

## Placeholders (TBD)

- El nombre y el logo de la plataforma son provisorios (PA-17, `design-system/brand.js`).
- La URL pública del sitio (`NEXT_PUBLIC_SITIO_URL`) todavía no existe: el QR y el enlace usan `sitio.ejemplo.test`.
- El QR del mockup es ilustrativo. En el producto se genera a partir de la URL de la invitación.
- La marca "Norte Fit" (#ff7a3d) es un ejemplo: en el producto sale de la tabla `gimnasio`.
- Las cadenas, personas, emails y códigos son ficticios.

## Cómo verlo

Desde la raíz del repo, serví la carpeta con cualquier servidor estático y abrí `openspec/changes/c-08-superadmin-minimo-gimnasios-invitaciones/mockups/index.html`.

## Capturas

En `previews/` están las 10 pantallas a 1440 × 900 (`1440-NN-<id>.png`) y a 390 × 844 (`390-NN-<id>.png`), más el avance en tema claro (`1440-07-lote-claro.png`).
- Todas en tema oscuro, salvo el mail.
- Ninguna tiene scroll horizontal y ningún contenido se sale de su tarjeta.
