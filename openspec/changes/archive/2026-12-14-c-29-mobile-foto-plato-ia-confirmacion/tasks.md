## 1. Base (TDD con pgTAP)

- [x] 1.1 Tests de `confirmar_comida_ia`: feliz, foto ajena u otra cadena, ya vinculada, análisis no `ok`, sin consentimiento, momento con foto, nada a medias
- [x] 1.2 Tests de `fotos_por_revisar` y de la bandeja con `analisis_ia`
- [x] 1.3 Migración: columnas de `foto_comida`, las dos RPC y la bandeja; `pnpm db:types`

## 2. Dominio compartido (TDD con Vitest)

- [x] 2.1 `confirmacion.ts`: escalar por gramos, totales, ítems para la RPC, preguntas pendientes
- [x] 2.2 Sumar `analisis_ia` a los tipos de la bandeja

## 3. App

- [x] 3.1 `lib/foto-plato.ts`: comprimir, subir, analizar y traducir códigos, con tests
- [x] 3.2 Acceso en "Agregar": visibilidad, cuota, cuota agotada y consentimiento
- [x] 3.3 `nutricion/foto`: elegir, permisos, vista previa, analizando
- [x] 3.4 `nutricion/foto-resultado`: lista editable, preguntas, momento, guardar y descartar
- [x] 3.5 Estados reintentando, sin alimentos, error y sin conexión
- [x] 3.6 "Fotos por revisar", bandeja y destino de la push
- [x] 3.7 Textos en `es-AR.ts` y permiso de fotos en `app.config.ts`
- [x] 3.8 Tests de pantalla: nada se guarda sin confirmar, editar gramos recalcula, preguntas obligatorias

## 4. Verificación

- [x] 4.1 `pnpm lint`, `typecheck`, `test`, `test:db` y `test:funciones`
- [x] 4.2 Comparar con los mockups aprobados (`mockups/`) en 390×844 y 1440×900
- [ ] 4.3 Prueba manual en el teléfono con el proveedor `simulado`
