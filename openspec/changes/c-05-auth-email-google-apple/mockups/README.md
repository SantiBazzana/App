# Mockups · C-05 Ingreso, registro y recuperación

- Design system revision: 1
- Approval: approved (2026-12-01, by user)
- Fuente: `design.md` (D1–D10 y §UI Mockups) y spec `acceso-a-la-cuenta` de este change.

## Pantallas (`index.html`)

| # | Pantalla | Estado |
|---|---|---|
| 1 | Ingreso (app) | Email y contraseña, "Continuar con Apple" y "Continuar con Google" (en Android no aparece Apple) |
| 2 | Ingreso con error y carga | Mismo mensaje para contraseña incorrecta y email inexistente; botón "Ingresando…" |
| 3 | Registro | Nombre, apellido, fecha de nacimiento, sexo, email y contraseña con la política a la vista |
| 4 | Código de verificación | 6 casillas, reenvío con espera, "¿Ya tenés cuenta?" |
| 5 | Recuperar (1/2) | Pedir el código |
| 6 | Recuperar (2/2) | Código y contraseña nueva, con el aviso que no revela cuentas |
| 7 | Panel · `/login` | Marca de la plataforma (provisoria), solo email y contraseña |
| 8 | Panel · `/recuperar-clave` | Mismos pasos que en la app |
| 9 | Panel · `/panel` | Provisorio hasta C-35, protegido por sesión |

Controles: **tema**, **app de** (Cadena Norte o Cadena Sur) y **tamaño de texto**. Por URL: `?theme=light&gym=sur&scale=1.15`.

## Placeholders (TBD)

- Logo y nombre de la plataforma: provisorios (PA-17).
- Gimnasios, personas y emails ficticios (como el seed).
- Los botones de Apple y Google en la app son los nativos de cada proveedor (sus guías de marca definen el aspecto final); en el mockup son aproximados y el ícono de Apple puede no verse en algunos navegadores.

## Cómo verlo

Desde la raíz del repo, serví la carpeta y abrí `openspec/changes/c-05-auth-email-google-apple/mockups/index.html` (importa `design-system/tokens.css` con una ruta relativa).

## Capturas

`previews/`: escritorio 1440 oscuro (Cadena Norte) y claro (Cadena Sur), y móvil 390 oscuro. En los marcos de teléfono, el final de algunas pantallas queda recortado; en la app esas pantallas hacen scroll.
