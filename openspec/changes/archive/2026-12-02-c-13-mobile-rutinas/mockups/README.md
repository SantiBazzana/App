# Mockups · C-13 Rutinas en la app

- Design system revision: 1
- Approval: approved (2026-12-02, by user)
- Fuente: `design.md` (D1–D12 y §UI Mockups) y las specs `rutinas-en-la-app` y `rutinas-y-plantillas` de este change.

## Pantallas (`index.html`)

| # | Pantalla | Estado |
|---|---|---|
| 1 | Entrenamiento | "De tu entrenador" primero, carpetas plegables, "Nueva rutina" y "Explorar" |
| 2 | Sin rutinas | Estado vacío con "Nueva rutina" y "Explorar plantillas" |
| 3 | Nueva carpeta | Diálogo, hasta 60 caracteres |
| 4 | Borrar una carpeta | Las rutinas quedan sin carpeta |
| 5 | Rutina propia | Superserie, ejercicio borrado de la biblioteca, "Empezar rutina" deshabilitado hasta C-16 |
| 6 | Acciones de la rutina | Editar, duplicar, mover a carpeta y borrar |
| 7 | Mover a carpeta | Con "Sin carpeta" y "Nueva carpeta" |
| 8 | Confirmar el borrado | Diálogo |
| 9 | Rutina asignada | Etiqueta del entrenador, solo lectura, "Copiar para editarla" |
| 10 | Cadena suspendida | Lectura sí, copiar deshabilitado |
| 11 | Explorar · Generales | Plantillas de la plataforma |
| 12 | Explorar · De entrenadores | Agrupadas por entrenador ("Elena E.") |
| 13 | Plantilla | "Copiar a Mis rutinas" |
| 14 | La copia | Se abre como rutina propia, con aviso |
| 15 | Editor | Nombre, notas, ejercicios y superserie |
| 16 | Elegir ejercicios | La biblioteca de C-11 en selección múltiple |
| 17 | Objetivos | Series, repeticiones fijas o rango, peso en la unidad del socio, descanso |
| 18 | Error y otro tipo | Rango invertido; ejercicio de duración sin repeticiones |
| 19 | Opciones del ejercicio | Objetivos, superserie, subir y bajar, quitar |
| 20 | Reordenar | Arrastre manteniendo presionado |
| 21 | Salir sin guardar | Descartar los cambios |
| 22 | Sin conexión | "Reintentar" |

Controles: **tema**, **app de** (Cadena Norte o Cadena Sur) y **tamaño de texto**. Por URL: `?theme=light&gym=sur&scale=1.15`.

## Placeholders (TBD)

- Los ejercicios no tienen imagen mientras siga abierta PA-04: se ve el marcador con una inicial.
- Gimnasios, personas, rutinas y ejercicios son ficticios. Los del seed: "Plan de Santiago · Semana 1", "Fuerza base 3 días" (Elena E.), "Mi rutina de piernas" y las plantillas generales.
- Las plantillas de "Ezequiel E." en la pantalla 12 son ilustrativas: no están en el seed.

## Cómo verlo

Desde la raíz del repo, serví la carpeta (por ejemplo `npx http-server -p 4180 .`) y abrí `openspec/changes/c-13-mobile-rutinas/mockups/index.html`. Abierto como archivo, el navegador puede no cargar `design-system/tokens.css`.

## Capturas

En `previews/`, sin scroll horizontal:
- escritorio 1440 × 900 oscuro (Cadena Norte), página completa y primera vista;
- escritorio 1440 claro (Cadena Sur);
- móvil 390 × 844 oscuro (Cadena Norte), página completa y una vista;
- móvil 390 claro (Cadena Sur).
