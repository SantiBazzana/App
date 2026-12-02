# Tasks

> **TDD** (regla dura 8): primero el test en rojo, después el código que lo pone en verde.
>
> **No se empieza** hasta que el usuario apruebe el plan (D1 a D12) y el mockup.
>
> **Criterio de aceptación visual**: [mockups/index.html](mockups/index.html) y sus capturas en `mockups/previews/`.

## 1. Base: guardar y leer rutinas

- [x] 1.1 Escribir `supabase/tests/210_rutinas_app.test.sql` (D4, D10). Verificar que falla. Cubre:
  - `guardar_rutina` crea, actualiza y reemplaza los ejercicios en orden;
  - si un ejercicio es inválido, se rechaza todo y la rutina queda igual;
  - rechazo de rutinas ajenas, asignadas, de otra cadena y con la cadena suspendida;
  - `rutinas_de_la_app` devuelve las propias, las asignadas y las plantillas, con cantidad, resumen y autor "Elena E.";
  - sin nombres ni rutinas de otra cadena, y rechazo sin sesión.
- [x] 1.2 Crear `supabase/migrations/20261208120000_rutinas_app.sql` con `guardar_rutina` (`security invoker`), `rutinas_de_la_app` (`security invoker`) y `privado.nombre_de_entrenador` (`security definer`), con `grant execute` solo a `authenticated`. Verificar que 1.1 pasa y `pnpm test:db` sigue en verde.
- [x] 1.3 Regenerar los tipos con `pnpm db:types`. Verificar con `pnpm typecheck`.

## 2. Dominio compartido

- [x] 2.1 Escribir los tests de `rutinaSchema` y `ejercicioDeRutinaSchema` (límites de C-12 D5, fijas contra rango, rango ordenado, tope de 50, nombre recortado). Implementarlos en `packages/shared/src/validacion/rutina.ts`. Verificar con `pnpm --filter @app/shared test`.
- [x] 2.2 Escribir los tests de las funciones puras (D7) y después implementarlas:
  - agrupar con el siguiente y quitar del grupo;
  - mover arriba y abajo;
  - renumerar grupos y sacar del grupo al que queda separado;
  - el resumen de objetivos en la unidad del socio ("4 series · 8–12 reps · 60 kg · descanso 1:30").

  Verificar en verde.
- [x] 2.3 Agregar las etiquetas en español (origen de la plantilla, superserie y circuito) en `etiquetas.es-AR.ts`, con su test.

## 3. Mis rutinas y detalle

- [x] 3.1 Escribir los tests de pantalla de "Mis rutinas" (D1), con carpetas plegables, "De tu entrenador", el estado vacío, sin conexión y la cadena suspendida. Implementar `lib/rutinas.ts`, `estado/rutinas.ts` y la sección en `app/(tabs)/entrenamiento.tsx`, con los textos en `i18n/es-AR.ts`. Verificar en verde.
- [x] 3.2 Escribir los tests del detalle (D3) para los tres tipos de rutina: propia con superserie y ejercicio borrado, asignada con "Copiar para editarla", y plantilla con "Copiar a Mis rutinas". Cubren también el peso en lb y "Empezar rutina" deshabilitado. Implementar `app/rutinas/[id].tsx` y verificar en verde.

## 4. Editor

- [x] 4.1 Escribir los tests del editor (D4 a D7):
  - crear con nombre y ejercicios elegidos de la biblioteca en modo selección;
  - los objetivos según el tipo;
  - el error de rango;
  - superserie;
  - "Subir/Bajar";
  - guardar, que llama a `guardar_rutina`;
  - descartar con confirmación.

  Implementar `app/rutinas/nueva.tsx`, `app/rutinas/[id]/editar.tsx`, `app/rutinas/elegir-ejercicios.tsx` y los componentes. Verificar en verde.
- [x] 4.2 Sumar el arrastre manteniendo presionado (D6): probar `react-native-reorderable-list` con Expo 58 y, si no anda, una lista propia con gesture-handler y reanimated. Verificar a mano en la web de Expo y con los tests de "Subir/Bajar".
  - Hecho con una lista propia (PanResponder y Animated de React Native, sin dependencias nuevas). Verificado en la web de Expo: mantener presionado, arrastrar y soltar reordena (capturas 05 y 06 en `mockups/verify/`).

## 5. Carpetas, acciones y Explorar

- [x] 5.1 Escribir los tests de pantalla y después implementar:
  - carpetas (D8): crear, renombrar, borrar con su aviso y mover una rutina;
  - acciones de la rutina: duplicar y borrar con confirmación;
  - Explorar (D9): los tres orígenes, el detalle y la copia que abre la rutina copiada.

  Verificar en verde.

## 6. Verificación

- [x] 6.1 Correr `pnpm test`, `pnpm test:db`, `pnpm lint` y `pnpm typecheck`, todo en verde.
- [x] 6.2 Verificación visual contra el mockup aprobado. Verificar que las capturas queden en `mockups/verify/` y que `Visual verify` quede anotado en `design.md`.
  - Correr la web de Expo a 390 × 844, con Supabase local y el seed.
  - Capturar cada pantalla del mockup y revisar la consola y la red.
  - Correr `pnpm db:reset` al final, porque la prueba en el navegador cambia datos del seed.

## Workflow follow-up

- Commit en `change/c-13-mobile-rutinas`, PR, merge y archivo, con el Purpose escrito en la spec nueva.
