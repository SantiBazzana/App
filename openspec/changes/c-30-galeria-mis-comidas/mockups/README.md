# Mockups · C-30 Galería "Mis comidas"

- Design system revision: 1
- Approval: approved (2026-12-14, by user)
- Fuente: `design.md` (D1–D8) y la spec `galeria-de-comidas`. Sigue el estilo de los mockups aprobados de C-23, C-29 y C-53.

## Brief

El socio repasa en el teléfono qué comió, con una mano y de a ratos. Lo primero es reconocer el plato y sus kcal; la nota y la hora completan. Usa los tokens y la marca de la cadena, sin imágenes reales.

## Pantallas (`index.html`)

| # | Pantalla |
|---|---|
| 1–4 | Acceso desde Nutrición, grilla por día, filtros combinados, elegir fechas |
| 5–8 | Detalle, detalle sin foto ni datos, editar hora y nota, hora inválida |
| 9–13 | Sin resultados, vacía, sin conexión, borrar la foto, la foto no cargó |

La comida elegida en el filtro siempre queda a la vista. En la grilla, P, C y G son gramos de proteínas, carbohidratos y grasas.

Controles: tema, app de (Cadena Norte o Sur) y tamaño de texto ("Muy grande" pasa la grilla a una columna). Por URL: `?theme=light&gym=sur&scale=1.3`.

## Cómo verlo

Abrí `index.html` en el navegador. Si no toma los estilos, serví la raíz del repo por HTTP (`npx.cmd http-server -p 8765 -c-1 .`) y abrí `/openspec/changes/c-30-galeria-mis-comidas/mockups/index.html`.

## Capturas

`previews/`: página completa a 390×844 y 1440×900, tema claro, texto muy grande y pantallas 2, 3 y 5 sueltas.
