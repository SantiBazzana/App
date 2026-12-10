# Mockups C-37 · Marca de la cadena en el panel

- Design system revision: 1 (`design-system/tokens.css`, `brand.js`)
- Approval: approved (2026-12-10, by user)
- Datos: ficticios ("Cadena Norte (ficticia)", app "Norte Fit", Julián Jefe Norte, Ana Admin Centro).

## Cómo verlo

Abrí `index.html` en el navegador. La barra punteada de arriba no es parte del producto: elige la pantalla y el tema del panel. También se puede usar la URL: `index.html?p=3&tema=light`.

El color y el logo se pueden cambiar en vivo: el selector de color, el campo hex y el botón de tema de la vista previa funcionan. El contraste imita `aplicarMarca` de `@app/ui-tokens`, y los colores de cada tema salen de `tokens.css`.

## Pantallas

| # | Pantalla | Qué muestra |
|---|---|---|
| 1 | Marca (Jefe) | Formulario con color, logo y nombres de solo lectura, más la vista previa del panel y de la app con los contrastes |
| 2 | Acento oscuro | `#1d3a8a`: el texto sobre el botón es blanco y el acento como texto se ajusta (`#7789b9`), con aviso |
| 3 | Logo nuevo | Logo y color cargados, sin guardar: la vista previa los usa y el marco del panel todavía no |
| 4 | Errores | Color "naranja" y logo SVG, con los mensajes en cada campo |
| 5 | Guardado | Aviso de éxito; la barra superior, la navegación y el botón del panel ya usan la marca nueva |
| 6 | Admin de sede | Sin Marca en la navegación; la URL directa muestra el 403 |

Todas las pantallas se ven a 1440 × 900 y 390 × 844. La 1 también está en tema claro (`1-claro-*`).

## Capturas

`previews/<n>-desktop.png`, `previews/<n>-mobile.png` y `previews/1-claro-*.png`.
