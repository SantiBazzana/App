# Tasks

> No empezar la sección 2 hasta que `design.md` diga `Approval: approved`.

## 1. Mockup y aprobación
- [x] 1.1 Mockup de la barra de cinco pestañas en 390×844, 360×780 y 1440×900 (`mockups/index.html`)
- [x] 1.2 Capturas renderizadas e inspeccionadas en `mockups/previews/`
- [x] 1.3 Aprobación del usuario registrada en `design.md`

## 2. Implementación (TDD)
- [x] 2.1 Test primero: la barra tiene cinco pestañas en orden y «Social» abre el feed o la activación
- [x] 2.2 `pestanas.social` en `es-AR.ts` y la pestaña en `PESTANAS` con su ícono
- [x] 2.3 Mover `social/index.tsx` a `(tabs)/social.tsx` y sacar `social/index` del Stack raíz
- [x] 2.4 Sacar la fila «Social» de `(tabs)/perfil.tsx`
- [x] 2.5 Resolver las etiquetas largas según el mockup (decisión 4)
- [x] 2.6 Actualizar `social.test.tsx`, `t.test.ts` y los tests que cuenten pestañas
- [x] 2.7 Revisar «volver» de las pantallas internas y `HojaCompartir`

## 3. Documentación
- [x] 3.1 `components.html` del design system con cinco columnas y nota en `design-system/README.md`
- [x] 3.2 KB: IN-06 y `CHANGES.md` (C-56)

## 4. Verificación
- [x] 4.1 `pnpm typecheck`, `pnpm lint` y tests de móvil en verde
- [ ] 4.2 Comparar con el mockup en 390 y 360 px y guardar capturas en `mockups/verify/`
