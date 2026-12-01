# Mockups · C-07 Invitaciones: canje y código de mostrador

- Design system revision: 1
- Approval: approved (2026-12-01, by user)
- Fuente: `design.md` (D2, D7–D9 y §UI Mockups) y specs `canje-de-invitaciones`, `invitaciones-a-la-cadena` y `app-de-la-cadena` de este change.

## Pantallas (`index.html`)

| # | Pantalla | Estado |
|---|---|---|
| 1 | Ingresar código (socio) | Campo del código con el botón de QR al lado |
| 2 | Error y carga | Código vencido; botón "Uniéndote…"; un código de otro gimnasio muestra "No encontramos ese código" |
| 3 | Escanear el QR | Cámara con marco y "Escribir el código" |
| 4 | Sin permiso de cámara | Escribir el código o abrir la configuración |
| 5 | Todavía no sos parte | Botón "Tengo un código de invitación" activo |
| 6 | Perfil del admin | Fila "Generar código de invitación" (solo Jefe y admins de sede) |
| 7 | Elegir la sede | Solo si tiene más de una |
| 8 | Código de mostrador | QR, código grande, "Activo · usos ilimitados" y "Cerrar código" |
| 9 | Web `/invitacion/<código>` | Pasos para sumarse; no revela si el código existe |

Controles: **tema**, **app de** (Cadena Norte o Cadena Sur) y **tamaño de texto**. Por URL: `?theme=light&gym=sur&scale=1.15`.

## Placeholders (TBD)

- El QR es ilustrativo: en la app se genera a partir del enlace `/invitacion/<código>`.
- Enlaces a App Store y Google Play: C-49.
- Gimnasios, personas y códigos ficticios (como el seed).

## Cómo verlo

Desde la raíz del repo, serví la carpeta y abrí `openspec/changes/c-07-invitaciones-canje-alta/mockups/index.html`.

## Capturas

`previews/`: escritorio 1440 oscuro (Cadena Norte) y claro (Cadena Sur), y móvil 390 oscuro, sin scroll horizontal.
