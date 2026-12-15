# Tasks

## 0. Aprobaciones

- [x] 0.1 Decisiones D1–D10 aprobadas por el usuario, D3 incluida (verificar: registrado en `design.md`)
- [x] 0.2 Mockups de `mockups/` aprobados (verificar: `Approval: approved` en `design.md`)
- [x] 0.3 Rama `change/c-34-medidas-corporales-fotos-progreso`

## 1. Base (test pgTAP primero)

- [x] 1.1 Tests y valor `medidas_corporales` en `tipo_consentimiento`; regla de menores y fecha de nacimiento en `otorgar_consentimiento`; `revocar_tutor` lo retira (`pnpm test:db`)
- [x] 1.2 Tests y tablas `medida_corporal`, `zona_medida`, `valor_zona_medida` con RLS forzada: solo el titular con consentimiento, escribir con cadena activa, nadie del staff ni el superadmin, aislamiento entre cadenas (`pnpm test:db`)
- [x] 1.3 Tests y RPCs `guardar_medida`, `borrar_medida`, `crear_zona_medida`, `renombrar_zona_medida`, `archivar_zona_medida`: rangos, fecha, medición vacía, una por día, zonas duplicadas normalizadas, tope de 30, archivar con valores (`pnpm test:db`)
- [x] 1.4 Tests y tabla `foto_progreso`, RPC `registrar_foto_progreso`, bucket `fotos-progreso` y políticas de Storage: 3 por fecha, pose única, solo mayores (D3), nadie más lee fila ni archivo (`pnpm test:db`)
- [x] 1.5 Tests y funciones para huérfanas de `fotos-progreso` (filas sin archivo y archivos sin fila a las 24 h) (`pnpm test:db`)
- [x] 1.6 Sumar las tablas nuevas a la matriz pgTAP de acceso de C-26; regenerar tipos de la base

## 2. Shared

- [x] 2.1 Tests y esquemas Zod de medición, zona y foto con los rangos; variación entre mediciones; serie por medida para el gráfico; zonas sugeridas (`pnpm --filter @app/shared test`)
- [x] 2.2 Textos legales: consentimiento `medidas_corporales` v1, política de privacidad `2026-12-provisorio-6` y, según D3, texto del tutor v2 (`legal.test.ts`)

## 3. Edge Functions

- [x] 3.1 Tests y `exportar-mis-datos` con mediciones, zonas y fotos de progreso con URL firmada de 15 min (`pnpm test:funciones`)
- [x] 3.2 Tests y `borrar-mi-cuenta` borrando archivos de `fotos-progreso` de esa cadena (`pnpm test:funciones`)
- [x] 3.3 Tests y `limpiar-media-huerfana` con el bucket nuevo (`pnpm test:funciones`)

## 4. Móvil

- [x] 4.1 Tests y tarjeta «Cuerpo» en Progreso (con peso, sin mediciones, sin consentimiento, sin conexión) (`pnpm test`)
- [x] 4.2 Tests y pedido del consentimiento desde Cuerpo y en Privacidad, con fecha de nacimiento y menor sin autorización (`pnpm test`)
- [x] 4.3 Tests y pantalla Cuerpo › Medidas: gráfico por medida y período, variación, historial, estados vacío, carga, error y sin conexión (`pnpm test`)
- [x] 4.4 Tests y hoja «Nueva medición»: medidas fijas, zonas, kg/lb, validaciones, editar y borrar; «Agregar zona» con sugerencias, renombrar y archivar (`pnpm test`)
- [x] 4.5 Tests y pantalla Cuerpo › Fotos: agregar con pose (cámara o galería), reducción sin EXIF, subida con limpieza si falla, borrar, menor bloqueado (`pnpm test`)
- [x] 4.6 Tests y pantalla Comparar: dos fechas, misma pose, peso del día (`pnpm test`)
- [x] 4.7 Textos en `es-AR.ts` y tokens del design system (sin colores ni medidas sueltas)
- [x] 4.8 Prueba en el teléfono: medición con una zona de pliegue, tres fotos, comparar, retirar y volver a dar el consentimiento

## 5. Cierre

- [x] 5.1 `pnpm test`, `test:db`, `test:funciones`, lint y typecheck; comparar con los mockups en 390×844
- [x] 5.2 Actualizar KB (`03_actores_y_roles.md`, `04_modelo_de_datos.md`, `05_reglas_de_negocio.md`, US-043 en `06_funcionalidades.md`) y el scope de C-34 en `CHANGES.md` (sacar el opt-in del entrenador; el `[x]` se marca al archivar)
