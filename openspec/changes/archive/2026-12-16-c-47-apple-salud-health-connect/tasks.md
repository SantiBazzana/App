# Tasks

## 0. Aprobaciones

- [ ] 0.1 Decisiones D1–D10 aprobadas por el usuario (verificar: registrado en `design.md`)
- [ ] 0.2 Mockups de `mockups/` aprobados (verificar: `Approval: approved` en `design.md`)
- [x] 0.3 Rama `change/c-47-apple-salud-health-connect` (verificar: `git branch --show-current`)

## 1. Base (test pgTAP primero)

- [ ] 1.1 Tests y valor `salud_telefono` en `tipo_consentimiento`; regla de menores en `otorgar_consentimiento`; `revocar_tutor` lo retira (`pnpm test:db`)
- [ ] 1.2 Tests y columnas de origen en `medida_corporal`, con las filas previas como `manual`, restricción e índice único parcial (`pnpm test:db`)
- [ ] 1.3 Tests y tabla `peso_salud_descartado` con RLS forzada: acceso cruzado entre cadenas y entre roles, sin escritura directa (`pnpm test:db`)
- [ ] 1.4 Tests y RPC `importar_pesos_salud`: las seis reglas de D5, idempotencia, tope de 31, consentimientos y cadena suspendida (`pnpm test:db`)
- [ ] 1.5 Tests y cambios en `guardar_medida` y `borrar_medida`: conservar o cambiar el origen y registrar descartes (`pnpm test:db`, con `650_medidas_corporales` en verde)
- [ ] 1.6 Tests y exportación, resumen y borrado del titular, y borrado de cadena, con la tabla nueva (`pnpm test:db`)
- [ ] 1.7 Sumar la tabla y la RPC a la matriz de acceso, regenerar tipos con `pnpm db:types` y actualizar KB 04 (verificar: `pnpm typecheck`)

## 2. Shared

- [ ] 2.1 Tests y funciones: última lectura de cada fecha local, ventana de 30 días, promedio de pasos de días completos y esquemas Zod de la importación (`pnpm --filter @app/shared test`)
- [ ] 2.2 Texto del consentimiento `salud_telefono` v1, política de privacidad `2026-12-provisorio-10`, etiquetas y reglas en KB 05 (verificar: `legal.test.ts`)

## 3. Edge Functions

- [ ] 3.1 Tests de exportar y borrar la cuenta con pesos importados y descartes, en dos cadenas (`pnpm test:funciones`)

## 4. Móvil: capa nativa

- [ ] 4.1 Instalar las librerías con versión fijada, `expo-build-properties` con `minSdk` 26, plugins y textos de permiso (verificar: test de la configuración generada, sin otros permisos de salud ni segundo plano)
- [ ] 4.2 Tests y `ProveedorSalud`: iPhone, Android, vacío y simulado; carga diferida (verificar: `pnpm --filter mobile test` y que la app abra en Expo Go)
- [ ] 4.3 Tests y estado de conexión por persona, cadena y teléfono, con corte local sin internet y reintento del retiro (`pnpm --filter mobile test`)
- [ ] 4.4 Tests y sincronización: al conectar, a primer plano cada 15 minutos y a pedido; errores reportados sin datos de salud (`pnpm --filter mobile test`)
- [ ] 4.5 Abrir `/legal/privacidad` desde el permiso de Health Connect, con y sin sesión (verificar: test de la ruta y prueba en 6.3)

## 5. Móvil: pantallas (según mockups)

- [ ] 5.1 Pantalla «Salud del teléfono»: conectar, medidas apagadas, menor, conectado, sin permiso, sin Health Connect, desconectar; entrada en Perfil e i18n (`pnpm --filter mobile test`)
- [ ] 5.2 Tarjeta «Pasos» e invitación ocultable en Progreso (`pnpm --filter mobile test`)
- [ ] 5.3 Origen del peso en Medidas, al editar y al borrar, sin alterar el valor en libras si no se tocó (`pnpm --filter mobile test`)
- [ ] 5.4 Interruptor en Perfil → Privacidad con su hoja de retiro (`pnpm --filter mobile test`)

## 6. Verificación

- [ ] 6.1 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:db`, `pnpm build` y los `test:integracion` de web y móvil en verde
- [ ] 6.2 Comparar cada pantalla con su mockup en modo simulado y guardar las capturas en `mockups/verify/`
- [ ] 6.3 Prueba manual de la lectura real en un development build de Android y de iPhone; si falta cuenta o teléfono, dejarla anotada como pendiente en C-49 sin darla por hecha
- [ ] 6.4 Actualizar `docs/lanzamiento/tiendas.md`, `docs/lanzamiento/checklist.md`, US-112 en la KB y la guía de development build (verificar: los comandos documentados corren)

## Workflow follow-up

- Archivar el change y marcar C-47 en `CHANGES.md`.
