# Mockups · C-51 Una app por cadena

- Design system revision: 1
- Approval: approved (2026-11-30, by user)
- Fuente: `design.md` (D5–D7 y §UI Mockups) y specs `app-de-la-cadena`, `cadena-activa` y `apariencia-y-preferencias` de este change.

## Pantallas (`index.html`)

| # | Pantalla | Estado |
|---|---|---|
| 1 | Bienvenida | Sin sesión, ya con nombre, logo y color del gimnasio (antes usaba la marca de la plataforma) |
| 2 | Todavía no sos parte de <gimnasio> | Con sesión, sin membresía activa en la cadena de la app |
| 3 | Servicio finalizado | Cadena de baja, con o sin sesión |
| 4 | Inicio con servicio suspendido | Aviso fijo; se puede mirar, no modificar |
| 5 | Perfil | Sin "Cambiar de gimnasio"; nombre y preferencias del perfil de esa cadena |

Controles: **tema**, **app de** (Cadena Norte o Cadena Sur) y **tamaño de texto**. Por URL: `?theme=light&gym=sur&scale=1.15`.

## Placeholders (TBD)

- Logo del gimnasio: recuadro provisorio. El real llega con cada cliente (por ejemplo, LEVEL GYM).
- "Cadena Norte" y "Cadena Sur", sus colores y sus personas son ficticios (como el seed).
- El botón "Tengo un código de invitación" de la pantalla 2 queda deshabilitado hasta C-07.

## Cómo verlo

Desde la raíz del repo, serví la carpeta y abrí `openspec/changes/c-51-app-por-cadena/mockups/index.html` (importa `design-system/tokens.css` con una ruta relativa).

## Capturas

`previews/`: escritorio 1440 oscuro (Cadena Norte) y claro (Cadena Sur), y móvil 390 oscuro con texto grande. En móvil con texto grande el marco fijo del teléfono recorta el final de algunas pantallas; en la app esas pantallas hacen scroll.
