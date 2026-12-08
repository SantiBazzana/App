# Design

## Context

- **DD-13**: cada cadena tiene su app y sus datos. La misma persona (un usuario de Auth, un `perfil`) puede ser miembro de varias cadenas; `gimnasio_id` identifica la cadena.
- **Datos del titular por cadena** (todas con `usuario_id` y `gimnasio_id`):
  - `perfil_cadena`, `membresia` (+ `membresia_sede`) y `consentimiento`;
  - `entrenamiento` (+ `ejercicio_de_entrenamiento`, `serie_registrada`, `comentario`), `record_personal`;
  - `rutina` (+ `ejercicio_de_rutina`), `carpeta_rutina`, `ejercicio` personal, `asignacion_rutina` (como `socio_id`);
  - `meta_nutricional`, `registro_comida` (+ `item_registro_comida`), `registro_agua`;
  - `alimento` personal (+ `porcion_alimento`), `receta` (+ `ingrediente_receta`), `comida_guardada`.
- **Claves foráneas**: casi todas apuntan a `perfil` **sin** cascada. Borrar el usuario de Auth solo arrastra `perfil`, `membresia`, `perfil_cadena`, `consentimiento` e `intento_canje`. El resto falla o queda huérfano, así que el borrado tiene que ir tabla por tabla, en orden.
- **Fotos**: bucket privado `fotos-entreno`, ruta `<usuario>/<entrenamiento>/<archivo>`, y `entrenamiento.foto_path`.
- **Storage**: el trigger `storage.protect_delete` impide borrar objetos con SQL. Solo se puede borrar con la API de Storage, o sea desde el servidor con la service role.
- **No hay Edge Functions todavía.** `config.toml` tiene `edge_runtime` activado. La service role solo vive en `tools/` y en el código de servidor del panel (regla dura 2).
- **Extensiones**: `pg_cron` y `pg_net` están disponibles pero no instaladas.
- **App**: `privacidad.tsx` (C-06) maneja los consentimientos. `offline/sincronizador.ts` tiene `hayPendientes(base, usuarioId)`. La base SQLite local guarda sesiones y entrenamientos por usuario. `cerrarSesion` solo llama a `signOut`.

Decisiones del usuario (2026-12-07): 1a a 5a de la propuesta. Governance **CRÍTICO**: este diseño se aprueba antes de escribir código. Visual: mockup antes de implementar.

## Goals / Non-Goals

**Goals**
- Exportar todo lo del socio en una cadena, aunque haya retirado consentimientos.
- Borrar todo lo del socio en una cadena, sin rastros en tablas ni buckets, y el usuario de Auth si es su última cadena.
- Que ni la app ni una llamada directa puedan borrar sin las confirmaciones.

**Non-Goals**
- Baja de una cadena cliente por fin de contrato (change nuevo).
- Conservar datos anonimizados (PA-15 resuelta: se borra todo).
- CSV de entrenamientos (C-19).
- Borrado pedido al gimnasio desde el panel.

## Decisions

### D1 — La base junta y borra; la Edge Function orquesta
- Funciones `security definer` en el esquema `public`, con `execute` solo para `service_role` (ni `authenticated` ni `anon`). Van en `public` y no en `privado` porque PostgREST no expone `privado` y la Edge Function las llama por RPC; un pgTAP verifica que `authenticated` no puede ejecutarlas:
  - `public.exportar_datos_titular(p_usuario uuid, p_gimnasio uuid) returns jsonb`: un objeto con una clave por tabla y sus filas (`to_jsonb`), más `exportado_en`, `cadena` y `version: 1`. Incluye lo dado de baja. No pasa por RLS, por eso no depende de los consentimientos.
  - `public.resumen_borrado_titular(p_usuario uuid, p_gimnasio uuid) returns jsonb`: `{ personal, tieneDatos, otrasCadenas, fotos }`, lo que la Edge Function necesita para decidir (D3).
  - `public.borrar_datos_titular(p_usuario uuid, p_gimnasio uuid) returns void`: borra en una transacción, en orden de dependencias. Si algo falla, no borra nada. Las rutas de las fotos las da `resumen_borrado_titular`.
- Las dos se prueban con pgTAP contra la base real (regla dura 8). Un test recorre `information_schema` y falla si aparece una tabla pública con `usuario_id`, `socio_id` o `autor_id` que la función no conoce: así un change futuro no puede olvidarse de sumarla.
- **Alternativa descartada**: hacer todo desde la Edge Function con el cliente de Supabase. Son muchas llamadas sin transacción, y un corte a mitad deja la cuenta a medio borrar.

### D2 — Orden del borrado (`borrar_datos_titular`)
1. Juntar `foto_path` de sus entrenamientos de la cadena.
2. Comidas: `registro_comida` (arrastra los ítems), `registro_agua`, `meta_nutricional`, `comida_guardada`.
3. Recetas y alimentos personales: `receta` (arrastra los ingredientes) y después `alimento` personal (arrastra las porciones). Ningún ítem de otra persona puede apuntarlos, porque son privados.
4. Entrenamiento: `record_personal`, `entrenamiento` (arrastra ejercicios, series y comentarios), `asignacion_rutina` donde es `socio_id`, `rutina` propia (arrastra sus ejercicios), `carpeta_rutina`, `ejercicio` personal.
5. Identidad: `consentimiento`, `perfil_cadena`, `membresia` (arrastra `membresia_sede`).
6. Devuelve las rutas.

Las filas que el titular creó como personal (`invitacion.creada_por`, `lote_alta`, `accion_plataforma`, `meta_nutricional.editada_por`) no se tocan: D5 impide borrar a quien tiene un rol de personal.

### D3 — Edge Function `borrar-mi-cuenta`
`POST` con el JWT del socio y `{ gimnasioId, confirmacion: "BORRAR" }`:
1. Valida el JWT con `auth.getUser()` (`SIN_SESION`) y el cuerpo con Zod, esquema en `@app/shared` (`DATOS_INVALIDOS` si falta "BORRAR" exacto).
2. Exige que `last_sign_in_at` sea de hace menos de 10 minutos; si no, `REINGRESO_NECESARIO`.
3. Lee `resumen_borrado_titular`: con `personal`, `ROL_DE_PERSONAL`; sin nada en esa cadena y con otra cadena viva, `SIN_MEMBRESIA`.
4. Borra las fotos de `fotos-entreno` **antes** que la base: si Storage falla, la base sigue intacta, responde `ERROR_INTERNO` y el pedido se puede repetir.
5. Con la service role llama a `borrar_datos_titular`.
6. Si no le quedan membresías en otras cadenas, borra el usuario con `auth.admin.deleteUser` (arrastra `perfil`).
7. Responde `{ ok: true, usuarioBorrado: boolean }`.

**Idempotente**: si se corta entre los pasos 5 y 6, repetir el pedido encuentra la cadena vacía y sin otras cadenas, y completa el paso 6 en lugar de responder `SIN_MEMBRESIA`. Lo prueba `supabase/functions/_tests/`.

### D4 — Edge Function `exportar-mis-datos` y limpieza
- `POST` con el JWT y `{ gimnasioId }`. Valida el JWT y la membresía, y llama a `exportar_datos_titular`.
- Agrega enlaces firmados de 15 minutos para cada foto (`createSignedUrls`).
- Sube `<usuario>/<gimnasio>/<fecha>.json` al bucket privado `exportaciones`, sin política para `authenticated`: solo el servidor lo lee y lo escribe. Responde `{ url, venceEn, nombreArchivo }`, con un enlace firmado de 15 minutos.
- **Límite**: una exportación cada 5 minutos por socio, porque es una operación pesada. El tiempo se mira en el archivo más reciente del bucket.
- **Limpieza**: Edge Function `limpiar-exportaciones` que borra los archivos de más de 24 horas. La llama `pg_cron` cada hora con `pg_net`. La URL y una clave propia de la tarea viven en Vault (`url_funciones`, `clave_limpieza`). La función compara el encabezado con el mismo secreto (`public.clave_limpieza_valida`) y lista los vencidos con `public.exportaciones_vencidas`; sin la clave, rechaza la llamada. Guía: `docs/edge-functions.md`.
- **Alternativa descartada**: devolver el JSON directo a la app (opción 3c), por decisión del usuario.

### D5 — Personal de la cadena
`rol_membresia` distinto de `socio` en esa cadena, o `perfil.es_superadmin`, impide borrar. Lo verifica la Edge Function (D3, paso 4) y la app lo explica antes de pedir el reingreso. Así una cadena no puede quedarse sin Jefe de Administradores y no quedan referencias de personal colgadas.

### D6 — Reingreso
- La app pide volver a ingresar con el método que figura en la identidad del usuario:
  - email: contraseña;
  - Google o Apple: el mismo flujo de ingreso.
- El reingreso renueva `last_sign_in_at`. El servidor es la fuente de verdad: la app no guarda ningún "ya confirmé".
- Si el reingreso es con otra cuenta (otro email), la app lo detecta comparando el id y no sigue.

### D7 — App
- **Perfil > Privacidad** suma una sección "Tus datos" con "Exportar mis datos" y "Borrar mi cuenta".
- **Exportar**:
  - aviso si `hayPendientes`;
  - botón que llama a la función y abre el enlace con el navegador del sistema o la hoja de compartir;
  - errores en i18n.
- **Borrar**, en una pantalla con pasos:
  1. qué se borra, la opción de exportar primero y el aviso de pendientes;
  2. el bloqueo si es personal (D5);
  3. el reingreso;
  4. escribir "BORRAR" y confirmar.

  Al terminar: borra del SQLite local todo lo de ese usuario (sesiones, entrenamientos, outbox y fotos locales), con una función nueva `borrarDatosLocales(base, usuarioId)` con tests. Después `signOut` y la bienvenida con un aviso.
- Sin conexión: los dos botones avisan y no hacen nada.
- Llamadas con `supabase.functions.invoke`. Nunca la service role en la app (regla dura 2).

### D8 — Infraestructura de Edge Functions
- `supabase/functions/<nombre>/index.ts` en Deno, con un módulo compartido `supabase/functions/_compartido/` (cliente de servicio, respuesta de error, CORS). Los esquemas de entrada viven en `@app/shared` y se importan desde las funciones.
- Tests por HTTP contra Supabase local con las funciones servidas (`supabase functions serve`), escritos en Vitest (`supabase/functions/_tests/`, `pnpm test:funciones`) y sumados al CI. Se cambió `deno test` por esto el 2026-12-08: Deno no está instalado y el runtime ya corre en Docker; los tests son de caja negra igual.
- `verify_jwt = false` en `config.toml`: las funciones validan el JWT con `auth.getUser` para responder siempre con el contrato de errores.
- Variables de entorno: las que Supabase inyecta (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`). La clave de la limpieza no es una variable: es el secreto de Vault `clave_limpieza`, el mismo que manda `pg_cron`.
- En la pila local `SUPABASE_URL` es `http://kong:8000`; los enlaces firmados se reescriben con el origen del pedido para que el teléfono los alcance.

## Risks / Trade-offs

- **Fotos huérfanas si falla Storage después del borrado en la base** → se reintenta y se loguea. Repetir el pedido completa el borrado (D3). Una limpieza periódica de huérfanas queda como mejora.
- **Enlaces firmados de fotos dentro del archivo** → vencen a los 15 minutos igual que el archivo (RN-PV-03). Quien quiera las fotos tiene que descargarlas enseguida. La alternativa era un ZIP con las imágenes (opción 3b, descartada).
- **Primera Edge Function y primer `pg_cron`** → suman piezas a CI y a producción. Se prueban localmente y se documentan en `CONTRIBUTING`/guía.
- **Un change futuro agrega una tabla personal y se olvida del borrado** → el test de cobertura de D1 lo detecta.
- **`last_sign_in_at` y la renovación del token**: refrescar el token no cambia `last_sign_in_at`, que es lo que buscamos. Se verifica con un test.

## Migration Plan

1. Migración: extensiones `pg_cron` y `pg_net`, las dos funciones privadas, el bucket `exportaciones` y la tarea programada.
2. Edge Functions y su configuración local.
3. Despliegue: primero la migración, después las funciones y la clave en Vault. Sin datos que migrar.
4. Vuelta atrás: quitar la tarea y las funciones. No cambia ninguna tabla existente.

## Open Questions

- Ninguna bloqueante. PA-15 queda resuelta como "se borra todo" (decisión del usuario, 2026-12-07); hay que actualizarla en la KB.

## UI Mockups

- Design system revision: 1
- Decision: yes — 2026-12-07 (política `system-and-mockups`; pantallas nuevas en Privacidad)
- Mockups: `openspec/changes/c-25-exportar-datos-borrar-cuenta/mockups/` (13 pantallas, ver `mockups/README.md`)
- Approval: approved (2026-12-08, by user)
- Preview: rendered (2026-12-08, `mockups/previews/desktop-1440-oscuro-norte.png`, `desktop-1440-claro-sur.png`, `mobile-390-viewport.png`)
- Visual verify: passed (2026-12-08, `mockups/verify/`). Revisadas: 1, 2, 4, 5, 6, 7 (1440), 8, 10 y 12 a 390, contra la Supabase local con las funciones servidas. Diferencias menores: sin el tamaño del archivo en "listo" (4), sin "Olvidé mi contraseña" en el reingreso (8, la recuperación es de la parte pública), sin "Reintentar" sin conexión (13, la red se escucha sola), el aviso de la bienvenida en tono informativo (12) y el texto de personal sin género ("Tenés el rol de entrenador", 7). Sin revisar en navegador: 3, 9, 11 y 13 (cubiertas por tests de pantalla).
