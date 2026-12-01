# Design

## Context

C-02 modeló un `perfil` global por persona (DD-05: lo personal acompaña a la persona entre cadenas) y C-04 armó una app con "cadena activa" y "Cambiar de gimnasio" (DD-11). El 2026-11-30 el usuario decidió lo contrario: **una app por cadena**, **una sola base por ahora** y **opción A de cuentas** (mismo email y misma contraseña, todo lo demás separado por cadena). Todavía no hay datos reales ni tablas de entrenamientos o comidas, así que el cambio es barato si se hace antes de C-05.

Governance **CRÍTICO** (tenencia, perfil y RLS): este documento se aprueba antes de escribir código.

## Goals / Non-Goals

**Goals**
- El perfil y las preferencias son por cadena, y ninguna cadena ve el perfil de otra.
- La app móvil se construye por cliente y queda fija a su cadena, con su marca desde la bienvenida.
- La app puede consultar el estado del servicio sin sesión y reaccionar a la baja o la suspensión.
- Que cambiar más adelante a una base separada para un cliente sea solo configuración.

**Non-Goals**
- Login real, registro y canje de invitaciones (C-05 y C-07).
- Publicar en las tiendas, EAS Build/Submit por cliente y cuentas de Apple y Google (C-49).
- Marca del panel web por cliente (C-37).
- Borrado de cuenta por cadena (C-25). Este change deja el modelo listo para eso.

## Decisions

### D1 — `perfil` queda como cuenta; nuevo `perfil_cadena`
- `perfil` conserva solo la identidad: `id`, `es_superadmin`, `borrado_en` y fechas.
- Los datos personales y las preferencias pasan a `perfil_cadena (usuario_id, gimnasio_id)`: nombre, apellido, fecha de nacimiento, sexo, altura, unidad de peso, tema, tamaño de texto y `tutor_autorizado_en`.
- **Alternativa descartada**: renombrar `perfil` a `cuenta` y crear un `perfil` nuevo. Es más prolijo en nombres, pero obliga a reescribir todas las funciones de C-02 que leen `public.perfil` (un `rename` no actualiza el cuerpo de las funciones) y a tocar más tests. Se elige cambiar lo mínimo.
- La autorización del tutor queda por cadena: es un consentimiento sobre el tratamiento de datos de **ese** gimnasio.

### D2 — Creación del perfil de la cadena
- El registro (trigger existente) crea solo `perfil(id)`.
- Un trigger `after insert` en `membresia` crea `perfil_cadena` si no existe para esa persona y esa cadena, con los valores por defecto. Si el registro trajo nombre y apellido en sus metadatos, los toma como valores iniciales.
- No se copia nada del perfil de otra cadena (spec "Segunda cadena").

### D3 — RLS de `perfil_cadena`
- **select**: la propia fila si la persona tiene membresía en esa cadena (activa o de baja, para que pueda exportar sus datos en C-25), y el superadmin.
- **update**: la propia fila, solo con la cadena activa (cadena suspendida = solo lectura, SU-05). Los permisos por columna dejan fuera `tutor_autorizado_en`, `usuario_id`, `gimnasio_id` y las fechas.
- No hay insert ni delete para `authenticated`: lo crean el trigger y, más adelante, el borrado de C-25.
- El staff sigue sin leer la tabla. `personas_de_mi_alcance` y `socios_visibles_entrenador` pasan a leer nombre y apellido de `perfil_cadena` de **esa** cadena.
- `perfil` deja de tener columnas editables por el usuario: se revoca el `update`.

### D4 — Estado del servicio sin sesión
- La RPC `public.estado_servicio(p_slug text) returns estado_gimnasio` es `security definer`, con `search_path ''`, y se concede a `anon` y `authenticated`.
- Para un slug inexistente devuelve `baja`, así no revela qué cadenas existen.
- Las tablas siguen cerradas para `anon`: es la única excepción (spec de `aislamiento-entre-cadenas`).

### D5 — Configuración por cliente en la app
- `app.json` pasa a `app.config.ts`, que lee `APP_CLIENTE` y carga `apps/mobile/clientes/<cliente>.ts`. Ese archivo define:
  - nombre de la app y `slug` de Expo;
  - `bundleIdentifier` y `package`;
  - ícono y splash;
  - `slugCadena`;
  - color de acento por defecto.
- Los valores viajan en `extra.cliente` y la app los lee con `expo-constants`, validados con Zod.
- La URL y la clave pública de Supabase siguen en variables `EXPO_PUBLIC_*` por cliente o perfil de build. Hoy todas apuntan a la misma base, y mover un cliente a una base propia es cambiar esas variables.
- Clientes de desarrollo: `desarrollo-norte` (Cadena Norte, por defecto) y `desarrollo-sur` (Cadena Sur), con un ícono provisorio marcado como tal.
- Los perfiles de EAS por cliente quedan para C-49.

### D6 — Cadena de la app en lugar de cadena activa
- `CadenaActivaProvider` se reemplaza por `CadenaDeLaApp`. Con el `slugCadena` del build:
  - consulta `estado_servicio` al abrir, haya o no sesión, con caché local para abrir sin conexión;
  - con sesión, busca la membresía activa en esa cadena y sus sedes;
  - expone `estado`: `cargando`, `servicio-baja`, `sin-membresia` o `lista`, más `suspendida`.
- El color: primero el del build. Después de iniciar sesión, el `color_acento` de la base si es válido (spec "Color actualizado"), guardado en caché.
- Se borran `elegir-cadena.ts`, la hoja `cambiar-gimnasio` y sus textos, y la clave local `cadena-activa:ultima`.

### D7 — Guardas de navegación
- Raíz: con `servicio-baja` se muestra solo la pantalla "Servicio finalizado".
- Sin sesión: bienvenida e ingreso.
- Con sesión y `sin-membresia`: pantalla "Todavía no sos parte de <gimnasio>", con cerrar sesión.
- Con sesión y `lista`: pestañas. Si la cadena está suspendida, `Pantalla` muestra un aviso fijo.
- Todo con `Stack.Protected`, como en C-04.

### D8 — Datos que vienen
- Regla para los changes siguientes, que se agrega a la KB (DD-13): toda tabla de datos personales (entrenamientos, series, comidas, medidas, fotos, objetivos) lleva `gimnasio_id` y su RLS exige `usuario_id = auth.uid()` **y** membresía en esa cadena.
- La exportación y el borrado de C-25 trabajan por cadena.

## Risks / Trade-offs

- **Una persona de dos cadenas carga sus datos dos veces** (nombre, peso, objetivos). Es lo que decidió el usuario, a cambio de exclusividad y bajas limpias.
- **Misma contraseña en todas las apps**: si la cambia en una, cambia en todas. Es aceptable y esperable con el mismo email. Contraseñas independientes requieren bases separadas.
- **Apple (guideline 4.2.6)**: las apps de plantilla se rechazan si no las publica el dueño del contenido. Por eso cada gimnasio publica con su cuenta (decisión 2). Es un riesgo de proceso, no de código.
- **Builds por cliente**: cada release se compila N veces. Se automatiza en C-49. Las actualizaciones OTA (EAS Update) van por canal de cada cliente.
- **Migración destructiva de columnas de `perfil`**: no hay datos productivos. El seed se reescribe y la migración copia lo existente a `perfil_cadena` antes de borrar columnas, por si alguna base de desarrollo tiene datos.

## Migration Plan

1. Tests pgTAP nuevos y ajustados, en rojo:
   - perfil por cadena, aislamiento entre cadenas de la misma persona, columnas reservadas, cadena suspendida;
   - estado del servicio anónimo;
   - nombres por cadena en las funciones de alcance.
2. Migración `20261201120000_app_por_cadena.sql`:
   - crear `perfil_cadena` y copiar los datos;
   - crear el trigger de membresía;
   - quitar las columnas de `perfil` y reemplazar el trigger de registro;
   - aplicar RLS y permisos;
   - recrear `personas_de_mi_alcance` y `socios_visibles_entrenador`;
   - crear `estado_servicio`.
3. Seed: nombres en `perfil_cadena`; `socio.dos.cadenas` con nombres distintos en cada cadena.
4. Regenerar `database.types.ts` y ajustar `packages/shared` si referencia los campos del perfil.
5. App móvil según D5 a D7, con tests.
6. KB (DD-13, DD-05, DD-11, PA-17) y `CHANGES.md`.

**Rollback**: revertir la rama antes de mergear. Después del merge, otra migración que devuelva las columnas (no hay datos productivos).

## Open Questions

- Ninguna de producto. El nombre exacto de la app de LEVEL ("LEVEL GYM TRAINING") y sus assets llegan cuando el cliente firme. Hasta entonces se usan los clientes de desarrollo.

## UI Mockups

- Design system revision: 1
- Decision: yes — 2026-11-30 (política `system-and-mockups`; cambia la bienvenida y se suman pantallas)
- Plan (proposal, design y specs): approved (2026-11-30, by user)
- Mockups: `openspec/changes/c-51-app-por-cadena/mockups/`
- Approval: approved (2026-11-30, by user)
- Preview: rendered (2026-11-30, `mockups/previews/`: escritorio 1440 oscuro Cadena Norte y claro Cadena Sur; móvil 390 oscuro con texto grande, sin scroll horizontal)
- Visual verify: passed with minor differences (2026-11-30, Expo web a 390 × 844 con las dos apps de desarrollo en simultáneo contra Supabase local, `mockups/verify/` 01–06; sin errores de consola salvo un refresh token vencido de una sesión anterior al `db:reset`)
- Pantallas:
  - bienvenida con la marca de la cadena;
  - "Todavía no sos parte de <gimnasio>";
  - "Servicio finalizado";
  - aviso de servicio suspendido en Inicio;
  - Perfil sin "Cambiar de gimnasio".

#### Diferencias encontradas en la verificación

| Prioridad | Pantalla | Esperado (mockup) | Observado | Decisión |
|---|---|---|---|---|
| minor | Perfil | "Socia" | "Socio" | La etiqueta del rol sale de `@app/shared` y es neutra; se revisa si se agrega género a las etiquetas |
| minor | Encabezados y pantallas de estado | "Cadena Norte" | "Cadena Norte (ficticia)" o "(dev)" | Antes de iniciar sesión se usa el nombre del build y después el `nombre_app` de la base; con un cliente real coinciden |
| minor | Bienvenida | Tema según el control del mockup | Siempre oscuro | Sin sesión no hay preferencias; es el valor por defecto |

Hallazgo corregido durante la verificación: dos servidores de Metro con clientes distintos compartían la caché y una app mostraba la marca de la otra (en web el manifiesto se inlinea al transformar). `apps/mobile/metro.config.js` separa la caché por `APP_CLIENTE`.

Hallazgo corregido en la verificación del bundle: el respaldo de desarrollo de `src/lib/cliente.ts` importaba la lista completa de clientes, y el bundle de producción de Cadena Norte incluía los datos de Cadena Sur. Ahora la app lee solo su cliente del manifiesto (`extra.cliente`), los tests lo reciben por un mock en `jest.setup.ts`, y una regla de ESLint prohíbe importar la lista de clientes desde `src/`. Verificado con `expo export`: el bundle de un cliente no contiene nombres ni identificadores de otro.
