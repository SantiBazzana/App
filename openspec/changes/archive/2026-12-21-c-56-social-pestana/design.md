# Design

## Context
Las pestañas viven en `apps/mobile/src/app/(tabs)/_layout.tsx` (`PESTANAS`) y las dibuja `TabBar`, que reparte el ancho en partes iguales (`flex: 1`). Social vive en `app/social/*`, fuera de las pestañas, y se abre con `router.push("/social")` desde Perfil. Nutrición ya sigue el patrón que se necesita: la pestaña es `(tabs)/nutricion.tsx` y sus pantallas internas están en `app/nutricion/*`.

## Decisions
1. **Pestaña siempre visible** (confirmado por el usuario, 2026-12-21). No se lee ningún dato de la cadena para mostrarla. Descartado: ocultarla si la cadena no usa Social (más lógica, más estados, sin pedido).
2. **Orden**: Inicio, Entrenamiento, Nutrición, Social, Perfil. Perfil queda al final por convención.
3. **Rutas**: `social/index.tsx` se mueve a `(tabs)/social.tsx`. El resto de `social/*` queda donde está. No puede haber las dos a la vez (las dos serían `/social`). Se saca `social/index` del Stack raíz. Los `respaldo="/social"` y el `router.push("/social")` de `HojaCompartir` siguen siendo válidos porque la URL no cambia.
4. **Ancho de la barra**: 390 px / 5 = 78 px por pestaña; «Entrenamiento» en `text-xs` mide 94 px (medido en el mockup): no entra ni en 390 px (78 px por pestaña) ni en 360 px (72 px). Se evalúa en el mockup, sin cambiar la tipografía del design system: (a) permitir dos líneas con `numberOfLines={1}` + `adjustsFontSizeToFit`, o (b) acortar la etiqueta visible a «Entrenar» manteniendo `accessibilityLabel` completo. Recomendado: (b) si el mockup lo confirma, porque no altera el alto de la barra.
5. **Ícono**: `account-group-outline` (MaterialCommunityIcons), para no repetirse con `account-outline` de Perfil.
6. **Design system**: el componente de barra de `components.html` pasa a cinco columnas. No cambia ningún token, así que la revisión sigue en 1; se registra la nota en `design-system/README.md`.

## Risks
- Etiquetas cortadas en teléfonos angostos (360 px): el spec lo exige y la verificación lo mide.
- Tests que asumen cuatro pestañas o `social/index`: se actualizan en las tareas.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-21)
- Mockups: `mockups/`
- Approval: approved (2026-12-21, by user) — opción B: etiqueta visible «Entrenar»
- Preview: rendered (2026-12-21, `mockups/previews/`)
- Visual verify: no hecho (2026-12-21): solo tests automáticos; sin captura de la app real a 390 y 360 px
