# Mockups · C-24 Alimentos y recetas propios

- Design system revision: 1
- Approval: approved (2026-12-07, by user)
- Fuente: `design.md` (D1–D6) y las specs `alimentos-propios-en-la-app`, `alimentos-y-recetas` y `registro-nutricional` de este change. Sigue el estilo del mockup aprobado de C-23 (mismos estilos, buscador, detalle y vista previa).

## Pantallas (`index.html`)

| # | Pantalla | Estado |
|---|---|---|
| 1 | Entrada desde Nutrición | "Mis alimentos y recetas" al final del diario, debajo del agua |
| 2 | Mis alimentos y recetas | Con 2 recetas y 3 alimentos; crear desde cada sección |
| 3 | Mis alimentos y recetas · vacía | Las dos secciones vacías con explicación y botón |
| 4 | Nuevo alimento | Alfajor de maicena: unidad de 50 g, 230 kcal → 460 kcal cada 100 g; opcionales plegados |
| 5 | Aviso de kcal y macros | 300 kcal contra 165 por macros: aviso ámbar y "Guardar igual" |
| 6 | Editar · fuera de límites | 100 kcal en 10 g = 1.000 kcal cada 100 g: no se guarda; "Dar de baja" |
| 7 | Receta | Tarta de verdura, 4 porciones, 4 ingredientes en gramos, 250 kcal por porción |
| 8 | Agregar ingrediente | Búsqueda "acelga" y hoja con los gramos |
| 9 | Agregar · crear | "Crear alimento" y "Crear receta" arriba de los recientes |
| 10 | Agregar · resultados | "tarta": primero tus recetas, después los alimentos |
| 11 | Detalle de receta | 1½ porción de 250 kcal = 375 kcal, de a ½ |
| 12 | Sin conexión | Aviso, "Guardar" deshabilitado, lo cargado se conserva |

Controles: **tema**, **app de** (Cadena Norte o Cadena Sur) y **tamaño de texto**. Por URL: `?theme=light&gym=sur&scale=1.15`.

Datos ficticios. Ejemplos de las specs del change; alimentos y valores del catálogo de C-21.

## Cómo verlo

Serví la raíz del repo por HTTP (por ejemplo `npx http-server -p 8765 -c-1 .`) y abrí `/openspec/changes/c-24-alimentos-recetas-personalizados/mockups/index.html`.

Capturas en `previews/`:
- `desktop-1440-oscuro-norte.png` y `desktop-1440-claro-sur.png`: página completa a 1440 × 900;
- `mobile-390-viewport.png`: 390 × 844, sin scroll horizontal.
