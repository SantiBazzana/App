# Mockups · C-11 Biblioteca de ejercicios en la app

- Design system revision: 1
- Approval: approved (2026-12-02, by user)
- Fuente: `design.md` (D1–D8 y §UI Mockups) y las specs `ejercicios-en-la-app` y `biblioteca-de-ejercicios` de este change.

## Pantallas (`index.html`)

| # | Pantalla | Estado |
|---|---|---|
| 1 | Entrenamiento | Fila nueva "Ejercicios" |
| 2 | Biblioteca | Recientes vacío (hasta C-14) y lista A–Z |
| 3 | Búsqueda | "biceps" sin acentos, con la coincidencia resaltada |
| 4 | Filtros activos | Mancuerna + Hombros y Trapecios, con "Limpiar" |
| 5 | Hoja de filtro | Músculo, selección múltiple (equipamiento es igual) |
| 6 | Sin resultados | "Crear" con el nombre ya escrito |
| 7 | Sin conexión | "Reintentar" |
| 8 | Ficha de un global | Sin imagen (PA-04), solo "Duplicar" |
| 9 | Ficha de un personal | Con foto y menú "⋯" |
| 10 | Acciones de un personal | Editar, duplicar y borrar |
| 11 | Confirmar el borrado | Diálogo |
| 12 | Cadena suspendida | Lectura sí, "Duplicar" deshabilitado |
| 13 | Nuevo ejercicio | Vacío, "Guardar" deshabilitado |
| 14 | Nombre repetido | Error bajo el campo |
| 15 | Elegir el tipo | Los 8 tipos con lo que registra cada uno |

Controles: **tema**, **app de** (Cadena Norte o Cadena Sur) y **tamaño de texto**. Por URL: `?theme=light&gym=sur&scale=1.15`.

## Placeholders (TBD)

- Los globales no tienen imagen mientras siga abierta PA-04: se ve el marcador con la inicial del músculo primario.
- La foto del ejercicio personal es ilustrativa.
- Nombres de ejercicios, gimnasios e instrucciones ficticios.

## Cómo verlo

Desde la raíz del repo, serví la carpeta (por ejemplo `npx http-server -p 4180 .`) y abrí `openspec/changes/c-11-mobile-biblioteca-ejercicios/mockups/index.html`.

## Capturas

En `previews/`, sin scroll horizontal:
- escritorio 1440 oscuro (Cadena Norte);
- escritorio 1440 claro (Cadena Sur);
- móvil 390 oscuro.
