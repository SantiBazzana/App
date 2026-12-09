# Mockups · C-35 Panel del gimnasio: marco y roles

- Design system revision: 1
- Plan (proposal, design y specs): approved (2026-12-09, by user)
- Approval: approved (2026-12-09, by user)
- Fuente: `design.md` (D1 a D9) y la spec `panel-del-gimnasio` de este change.

## Pantallas (`index.html`)

Cada pantalla se abre con `?p=<id>`.

| # | id | Pantalla | Qué muestra |
|---|---|---|---|
| 1 | `admin` | Inicio: admin de sede | Barra con la marca de la cadena y la persona, navegación por rol (todo salvo Marca, con "Pronto"), saludo, rol y sede, tres números de su alcance y "Lo que viene en el panel" |
| 2 | `jefe` | Inicio: Jefe de Administradores | "Toda la cadena", números de toda la cadena y la sección Marca en la navegación |
| 3 | `entrenador` | Inicio: entrenadora | Navegación de entrenador (Inicio, Socios, Rutinas, Avisos), socios que le comparten su progreso y el aviso de consentimiento |
| 4 | `selector` | Entrada: elegir cadena | `/panel` para quien es staff de dos cadenas: nombre, rol y sede en cada una |
| 5 | `cambio` | Cambiar de cadena | Selector abierto en la barra, con la cadena activa tildada |
| 6 | `menu` | Menú del teléfono | Navegación en un panel lateral (a 390 px) |
| 7 | `componentes` | Componentes base | Tabla (tarjetas en el teléfono), formulario con error, estado vacío e insignias |
| 8 | `sinacceso` | Sin acceso al panel | Lo que ve un socio sin rol de staff |
| 9 | `prohibido` | 403 | Cadena ajena o sección que no corresponde al rol (sin la marca de la cadena) |
| 10 | `suspendida` | Cadena suspendida | Marca de la cadena, sin navegación |

Controles: **pantalla**, **tema** y **cadena** (Norte naranja, Sur celeste o sin color = acento de la plataforma). Por URL: `?p=jefe&theme=light&gym=plataforma`.

## Placeholders (TBD)

- El nombre y el logo de la plataforma son provisorios (PA-17, `design-system/brand.js`): aparecen solo en la entrada y en "Sin acceso".
- Las cadenas "Norte Fit" y "Sur Training", sus colores, las personas, emails y números son ficticios. En el producto salen de `gimnasio`, `perfil`, `membresia` y de las RPC de alcance.
- El logo de la cadena se ve como la inicial sobre el acento (caso "sin logo"); con logo, va la imagen en ese lugar.

## Cómo verlo

Abrí `index.html` en el navegador (o serví la raíz del repo con un servidor estático y abrí `openspec/changes/c-35-web-panel-shell-roles/mockups/index.html`).

## Capturas

En `previews/`: las 10 pantallas a 1440 × 900 (`1440-NN-<id>.png`) y a 390 × 844 (`390-NN-<id>.png`), más Inicio en tema claro (`1440-01-admin-claro.png`) y una cadena sin color (`1440-02-jefe-sin-color.png`).
- Ninguna tiene scroll horizontal.
- En las de 390 px se ocultó la barra de scroll del navegador de escritorio, que un teléfono no tiene.
