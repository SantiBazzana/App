# Tasks

> **Acceptance**: mockups aprobados en `mockups/`, con capturas en `mockups/previews/`. En la verificación, cada pantalla implementada se compara con su mockup (sección 6).
> **Governance**: MEDIO. Mockups y decisiones D2 y D3 aprobados por el usuario el 2026-12-10.

## 1. Base de datos (pgTAP primero, contra Supabase local)

- [x] 1.1 Escribir en rojo `supabase/tests/490_marca_panel.test.sql`.
  - `panel_actualizar_marca`: el Jefe cambia el color y el logo de su cadena; vacío quita el color o el logo; `nombre` y `nombre_app` no cambian.
  - Rechazos: `SIN_PERMISO` para admin de sede, entrenador, socio y Jefe de otra cadena; `COLOR_INVALIDO`; `LOGO_INVALIDO` con una ruta de otra carpeta.
  - Storage: el Jefe inserta y borra en `<su gimnasio>/`, no en la carpeta de otra cadena; el admin de sede no inserta; con una carpeta que no es uuid, `privado.cadena_de_ruta` devuelve null.
- [x] 1.2 Escribir la migración `20261225120000_panel_marca.sql` (design D4, D5 y Migration Plan). Actualizar la matriz de acceso (`_matriz*.psql`, tests 440 y 455) con la función nueva. Verifica: `pnpm test:db` en verde.
- [x] 1.3 Regenerar `packages/shared/src/database.types.ts`. Verifica: `pnpm turbo run typecheck`.

## 2. Servidor web (TDD)

- [x] 2.1 Extraer de `lib/plataforma/servicio.ts` la validación y la subida del logo (`extensionDeLogo`, `MAX_BYTES_LOGO`, subida, borrado del anterior, limpieza si falla) a `lib/marca/logo.ts`. Verifica: los tests de C-08 siguen en verde.
- [x] 2.2 Escribir `guardarMarca` en `lib/panel/marca.ts`: color con `aplicarMarca` y `CONTRASTE_INSUFICIENTE`, archivo y RPC (design D6). Verifica:
  - Vitest de unidad con tipo, tamaño, color vacío o inválido y contraste;
  - integración contra Supabase local: subir, reemplazar (borra el anterior), quitar, y que la admin de sede recibe `SIN_PERMISO`.
- [x] 2.3 Sumar los textos a `i18n/es-AR.ts`: `panel.marca` y los errores `CONTRASTE_INSUFICIENTE` y `LOGO_INVALIDO` en el panel.

## 3. Interfaz del panel

- [x] 3.1 Partir `componentes/plataforma/FormMarca.tsx` en `componentes/marca/VistaPreviaMarca.tsx` (panel y app, en oscuro y claro, con contrastes y avisos) y `componentes/marca/SelectorDeLogo.tsx` (design D7). La pantalla de la plataforma no cambia. Verifica: los e2e de la plataforma siguen en verde.
- [x] 3.2 Hacer la página `/panel/[cadena]/marca` con `exigirSeccion(…, "marca")`, la acción `guardarMarcaPanelAccion` con `permisoDeSeccion` y los nombres de solo lectura con su aviso (mockups 1 a 4).
- [x] 3.3 Pasar `marca` a disponible en `lib/panel/secciones.ts` y actualizar `secciones.test.ts`.
- [x] 3.4 Agregar los estilos en `panel.css`, solo con tokens del design system, para 1440 × 900 y 390 × 844 (mockup 5).

## 4. App móvil

- [x] 4.1 Hacer que `CadenaDeLaAppProvider` recargue la cadena al volver a `active` (`AppState`), como mucho una vez por minuto y sin repetir los canjes (design D8). Verifica con un Jest nuevo:
  - vuelve a primer plano → se recarga y aplica el color nuevo;
  - dos vueltas dentro de 60 s → una sola recarga.

## 5. Punta a punta y KB

- [x] 5.1 Escribir `e2e/panel/panel-marca.spec.ts`:
  - el Jefe cambia el color y el panel lo usa, y sube un PNG y lo ve en la barra;
  - el SVG se rechaza;
  - la admin de sede no ve Marca y la URL le da el aviso de acceso.
- [x] 5.2 Actualizar la KB:
  - `04_modelo_de_datos.md`: `color_primario` sin uso (D3), y quién escribe en el bucket `marcas`;
  - `06_funcionalidades.md`: criterios de US-072.

## 6. Verificación

- [x] 6.1 Correr `pnpm turbo run lint typecheck test build`, `pnpm test:db` (sobre una base recién reseteada), la integración web y los e2e del panel.
- [x] 6.2 Comparar con los mockups a 1440 × 900 y 390 × 844. Guardar las capturas en `mockups/verify/` y anotar `Visual verify` en `design.md`.
