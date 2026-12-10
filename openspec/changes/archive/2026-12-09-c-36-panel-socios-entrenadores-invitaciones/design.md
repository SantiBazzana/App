## Context

C-35 dejó el marco del panel en `/panel/[cadena]` con guardas en tres capas (proxy, layout, `exigirSeccion`/`permisoDeSeccion`) y las secciones Socios, Equipo y Sedes en "Pronto". La base ya tiene casi todo el modelo:

- `membresia` (estado `activa`/`baja`), `membresia_sede` (sedes de cada membresía) e `invitacion` (código, email, rol, sede, usos, vencimiento, lote, envíos).
- Todas las escrituras van por RPC: `authenticated` solo tiene SELECT en `invitacion`, `membresia` y `membresia_sede`.
- Ya existen `crear_invitacion` (jefe y admin de sede dentro de su alcance), `alta_admin_sede`/`baja_admin_sede`, `alta_entrenador_en_sede`/`quitar_entrenador_de_sede`, `crear_sede`/`cerrar_sede`, el código de mostrador de 15 minutos (C-07) y el canje, que reactiva una membresía en baja.
- C-08 hizo el alta masiva para el superadmin: `revisar_alta_masiva`, `alta_masiva`, `registrar_envios`, `preparar_reenvio`, `admin_plataforma_lotes`, `admin_plataforma_invitaciones_lote` y `admin_plataforma_revocar_invitacion`, todas **solo superadmin**, con el servicio en `apps/web/src/lib/plataforma/servicio.ts` (CSV, mails con Resend/Mailpit y QR con `qrcode`).

Faltan: dar de baja a un socio, listar socios (con los dados de baja y su email), abrir el código de mostrador desde el panel (hoy solo la app), abrir el alta masiva al staff y sumar staff por email.

## Goals / Non-Goals

**Goals:**
- Socios, Equipo y Sedes funcionando en el panel para el jefe y los admins de sede, cada uno dentro de su alcance, y Socios en solo lectura para el entrenador.
- Reusar la lógica de C-08 (CSV, lote, mails, reenvío, QR) sin duplicarla: el superadmin y el panel llaman a las mismas RPC.
- Ningún dato de alimentación en ninguna pantalla ni RPC nueva (RN-GI-04). La baja no borra datos personales (RN-TE-02).

**Non-Goals:**
- Última actividad del socio y socios en riesgo (C-42).
- Vista del progreso del socio para el entrenador y comentarios (C-40).
- Reabrir una sede cerrada (sigue siendo del superadmin) y alta o baja de Jefes de Administradores (superadmin).
- Avisos a socios (C-43). Si el entrenador puede mandar avisos (PA-14) se decide ahí.
- Cambios en la app móvil: el canje ya acepta el QR y el enlace (`codigoDesdeQr`).

## Decisions

### D1. Rutas y pestañas

| Ruta | Quién | Contenido |
|---|---|---|
| `/panel/[cadena]/socios` | jefe, admin de sede, entrenador | Pestañas **Socios** · **Invitaciones** · **Altas masivas** · **Código de mostrador**. El entrenador solo ve la pestaña Socios con su lista |
| `/socios/alta` | jefe, admin de sede | CSV → revisión → confirmar (pasos de C-08) |
| `/socios/lotes/[lote]` | jefe, admin de sede | Avance del lote y reenvío |
| `/equipo` | jefe, admin de sede | Admins de sede (solo el jefe) y entrenadores, por sede |
| `/sedes` | jefe, admin de sede | Sedes, con alta, edición y cierre |

Las pestañas son enlaces con `?vista=` (el filtro y la página también van en la URL), así que se pueden compartir y el botón Atrás funciona. Cada página llama a `exigirSeccion`, y cada acción a `permisoDeSeccion` más la RPC, que es la última palabra.

### D2. Listado de socios: `socios_de_mi_alcance`

Es una RPC `security definer` porque necesita el email (`auth.users`) y los socios en baja, que hoy la RLS esconde al admin de sede: al dar de baja se cierra `membresia_sede`.

`socios_de_mi_alcance(p_gimnasio, p_busqueda, p_sede, p_estado, p_limite, p_desde)` devuelve `membresia_id, usuario_id, nombre, apellido, email, estado, alta_en, baja_en, sedes jsonb, total`:
- **Jefe**: todos los socios de la cadena.
- **Admin de sede**: los socios que tienen o tenían (al darse de baja) una sede de su alcance.
- **Cualquier otro**: `SIN_PERMISO`.
- Busca por nombre, apellido o email (sin acentos ni mayúsculas) y pagina de a 50 en el servidor. Una cadena puede tener miles de socios.
- **No** devuelve ninguna columna de nutrición, medidas ni entrenamientos.

El entrenador usa la RPC que ya existe, `socios_visibles_entrenador`, sin email.

### D3. Baja de un socio: `dar_de_baja_socio(p_membresia)`

- La pueden hacer el jefe y el admin de sede que alcanza a esa membresía (`admin_alcanza_membresia`). Solo vale para membresías de rol `socio` y `activa`. No te podés dar de baja a vos mismo (`NO_PODES_DARTE_DE_BAJA`).
- Efecto: `estado = 'baja'`, `baja_en = now()` y cierra sus `membresia_sede` abiertas con el mismo `baja_en`. Así D2 puede seguir mostrándolo en sus sedes.
- **No toca** entrenamientos, rutinas, medidas, nutrición ni consentimientos (RN-TE-02). El socio deja de ver la cadena porque la RLS exige membresía activa. El entrenador deja de verlo porque `socios_visibles_entrenador` filtra por activa.
- Se reactiva canjeando una invitación nueva (el canje ya lo hace). En el listado, "Volver a invitar" crea una invitación por email para esa persona.
- Queda en el registro de acciones solo con ids, sin email ni nombre (RN-AU-08).

### D4. Alta masiva, lotes, reenvío y revocación abiertos al staff

En vez de duplicar las RPC de C-08, se cambia su permiso de `es_superadmin()` a un helper nuevo, `privado.puede_invitar_socios(p_gimnasio, p_sede)`: superadmin, jefe de la cadena, o admin de sede de esa sede.

- `revisar_alta_masiva` y `alta_masiva` aceptan al jefe y al admin de sede. Para el admin, una fila con una sede fuera de su alcance es un error de fila (`SEDE_FUERA_DE_ALCANCE`) y no se invita.
- RPC genéricas nuevas `lotes_de_alta(p_gimnasio)`, `invitaciones_del_lote(p_lote)` y `revocar_invitacion(p_invitacion)`. Las `admin_plataforma_*` pasan a llamar a estas (el panel de plataforma no cambia).
  - El jefe ve todos los lotes de la cadena.
  - El admin de sede ve los lotes que creó y, dentro de cualquier lote, solo las filas de sus sedes.
- `registrar_envios` y `preparar_reenvio` aceptan las invitaciones que la persona puede ver (`privado.puede_gestionar_invitacion(id)`, la misma regla que `invitacion_select`).
- La política `lote_alta_select` suma: jefe de la cadena, o `creado_por = auth.uid()`.
- **Mails**: se extrae de `lib/plataforma/servicio.ts` la parte que no depende del superadmin (revisar, confirmar, enviar en tandas, reenviar, estado) a `lib/invitaciones/` y la usan los dos servicios. Las Server Actions del panel usan el mismo enviador (Resend en producción, Mailpit en local).

### D5. Invitación individual desde el panel

`crear_invitacion` suma `p_nombre text default null` al final: se borra y se recrea la función, y se actualizan los tipos y los dos llamadores. Desde Socios → Invitar:

- **Por email**: invitación de un uso atada al email, vence en 30 días y sale el mail `mailInvitacionSocio` con la marca de la cadena (registrar envío como en el lote).
- **Enlace o QR de un uso**: sin email, un uso, vence en 7 días. Se muestran el enlace `/invitacion/<código>` para copiar y el QR, para mandarlo por WhatsApp o mostrarlo en pantalla.

La pestaña **Invitaciones** lista las vigentes del alcance (por RLS), sin los códigos de mostrador. Cada una tiene **Reenviar** (solo con email, con la regla de los 10 minutos de C-08) y **Revocar**.

### D6. Código de mostrador en el panel (RN-AU-07, D9 de C-07)

**No hay QR fijo por sede** (decisión del usuario, 2026-12-09). Un cartel impreso con un código de usos ilimitados lo puede usar cualquiera que le saque una foto. Para los socios nuevos del día a día se usa el **código de mostrador** de C-07: lo abre la persona de turno, vale para una sede, vence a los 15 minutos y se cierra a mano. RN-AU-07 y US-070 de la KB se corrigen en este change.

En el panel, la pestaña **Código de mostrador**:
- elige la sede (solo las del alcance) y abre el código con `abrir_codigo_mostrador`, que ya existe;
- muestra el **código en grande**, para dictarlo o que la persona lo escriba en la app sin dar vuelta el monitor, el **QR** al costado, el tiempo que le queda y cuántas personas se sumaron;
- mientras la pestaña está abierta, lo renueva solo cada 10 minutos con `renovar_codigo_mostrador`;
- **Cerrar código** llama a `cerrar_codigo_mostrador`. Si se cierra la pestaña sin cerrarlo, vence solo a los 15 minutos, como en la app.

No hay cambios en la base para esto. Solo hace falta que `abrir_codigo_mostrador` devuelva cuántas personas lo canjearon, o leerlo de `invitacion.usos`, que la RLS ya deja ver al staff.

### D7. Equipo y alta de staff por email

`equipo_de_mi_alcance(p_gimnasio)` (security definer) devuelve una fila por membresía de staff: `usuario_id, nombre, apellido, email, rol, sedes jsonb`.

- **Jefe**: jefes, admins de sede y entrenadores de la cadena. Los jefes se muestran, pero sin acciones.
- **Admin de sede**: los entrenadores y admins de sus sedes. Solo puede gestionar entrenadores.

**Sumar al equipo** (email, nombre, rol, sede), siguiendo el patrón del Jefe inicial de C-08:

1. RPC `sumar_al_equipo(p_gimnasio, p_email, p_rol, p_sede)`. Valida el alcance (rol `admin_sede` solo el jefe). Si existe una cuenta con ese email, la da de alta en la sede con `alta_staff_en_sede` y devuelve `{usuario_id, nueva: false}`. Si no existe, devuelve `CUENTA_INEXISTENTE` sin crear nada.
2. Con `CUENTA_INEXISTENTE`, la Server Action (servidor, service role solo ahí) crea la cuenta con ese email y vuelve a llamar.
3. Sale un mail con la marca: "Te sumaron como entrenador en Centro", con el enlace al panel o a crear la contraseña (`/recuperar-clave?email=`).

No se usan invitaciones con código para el staff. Hoy el canje solo existe en la app móvil y el staff trabaja en la web, así que este camino evita que tenga que instalar la app para entrar al panel.

Otras acciones del Equipo:
- **Sumar a otra sede** y **quitar de una sede**: con las RPC que ya existen. Al quitar la última sede, la membresía pasa a baja (ya pasa hoy).
- **Reenviar el mail**.

### D8. Sedes

Lista de sedes con estado, dirección, zona horaria y la cantidad de socios activos y de equipo.

- **Jefe**: crear (`crear_sede`), editar (`update` por RLS, que ya lo permite) y cerrar (`cerrar_sede`, pide confirmar).
- **Admin de sede**: editar las suyas.
- Las sedes cerradas se muestran aparte, sin acciones ("La reabre el equipo de la plataforma").

### D9. Componentes

- Se usan los de C-35 (`Tabla`, que en el teléfono pasa a tarjetas, `Campo`, `EstadoVacio`, `Insignia`, `Nota`).
- Se suman: `Pestanas`, `Paginacion`, `Busqueda` (form GET), `Dialogo` (`<dialog>` para confirmar la baja y el cierre), `Qr` (SVG server-side con `qrcode`) y `CopiarEnlace`.
- Para el alta masiva se reusan `AltaMasiva` y `PersonasDelLote` de C-08, que pasan a `componentes/invitaciones/` con textos y destino por props.

### D10. Tests

- **pgTAP** (`supabase/tests/`, archivos nuevos 470–490):
  - `socios_de_mi_alcance`: jefe, admin de Centro (no ve los socios solo de otra sede, sí ve los suyos en baja), entrenador y socio con `SIN_PERMISO`, otra cadena, ninguna columna de nutrición.
  - `dar_de_baja_socio`: baja y datos intactos (entrenamientos y comidas siguen), fuera de alcance, a sí mismo, staff no.
  - Alta masiva del admin con una fila fuera de su alcance.
  - Lotes y revocación por rol.
  - `sumar_al_equipo`: el admin no suma admins, otra cadena.
  - La matriz `440` y `455` se actualizan con las funciones nuevas.
- **Vitest**: servicio del panel (filtros, paginación, armado del enlace y del QR, renovación del código de mostrador, errores a mensajes) e integración contra Supabase local.
- **Playwright**:
  - el admin de Centro invita por email (Mailpit) y da de baja a un socio;
  - el jefe sube un CSV y ve el lote;
  - código de mostrador: abrirlo desde el panel y cerrarlo;
  - Equipo: sumar a un entrenador;
  - el entrenador ve Socios sin botones de gestión.

## Risks / Trade-offs

- **Cambiar el permiso de las RPC de C-08** puede abrirlas de más. Mitigación: el helper `puede_invitar_socios` se prueba con la matriz completa de roles y cadenas, y los tests de C-08 (340, 350) siguen en verde.
- **Email visible para el staff**: es dato de la cadena (RN-AU-08) y hace falta para reinvitar y reconocer a la persona. Se muestra solo al jefe y a los admins de sede, nunca al entrenador.
- **Crear cuentas para el staff** desde una Server Action usa la service role. Queda solo en el servidor, como en C-08, y solo después de que `sumar_al_equipo` confirmó el permiso.
- **Listas grandes**: se pagina y se filtra en la base. El CSV mantiene el límite de 5000 filas de C-08.

## Migration Plan

Una migración `supabase/migrations/20261224120000_panel_socios_equipo.sql`:
1. helpers `privado.puede_invitar_socios` y `privado.puede_gestionar_invitacion`;
2. RPC nuevas y permisos ampliados;
3. `crear_invitacion` con nombre;
4. política de `lote_alta`;
5. `grant execute` solo a `authenticated`.

Los tipos se regeneran (`packages/shared/src/database.types.ts`). Rollback: revertir la migración. No hay cambios de datos.

## Implementation Notes (2026-12-09)

- **Helpers de SQL que se sumaron**: `privado.gestiona_cadena(p_gimnasio)` (superadmin o jefe) y la RPC `sedes_de_mi_alcance(p_gimnasio)` (conteos de socios activos y equipo, y `editable` por sede). Las sedes "gestionables" del panel (invitar, código de mostrador, sumar al equipo, alcance del CSV) son las activas con `editable`.
- **Sin registro de acciones** en `dar_de_baja_socio` y `sumar_al_equipo`: `accion_plataforma.accion` tiene un CHECK con lista cerrada; solo registra el superadmin (`registrar_si_superadmin`).
- **Mail del staff**: `mailSumadoAlEquipo` en `packages/shared/src/mails/plantillas.ts` (con test). La cuenta nueva se crea con `crearCuentaDeEquipo` (`lib/supabase/servicio.ts`, service role solo en el servidor).
- **Diálogos**: las acciones que corren dentro de un `<dialog>` no refrescan la página; lo hace el diálogo al cerrarse. Si no, la fila (y su diálogo) desaparece antes de mostrar el resultado (p. ej. la baja en la lista de activos).
- **Lógica compartida**: `lib/invitaciones/nucleo.ts` (C-08 y C-36), con `AltaMasiva` y `PersonasDelLote` movidos a `componentes/invitaciones/` y las acciones por props.
- **pgTAP 470–485** cuentan filas del seed: correrlos sobre una base recién reseteada (`supabase db reset`), no después de la integración web o del e2e, que dejan socios, lotes y staff de prueba.

## Open Questions

Resueltas el 2026-12-09:
- **QR fijo por sede**: no se hace (ver D6). El código de mostrador va también en el panel.
- **Email del socio**: lo ven el jefe y los admins de sede, nunca el entrenador.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-09)
- Mockups: `mockups/index.html` (20 pantallas, ver `mockups/README.md`)
- Approval: approved (2026-12-09, by user), las 20 pantallas (10–12 del código de mostrador aprobadas después del cambio)
- Preview: rendered (2026-12-09, `mockups/previews/`: 20 pantallas a 1440 × 900 y 390 × 844, más Socios y el código de mostrador en claro; sin scroll horizontal ni errores de consola)
- Visual verify: passed (2026-12-09, `mockups/verify/`: 17 pantallas a 1440 × 900 y 390 × 844 contra la sesión real del jefe, la admin de Centro y la entrenadora; sin scroll horizontal ni errores de consola)
  - Diferencias menores (sin bloqueo): la pestaña Socios no lleva el número de socios (solo Invitaciones lo lleva); el alta masiva y el avance del lote reusan las pantallas de C-08 (resumen de 4 números, tabla de las filas que no se invitan y filtros por chips) en vez de la tabla completa y el selector del mockup 8–9.
  - No revisadas en captura: 2 (búsqueda con filtros) y 14 (sede sin socios); las cubren el render de Socios y `EstadoVacio`.
