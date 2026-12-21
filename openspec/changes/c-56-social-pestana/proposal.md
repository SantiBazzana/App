# Proposal

## Why

Hoy Social es una fila dentro de Perfil (C-46): para llegar al feed hay que entrar a Perfil y tocar una fila. Entrenamiento y Nutrición, en cambio, están a un toque en la barra inferior. Si Social es parte de lo que motiva a volver a la app, tiene que estar al mismo nivel que ellas y no escondida tres pantallas adentro.

## What Changes

- **Social pasa a ser una pestaña** de la barra inferior, entre Nutrición y Perfil. La barra pasa de cuatro a **cinco pestañas**: Inicio, Entrenamiento, Nutrición, Social y Perfil. Ícono de personas y texto «Social».
- **Siempre visible**: la pestaña aparece para todos los socios. Sin perfil social activo muestra la pantalla que explica qué es y deja activarlo (la misma de hoy); con perfil activo, el feed.
- **Se saca la fila «Social» de Perfil**: deja de haber dos entradas.
- **Las pantallas internas no cambian** (buscar, seguidores y seguidos, ajustes, activar, perfil de otro socio): se abren encima de las pestañas, como las de Nutrición, y el «volver» lleva a la pestaña Social.
- **Barra más apretada**: con cinco pestañas cada una mide ~78 px en un teléfono de 390 px. El mockup resuelve cómo entra «Entrenamiento» sin cortarse.
- **Sin cambios de comportamiento social**: privacidad, consentimiento, alias, solo con conexión y todo lo demás de C-46 quedan igual.

## Capabilities

### New Capabilities
Ninguna.

### Modified Capabilities
- `navegacion-app-movil`: las cuatro pestañas pasan a cinco (se suma Social entre Nutrición y Perfil).
- `social-en-la-app`: la entrada a Social deja de ser una fila de Perfil y pasa a ser la pestaña Social.

## Impact

- **Móvil**: `(tabs)/_layout.tsx` (lista de pestañas), nueva `(tabs)/social.tsx` (el contenido de `social/index.tsx`), se quita la fila de `(tabs)/perfil.tsx`, `_layout.tsx` raíz (la ruta `social/index` ya no existe), rutas de «volver» y `HojaCompartir` (que hoy hace `router.push("/social")`), `TabBar`, textos `pestanas.social`.
- **Tests**: `social.test.tsx`, `t.test.ts` y los que cuenten pestañas.
- **Base, shared y web**: sin cambios.
- **Design system**: la barra de `components.html` está dibujada con cuatro columnas; se actualiza a cinco (revisión 2 si el usuario lo aprueba así; ver `design.md`).
- **KB**: IN-06 (navegación con cuatro pestañas) y `design-system/README.md`.
- **Gobernanza**: BAJO/MEDIO (solo navegación). No se escribe código hasta que apruebes el mockup.

Fuera de alcance: cambios en lo que hace Social, insignia o contador de novedades en la pestaña, ocultar la pestaña por cadena, y tocar el panel web.
