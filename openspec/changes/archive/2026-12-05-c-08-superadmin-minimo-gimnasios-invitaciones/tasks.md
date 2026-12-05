# Tasks

> Acceptance: mockups aprobados en `mockups/` (ver `design.md` § UI Mockups). TDD: cada tarea de lógica arranca con su test en rojo.

## 0. Gates

- [x] 0.1 Plan (proposal, design, specs) aprobado por el usuario (governance ALTO)
- [x] 0.2 Mockups aprobados y registrados en `design.md` y en `mockups/README.md`
- [x] 0.3 Confirmar que `forbidden()` funciona en Next 16.4 con `experimental.authInterrupts`; si no, usar el respaldo de D1

## 1. Base de datos (pgTAP primero)

- [x] 1.1 `supabase/tests/310_plataforma.test.sql` en rojo, con estos casos:
  - `SIN_PERMISO` para jefe, admin de sede, entrenador y socio en cada RPC nueva y en las de plataforma;
  - `anon` sin ejecución;
  - RLS de `accion_plataforma` (solo la lee el superadmin y nadie la escribe ni la borra);
  - registro dentro de la transacción (una acción fallida no deja registro);
  - registro sin emails ni nombres;
  - `usuario_por_email`;
  - revocar, reabrir sede y cambiar plan y marca;
  - políticas del bucket `marcas`.
- [x] 1.2 `supabase/tests/320_alta_masiva.test.sql` en rojo, con estos casos:
  - lote con duplicados (`YA_ES_SOCIO`, `YA_INVITADO`);
  - sede de otra cadena o cerrada;
  - vencimiento a 30 días;
  - registrar envíos;
  - avance;
  - reenvío (canjeada, menos de 10 minutos, vencida que se renueva);
  - RLS de `lote_alta` entre cadenas y roles;
  - canje automático de una invitación del lote.
- [x] 1.3 Migración `20261214120000_plataforma_superadmin.sql`, con:
  - `accion_plataforma` y `privado.registrar_accion`;
  - `lote_alta` y las columnas nuevas de `invitacion`;
  - el bucket `marcas` y sus políticas;
  - las RPC nuevas (`usuario_por_email`, `actualizar_marca`, `cambiar_plan`, `reabrir_sede`, `revocar_invitacion`, `revisar_alta_masiva`, `alta_masiva`, `registrar_envios`, `reenviar`; el avance se arma en `servicio.ts` y se sumaron `lotes` y `registro`, ver design § Notas del apply);
  - `create or replace` de las RPC de C-02 para que registren la acción cuando las llama un superadmin.
- [x] 1.4 `pnpm db:types` y suite pgTAP completa en verde (salvo las 8 fallas conocidas de `040`/`120`, que también fallan en `main`)

## 2. `packages/shared` (Vitest primero)

- [x] 2.1 `leerCsvSocios`, con estos casos:
  - encabezados y separadores `,` y `;`;
  - BOM, comillas, CRLF;
  - límites de tamaño y de filas;
  - errores por fila y emails repetidos.
- [x] 2.2 Esquemas Zod de las acciones de plataforma (cadena, slug, marca, sede, Jefe, invitación) y `contrasteSuficiente(acento)`
- [x] 2.3 Interfaz `EnviadorDeMails` y sus proveedores:
  - Resend (batch);
  - Mailpit;
  - en memoria.
  Tests con `fetch` inyectado.
- [x] 2.4 Plantillas `mailInvitacionSocio` y `mailBienvenidaJefe`, con estos casos:
  - marca;
  - escape de HTML;
  - versión en texto plano;
  - sin logo.
  Colores de `@app/ui-tokens` y textos en i18n.
- [x] 2.5 Orquestación `sumarJefeInicial` con dependencias inyectadas: cuenta existente o nueva, alta y mail

## 3. Panel web

- [x] 3.1 `exigirSuperadmin()`, con un test: el que no es superadmin recibe 403 `SIN_PERMISO`. Más `mensajeDeError(codigo)`, con tests.
- [x] 3.2 `lib/supabase/servicio.ts` (`server-only`) y `lib/mails.ts`, que elige el proveedor y falla cerrado en producción. Tests.
- [x] 3.3 Server Actions de cadenas, marca (subida de logo), sedes, Jefes e invitaciones. Cada una empieza con `exigirSuperadmin()`.
- [x] 3.4 Server Actions de alta masiva:
  - revisar;
  - confirmar y enviar en tandas, con corte a los 50 segundos;
  - enviar pendientes y reenviar.
- [x] 3.5 Layout de `(plataforma)` con el control de acceso, página `forbidden` y enlace "Plataforma" en `/panel`
- [x] 3.6 Páginas según el mockup:
  - lista de cadenas;
  - nueva cadena;
  - detalle (Datos y marca, Sedes, Jefes, Invitaciones, Alta masiva);
  - lote;
  - registro.
- [x] 3.7 Route handler del QR en PNG (403 si no es superadmin) y QR SVG en la lista de invitaciones
- [x] 3.8 Textos en `i18n/es-AR.ts` (voseo), solo con tokens del design system
- [x] 3.9 Tests de integración contra Supabase local y Mailpit, con estos casos:
  - un no superadmin recibe 403 en cada acción;
  - de punta a punta: cadena, sede, Jefe nuevo (mail en Mailpit), invitación con QR;
  - alta masiva con CSV de 3 filas válidas y 1 con error, que deja 3 mails en Mailpit;
  - canje de una invitación del lote y avance con 1 sumada.

## 4. CLI, documentación y cierre

- [x] 4.1 `tools/crear-gimnasio.ts` y el script raíz `tools:crear-gimnasio`. Test con credenciales de Jefe que deben dar `SIN_PERMISO`.
- [x] 4.2 `apps/mobile/clientes/ALTA_DE_CLIENTE.md` (checklist de DD-13)
- [ ] 4.3 `.env.example` (pendiente: el agente no tiene permiso para leer ni editar `.env*`; el bloque a pegar está en el informe del apply):
  - `SUPABASE_SERVICE_ROLE_KEY`, `MAIL_PROVEEDOR`, `RESEND_API_KEY`, `MAIL_REMITENTE`, `NEXT_PUBLIC_SITIO_URL`, `SUPERADMIN_EMAIL` y `SUPERADMIN_CLAVE`, todos vacíos;
  - cómo marcar a un superadmin por SQL.
- [x] 4.4 KB:
  - US-090 e IN-03 resueltos;
  - §Variables de entorno;
  - modelo de datos (`accion_plataforma`, `lote_alta`, columnas de `invitacion`, bucket `marcas`).
- [x] 4.5 `pnpm lint`, `pnpm typecheck` y `pnpm test` en verde
- [x] 4.6 Verificación visual contra el mockup a 390×844 y 1440×900, con las capturas en `mockups/verify/`
- [x] 4.7 Archivar el change y marcar `[x]` en `CHANGES.md` (CRLF)
