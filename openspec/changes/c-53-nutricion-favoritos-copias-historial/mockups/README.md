# Mockups C-53 · Favoritos, comidas guardadas, copias e historial

- Design system: revisión 1 (`design-system/tokens.css`, `brand.js`).
- Approval: approved (2026-12-08, by user)
- Preview: rendered (2026-12-08)
  - `previews/desktop-1440.png`: oscuro, Cadena Norte.
  - `previews/mobile-390.png`: oscuro, Cadena Norte.
  - `previews/desktop-1440-claro-sur.png`: claro, Cadena Sur.

## Pantallas (`index.html`)

| # | Pantalla | Spec |
|---|---|---|
| 1 | Agregar con Favoritos, Comidas guardadas y Recientes | favoritos-y-comidas-guardadas: Favoritos, Cargar una comida guardada |
| 2 | Estrella en el detalle del alimento | Favoritos |
| 3 | Diario después de cargar una comida guardada, con un ítem omitido | Cargar una comida guardada |
| 4 | Renombrar o borrar una comida guardada | Renombrar y borrar comidas guardadas |
| 5 | Diario de otro día con "Copiar este día" y "⋯" por momento | diario-de-comidas: Copiar una comida, Copiar un día |
| 6 | Hoja "⋯" del momento | Copiar una comida, Guardar una comida |
| 7 | Copiar una comida (día y momento) | Copiar una comida |
| 8 | Copiar el día | Copiar un día |
| 9 | Guardar como comida | Guardar una comida |
| 10 | Resultado de la copia con snapshot nuevo | Copiar una comida |
| 11 | Entrada al historial desde Nutrición | historial-nutricional: Semana y mes |
| 12 | Semana pasada: barras contra la meta del día, promedios, lista de días | Semana y mes, Promedios |
| 13 | Semana en curso ("2 de 2 días") | Promedios |
| 14 | Mes | Semana y mes, Promedios |
| 15 | Período sin registros | Promedios |
| 16 | Sin conexión | Sin conexión (las tres specs) |

## Cómo verlo

1. Serví la raíz del repo, por ejemplo con `npx http-server -p 8765`.
2. Abrí `http://localhost:8765/openspec/changes/c-53-nutricion-favoritos-copias-historial/mockups/index.html`.
3. Arriba se cambia el tema, la cadena y el tamaño de texto. También se puede usar `?theme=light&gym=sur`.

Todos los datos son ficticios.

## Verificación visual (2026-12-09)

Capturas en `verify/`, tomadas de la app real (`mobile-web`, Supabase local, socia ficticia de Cadena Norte) a 390 × 844 y una a 1440 × 900.

| Pantalla | Captura | Resultado |
|---|---|---|
| Diario con "Copiar este día" y "⋯" por momento | `01-diario-390.jpg` | Igual al mockup |
| Menú del momento | `02-menu-momento-390.jpg` | Igual; falta el detalle "Para cargarla entera desde Agregar" bajo "Guardar como comida" (menor) |
| Copiar una comida | `03-copiar-comida-390.jpg` | Igual |
| Aviso después de copiar (contra la base: 1.570 → 2.041 kcal) | `04-aviso-copia-390.jpg` | Igual |
| Agregar con Favoritos y Comidas guardadas | `05-agregar-390.jpg` | Igual |
| Estrella en el detalle del alimento | `06-estrella-favorito-390.png` | Igual |
| Historial, semana | `07-historial-semana-390.jpg` | Igual, después de corregir tres cosas (ver abajo) |
| Historial, mes ("7 de 9 días con registro") | `08-historial-mes-390.jpg` | Igual |
| Abrir un día desde el historial | `09-abrir-dia-390.png` | Abre el diario del domingo 6 |
| Historial a 1440 | `10-historial-semana-1440.jpg` | Ocupa todo el ancho, como el resto de la app en la web (menor) |

Corregido durante la verificación: los macros del promedio se cortaban a 390 (ahora son tres recuadros), el gráfico mostraba solo los días transcurridos (ahora muestra la semana entera, con los días que faltan vacíos) y el texto del eje usaba una fuente con serifa en la web.

Sin revisar en la app: la hoja "Guardar como comida", el menú para cambiar el nombre o borrar una comida guardada y los estados sin conexión. Los cubren los tests de pantalla (`src/pruebas/comidas-guardadas.test.tsx`).
