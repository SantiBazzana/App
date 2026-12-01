# Proposal

## Why

La app móvil hoy es una pantalla vacía de scaffolding (C-01). Todas las funciones del socio (entrenamiento, nutrición, progreso, perfil) necesitan una estructura común: navegación con las 4 pestañas acordadas (IN-06), el tema oscuro y claro, el color de la cadena activa (marca blanca, RN-TE-03), los textos en español rioplatense desde un solo lugar (regla dura 10), las preferencias del socio y la conexión con Supabase. C-04 arma esa estructura usando los tokens de `@app/ui-tokens` y la lógica de `@app/shared` (C-03), y deja lista la "cadena activa" del modelo cadena + sedes (DD-11). Es el siguiente change del camino crítico y, junto con C-02, desbloquea C-05 (login).

## What Changes

- **Navegación con Expo Router**:
  - grupo `(auth)` con la bienvenida; el login real llega en C-05;
  - grupo `(tabs)` con **Inicio, Entrenamiento, Nutrición y Perfil**, cada una con su estado vacío;
  - una guarda decide qué grupo ver según haya o no sesión.
- **Tema y marca en runtime**:
  - proveedor de tema que combina tema oscuro o claro (oscuro por defecto), escala de texto y acento de la cadena activa, con `aplicarMarca()` de `@app/ui-tokens`;
  - sin cadena activa, se usan los colores de la plataforma;
  - nada de colores ni tamaños hardcodeados (regla 9).
- **Textos**: módulo de i18n es-AR con todos los textos de la app; las etiquetas de los enums vienen de `@app/shared`.
- **Preferencias del socio** (US-004): unidad kg o lb, tema y tamaño de texto. Se guardan en el perfil (C-02) y se aplican al instante. Los pesos se muestran con las funciones de `@app/shared`.
- **Cadena activa** (DD-11):
  - se toma de las membresías del socio;
  - se recuerda en el dispositivo;
  - si el socio tiene más de una cadena, aparece "Cambiar de gimnasio" en Perfil;
  - se muestran sus sedes habituales.
- **Cliente de Supabase** con la `anon key` (regla 2) y la sesión guardada en almacenamiento seguro del dispositivo.
- **Componentes base** del design system: botón, campo de texto, tarjeta, fila de lista, interruptor, selector segmentado, estado vacío y tab bar, con sus estados.
- **Tests**: render de las pestañas, cambio de tema y de escala, aplicación de la marca, conversión de unidades en pantalla y elección de la cadena activa.

## Capabilities

### New Capabilities
- `navegacion-app-movil`: estructura de navegación de la app del socio, pestañas, estados vacíos y separación entre la parte pública y la que requiere sesión.
- `apariencia-y-preferencias`: tema, escala de texto, marca de la cadena activa y preferencias del socio (unidad, tema, tamaño de texto) con su persistencia.
- `cadena-activa`: cómo la app elige, recuerda y cambia la cadena que muestra cuando una persona pertenece a una o más cadenas.

### Modified Capabilities
(ninguna)

## Impact

- **Código**: `apps/mobile` (rutas, tema, i18n, componentes, cliente de Supabase).
- **Dependencias nuevas** en móvil: `@supabase/supabase-js`, `expo-secure-store` y `@app/ui-tokens` (del monorepo).
- **Base de datos**: sin cambios; usa `perfil`, `membresia`, `membresia_sede` y `gimnasio` de C-02.
- **Visual**: requiere **mockup aprobado** antes de implementar (política `system-and-mockups`, design system rev. 1).
- Governance MEDIO.
