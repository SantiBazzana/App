# Mockups · C-22 Objetivos y metas de nutrición

- Design system revision: 1
- Approval: approved (2026-12-06, by user)
- Fuente: `design.md` (D1–D9) y las specs `objetivos-nutricionales-en-la-app` y `metas-nutricionales` de este change. Muestra las opciones recomendadas D1-A (asistente de tres pasos) y D3-A (el descanso arranca igual que el entreno). Las pantallas marcadas "Alternativa" están para comparar.

## Pantallas (`index.html`)

| # | Pantalla | Estado |
|---|---|---|
| 1 | Nutrición | Con consentimiento y sin metas: "Configurar mis objetivos" habilitado |
| 2 | Paso 1: Tus datos | Sexo, fecha de nacimiento del perfil (solo lectura), altura y peso |
| 3 | Paso 2: Actividad | Cinco niveles con un ejemplo cada uno |
| 4 | Paso 3: Objetivo | Bajar grasa, mantener o ganar músculo |
| 5 | Tus metas | Resultado editable, suma de macros, agua opcional, interruptor y aviso de valores orientativos |
| 6 | Metas distintas | Entreno y descanso, que se editan por separado |
| 7 | Nutrición con metas | Meta de hoy, "Día de entreno" y "Editar metas" |
| 8 | Menor de 18 | "Bajar grasa" deshabilitado, con el motivo |
| 9 | Faltan datos | Sin fecha de nacimiento, altura fuera de rango y peso en libras |
| 10 | Edición manual | Aviso de macros que no llegan a la meta, sin bloquear el guardado |
| 11 | Sin conexión | Error al guardar, sin perder lo cargado |
| 12 | Día de descanso | Meta de descanso porque hoy no hubo entrenamiento |
| 13 | Alternativa D1-B | Todo en una sola pantalla |
| 14 | Alternativa D3-B | El descanso se calcula con un nivel de actividad menos |

Controles: **tema**, **app de** (Cadena Norte o Cadena Sur) y **tamaño de texto**. Por URL: `?theme=light&gym=sur&scale=1.15`.

Datos ficticios: mujer de 25 años, 165 cm, 60 kg, actividad ligera y objetivo mantener. Da 1850 kcal, 108 g de proteínas, 240 g de carbohidratos y 51 g de grasas, igual que el escenario del spec `metas-nutricionales`.

## Cómo verlo

Abrí `index.html` directamente en un navegador, o serví la raíz del repo por HTTP (por ejemplo `npx http-server -p 8765 -c-1 .`) y abrí `/openspec/changes/c-22-mobile-nutricion-objetivos-metas/mockups/index.html`.

Capturas en `previews/`:
- `desktop-1440-oscuro-norte.png` y `desktop-1440-claro-sur.png`: página completa a 1440 × 900;
- `mobile-390-viewport.png` y `mobile-390-oscuro-norte.png`: 390 × 844.

## Notas para la implementación

- Con el texto en "Muy grande" (1,3), "Carbohidratos" no entra en las tres columnas de macros. En la app, con texto grande, las tarjetas de macros pasan a una por fila.
- En "Tus metas", el interruptor de metas distintas queda debajo de la tarjeta; se llega con scroll.
