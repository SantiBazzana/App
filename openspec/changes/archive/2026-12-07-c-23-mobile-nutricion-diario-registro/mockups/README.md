# Mockups · C-23 Diario de comidas

- Design system revision: 1
- Approval: approved (2026-12-07, by user)
- Fuente: `design.md` (D1–D8) y la spec `diario-de-comidas` de este change. Sigue el estilo del mockup aprobado de C-22: el diario reemplaza la tarjeta "Tus metas de hoy" por lo consumido contra la meta.

## Pantallas (`index.html`)

| # | Pantalla | Estado |
|---|---|---|
| 1 | Diario de hoy | Te quedan 809 de 1.850 kcal (día de entreno), barras P/C/G, desayuno y almuerzo |
| 2 | Más abajo | Merienda, cena y colaciones vacías con "Agregar", agua (4 de 8 vasos) y aviso |
| 3 | Otro día | Ayer, sin comidas, meta de descanso, "›" habilitado |
| 4 | Se pasó y borró | "Te pasaste" +300 en ámbar y aviso de deshacer de 5 segundos |
| 5 | Agregar · recientes | Buscador vacío, carga rápida y recientes con "+" |
| 6 | Agregar · resultados | "milanesa" sin acentos y por sinónimo (Nalga cruda) |
| 7 | Detalle · porción | Porciones caseras, cantidad de a ½, vista previa |
| 8 | Detalle · gramos | 180 g de arroz con vista previa |
| 9 | Carga rápida | Nombre y kcal; macros opcionales |
| 10 | Editar un ítem | Cambiar cantidad o porción, o borrar |
| 11 | Sin conexión | Aviso, "Agregar" deshabilitado y "Reintentar" sin perder lo cargado |

Controles: **tema**, **app de** (Cadena Norte o Cadena Sur) y **tamaño de texto**. Por URL: `?theme=light&gym=sur&scale=1.15`.

Datos ficticios: meta de entreno 1.850 kcal (108 g de proteínas, 240 g de carbohidratos, 51 g de grasas, 2.000 ml de agua) y de descanso 1.650 kcal, como en C-22. Alimentos, porciones y kcal del catálogo de C-21.

## Cómo verlo

Serví la raíz del repo por HTTP (por ejemplo `npx http-server -p 8765 -c-1 .`) y abrí `/openspec/changes/c-23-mobile-nutricion-diario-registro/mockups/index.html`.

Capturas en `previews/`:
- `desktop-1440-oscuro-norte.png` y `desktop-1440-claro-sur.png`: página completa a 1440 × 900;
- `mobile-390-viewport.png`: 390 × 844, sin scroll horizontal.
