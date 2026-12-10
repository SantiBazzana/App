# Tasks

Criterio de aceptación visual: los mockups aprobados de `mockups/` (ver `design.md` → UI Mockups).

## 1. Base de datos

- [x] 1.1 Escribir en rojo `supabase/tests/495_biblioteca_maquinas.test.sql` (design D5, D6, D7 y D10).
- [x] 1.2 Escribir `20261226110000_origen_sede_maquina.sql` (valor `maquina` en `origen_sede`) y `20261226120000_biblioteca_maquinas.sql`:
  - `maquina_select` y `puede_ver_maquina` atados al módulo;
  - `escanear_maquina`;
  - `plataforma_modulo_maquinas`;
  - bucket `maquinas` con sus políticas.
  - Actualizar los pgTAP de C-09 y la matriz de acceso que dependan de la lectura de máquinas.
  - Verifica: `pnpm test:db` en verde sobre una base recién reseteada.
- [x] 1.3 Regenerar `packages/shared/src/database.types.ts`.

## 2. Servidor web

- [x] 2.1 `lib/panel/biblioteca.ts`:
  - listar, crear, editar y borrar ejercicios del gimnasio;
  - listar máquinas por alcance;
  - guardar la máquina con su foto y la sincronización de `maquina_ejercicio`;
  - borrar la máquina.
  - Con su integración contra la base local.
- [x] 2.2 `lib/plataforma/servicio.ts`: `cambiarModuloMaquinas`, con el test de C-08 ampliado.
- [x] 2.3 Textos en `i18n/es-AR.ts`: `panel.biblioteca`, la página pública del QR, la tarjeta de módulos de la plataforma y los errores de D9.

## 3. Interfaz del panel y la plataforma

- [x] 3.1 Página `/panel/[cadena]/biblioteca` con las pestañas Ejercicios y Máquinas (D1), listado, filtros y diálogo de ejercicio (D2). Mockups 1 y 2.
- [x] 3.2 Pestaña Máquinas con su listado por sede y el diálogo con la foto y los ejercicios (D3). Mockups 3 y 4.
- [x] 3.3 Hoja de impresión `biblioteca/maquinas/imprimir`, con estilos de impresión (D4). Mockup 5.
- [x] 3.4 Página pública `/m/[codigo]`. Mockup 6.
- [x] 3.5 Tarjeta "Módulos" en el detalle de la cadena de la plataforma (D7). Mockup 7.
- [x] 3.6 Pasar `biblioteca` a disponible en `secciones.ts`, con su test, y los estilos en `panel.css` (solo tokens), a 1440 × 900 y 390 × 844.

## 4. App móvil

- [x] 4.1 `cargarCadena` y `useCadenaDeLaApp` exponen `moduloMaquinas`.
- [x] 4.2 Extraer `EscanerQr` del canje (C-07) y escribir la función de leer el código de máquina, con Jest.
- [x] 4.3 Botón "Escanear máquina" en Entrenar y pantallas `maquina/escanear` y `maquina/[codigo]`, con el último registro formateado como "Anterior" y "Empezar con estos ejercicios" (D8). Mockups 8 a 10. Con Jest de las pantallas.

## 5. Pruebas de punta a punta y KB

- [x] 5.1 `e2e/panel/panel-biblioteca.spec.ts`:
  - la admin de Centro crea un ejercicio;
  - el Jefe crea una máquina con ejercicios y abre la hoja de impresión;
  - el Jefe de Sur no ve Máquinas;
  - el entrenador no ve Biblioteca.
  - Restaurar el seed al terminar.
- [x] 5.2 KB:
  - `04_modelo_de_datos.md`: `origen_sede` con `maquina`, bucket `maquinas`, lectura atada al módulo;
  - `05_reglas_de_negocio.md`: RN-TE-08 con el origen `maquina`;
  - `06_funcionalidades.md`: criterios de US-073.

## 6. Verificación

- [x] 6.1 Correr `pnpm turbo run lint typecheck test build`, `pnpm test:db` sobre una base recién reseteada, la integración web y los e2e del panel.
- [x] 6.2 Comparar con los mockups a 1440 × 900 y 390 × 844 (panel) y a 390 × 844 (app). Guardar las capturas en `mockups/verify/` y anotar `Visual verify` en `design.md`.
