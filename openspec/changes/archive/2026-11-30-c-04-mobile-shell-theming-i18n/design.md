# Design

## Context

- `apps/mobile` (Expo SDK 58 + Expo Router) tiene solo una ruta de scaffolding (C-01). `@app/ui-tokens` exporta los tokens generados, `tamaniosDeTexto` y `aplicarMarca`; `@app/shared` exporta las etiquetas es-AR, las unidades y los tipos de la base (C-03).
- La base (C-02) ya tiene `perfil` (con `unidad_peso`, `tema` y `tamano_texto` editables), `membresia`, `membresia_sede` y `gimnasio` con `color_acento` y `nombre_app`. Las políticas RLS limitan lo que ve el socio.
- Política visual `system-and-mockups`, con el design system rev. 1 aprobado: este change **no se implementa sin mockup aprobado**.
- Reglas duras: 2 (solo `anon key` en móvil), 5, 9 (tokens) y 10 (i18n es-AR).

## Goals / Non-Goals

**Goals:**
- Estructura navegable con las 4 pestañas y estados vacíos.
- Un único proveedor de apariencia (tema, escala y marca) del que leen todos los componentes.
- Preferencias y cadena activa funcionando contra la base local con los usuarios del seed.

**Non-Goals:**
- Login real (email, Google y Apple), registro y recuperar contraseña: C-05. Acá solo existe la pantalla de bienvenida.
- Canje de invitaciones y onboarding de consentimientos: C-07 y C-06.
- Contenido real de las pestañas (rutinas, sesión en vivo, diario, progreso): C-11 en adelante.
- Editar sedes habituales desde la app (las RPC ya existen): se suma junto con la pantalla de perfil completo o el onboarding.

## UI Mockups

- Design system revision: 1
- Decision: yes — 2026-12-01 (política `system-and-mockups`; change visual)
- Mockups: `openspec/changes/c-04-mobile-shell-theming-i18n/mockups/`
- Approval: approved (2026-12-01, by user)
- Preview: rendered (2026-12-01, `mockups/previews/`: escritorio 1440 oscuro Cadena Norte y claro Cadena Sur; móvil 390 oscuro normal y texto grande, sin recortes ni scroll horizontal)
- Visual verify: passed with minor differences (2026-12-01, Expo web, `mockups/verify/` 01–10: 390 × 844 oscuro y claro, Cadena Norte y Cadena Sur, plataforma sin acento en bienvenida/ingreso, y 1440 × 900; sin errores de consola tras recarga limpia)

#### Diferencias encontradas en la verificación

| Prioridad | Pantalla | Viewport | Esperado (mockup) | Observado | Decisión |
|---|---|---|---|---|---|
| minor | Inicio, Entrenamiento, Nutrición | 390 y 1440 | Botones de acción con el acento pleno | Se ven atenuados porque están deshabilitados hasta C-16/C-26/C-35 | Intencional: no se ofrecen acciones que todavía no existen |
| minor | Encabezado de cadena | todos | "CADENA NORTE" | "CADENA NORTE (FICTICIA)" | Muestra `nombre_app` del seed ficticio; con datos reales sale el nombre de la app de la cadena |
| minor | Bienvenida | 390 | Logo provisorio con ícono | Solo la etiqueta "Logo provisorio" | Se reemplaza al definir el logo (PA-17); sigue visible como provisorio |
| minor | Todas con pestañas | 1440 | Teléfono centrado en el lienzo del mockup | El contenido ocupa todo el ancho | La app del socio es móvil; la web de Expo es solo vista de desarrollo |

Nota: el traductor automático del navegador de pruebas llegó a "corregir" el voseo (clase `translated-ltr`); las capturas se tomaron tras recargar, con el texto original verificado.

### Brief

- **Audiencia**: socios de una cadena de gimnasios (por ejemplo, LEVEL GYM) que usan la app en la sala, con una mano y a veces transpirados.
- **Tarea**: entrar a la app, orientarse con las 4 pestañas y ajustar sus preferencias (unidad, tema y tamaño de texto); si pertenece a más de una cadena, cambiar de gimnasio.
- **Pantallas y estados**:
  1. Bienvenida (sin sesión).
  2. Inicio, vacío.
  3. Entrenamiento, vacío.
  4. Nutrición, sin objetivos.
  5. Perfil, con preferencias, cadena activa y sedes.
  6. Hoja "Cambiar de gimnasio".
- **Variantes a mostrar**: tema oscuro con el color de la plataforma; tema oscuro con el color de una cadena (naranja, "Cadena Norte"); tema claro; y texto "Grande" en Perfil.
- **Tamaños**: móvil 390 × 844 (principal). La captura de escritorio de 1440 × 900 muestra todas las pantallas lado a lado para revisarlas juntas.
- **Tokens y assets**: `design-system/tokens.css`, `brand.js` (nombre de la plataforma y marcas de ejemplo) y `assets/logo.svg` (provisorio).
- **Restricciones**:
  - áreas táctiles de 48 px o más (56 px en las acciones principales);
  - nada de colores hardcodeados;
  - textos en voseo;
  - el logo y el nombre de la plataforma son provisorios (PA-17) y se ven como tales;
  - los colores de las cadenas son de ejemplo.
- **Referencias**: `design-system/components.html` (tab bar, botones, toggles, estados vacíos) y la sección "Diseño de la interfaz" de la spec original.

## Decisions

### D1 — Rutas con grupos de Expo Router
```
src/app/
  _layout.tsx            proveedores (apariencia, sesión, cadena activa) + guarda de sesión
  (auth)/_layout.tsx     stack sin pestañas
  (auth)/bienvenida.tsx
  (tabs)/_layout.tsx     Tabs (inicio, entrenamiento, nutricion, perfil)
  (tabs)/inicio.tsx …    una pantalla por pestaña
  cambiar-gimnasio.tsx   presentación formSheet
```
La guarda usa `Redirect` según haya o no sesión, de modo que nunca se muestran pestañas sin sesión.

Se usa `Tabs` de JavaScript con la tab bar del design system, no `NativeTabs`: la tab bar tiene que tomar el color de la cadena y los tamaños de los tokens, igual en iOS y Android.
- *Alternativa*: `NativeTabs`. Se ve más nativa, pero el color de la marca y los tamaños quedan en manos del sistema operativo.

### D2 — Un proveedor de apariencia
`AparienciaProvider` combina:
- `tokensDeTema(tema)`;
- `aplicarMarca(…, cadenaActiva.colorAcento, tema)`, que si falla cae a los colores de la plataforma;
- `tamaniosDeTexto(escala)`.

El resultado se expone con `useApariencia()`. Los componentes base leen solo de ahí (regla 9), y un test de ESLint con `no-restricted-syntax` impide escribir colores hex en `apps/mobile/src`.

### D3 — Preferencias: perfil remoto con caché local
- Al iniciar sesión se leen del `perfil`.
- Al cambiar una preferencia, se aplica en el momento y se guarda en una caché local.
- Después se hace `update` del perfil; si falla por falta de conexión, se reintenta al volver la conexión (spec "Preferencias guardadas en el perfil").
- *Alternativa*: guardarlas solo en el dispositivo. No cumple "otro dispositivo".

### D4 — Cadena activa
- La lista de cadenas sale de la consulta a `membresia` + `gimnasio` (RLS: solo las propias, activas).
- El id de la última cadena usada se guarda en almacenamiento local, sin datos sensibles.
- El orden de elección sigue el spec `cadena-activa`.
- Los claims del JWT (`cadenas`, C-02) solo sirven para pintar la app antes de que responda la consulta: nunca deciden permisos.

### D5 — Cliente de Supabase y sesión
- `createClient` con `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
- La sesión se guarda en `expo-secure-store` (Keychain en iOS, Keystore en Android). En web, que solo se usa para desarrollo, se guarda en `localStorage`.
- Para probar C-04 antes de C-05 hay un login de desarrollo con email y contraseña **solo en builds de desarrollo** (`__DEV__`), pensado para los usuarios del seed. C-05 lo reemplaza.

### D6 — Textos
- `src/i18n/es-AR.ts` con claves anidadas por pantalla.
- Un helper `t()` tipado, de modo que una clave inexistente no compila.
- Sin librería de i18n por ahora: hay un solo idioma y el tipado alcanza. Si aparece un segundo idioma, se evalúa `i18next`.

### D7 — Tests
Jest + React Native Testing Library (`jest-expo`) para:
- el render de las pestañas;
- el cambio de tema y de escala, verificando estilos con los valores de los tokens;
- la marca;
- las unidades en pantalla;
- la elección de cadena activa (función pura, con tests de Vitest en el mismo paquete).

## Risks / Trade-offs

- **[Login de desarrollo filtrado a producción]** → Se protege con `__DEV__` y una prueba de que el bundle de producción no contiene la pantalla de login de desarrollo. C-05 lo elimina.
- **[El color de una cadena con poco contraste]** → `aplicarMarca` ya elige el texto con mejor contraste e informa si no llega a 4,5:1; se registra una advertencia en el panel de la cadena (C-37).
- **[Preferencias que no se guardan sin conexión]** → Caché local más reintento. Si dos dispositivos difieren, gana el último cambio guardado.

## Migration Plan

Sin cambios de base de datos. Para volver atrás alcanza con revertir el PR.

## Open Questions

(ninguna)
