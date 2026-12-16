# Design

## Context

Ver proposal.md (Why). Lo que ya existe y se reutiliza:

- `admin_plataforma_dar_de_baja_cadena` y `admin_plataforma_reactivar_cadena` (C-44): la baja deja `gimnasio.estado = 'baja'`, `privado.gimnasio_activo` da falso y toda escritura se rechaza con `CADENA_SUSPENDIDA`.
- El borrado de una persona en una cadena (C-25 y siguientes): `resumen_borrado_titular`, `borrar_datos_titular` y la Edge Function `borrar-mi-cuenta`, que primero borra los archivos (rutas que salen de la base) y después las filas, y por último la cuenta si no le quedan cadenas. `borrar_datos_titular` rechaza al personal (`ROL_DE_PERSONAL`).
- El bucket `exportaciones` y `limpiar-exportaciones`, que borra lo de más de 24 horas.
- `notificacion` y `enviar-push` (C-39).
- El registro `accion_plataforma`, que guarda solo identificadores y cantidades.
- Buckets con datos de una cadena: `fotos-entreno`, `fotos-comida`, `fotos-progreso` (de personas), `ejercicios-media`, `maquinas`, `marcas` (de la cadena).

Hoy la app de una cadena en baja muestra «el servicio finalizó» y no deja entrar (spec `app-de-la-cadena`), lo que contradice SU-05 y PA-13 (los socios pueden leer y exportar).

## Goals / Non-Goals

**Goals**: que al terminar el contrato no quede nada de la cadena ni de sus personas en la base, los archivos ni las cuentas, sin tocar otras cadenas; que los socios tengan 30 días para llevarse lo suyo; que el gimnasio reciba lo que es suyo.

**Non-Goals**: descarga del gimnasio desde su propio panel, plazo por contrato, borrado automático, copias de seguridad del proveedor.

## Decisions

### D1. Fechas en la cadena y un estado nuevo
`gimnasio` suma `baja_en timestamptz` y `borrada_en timestamptz`. `estado_gimnasio` suma `borrada` (en su propia migración, como todo valor de enum nuevo). Dar de baja guarda `baja_en = now()`; reactivar la limpia. La migración completa `baja_en = now()` en las cadenas que ya estaban en baja, así que su plazo corre desde ese día.
`privado.dias_antes_de_borrar_cadena()` devuelve 30 y `DIAS_ANTES_DE_BORRAR_CADENA` en `packages/shared` vale lo mismo (test de paridad, como la cuota de IA).
*Alternativa*: un plazo por cadena cargado al dar la baja. Descartada por decisión del usuario.

### D2. Dos pasos y una sola puerta de entrada
`admin_plataforma_resumen_borrado(p_gimnasio)` devuelve las cantidades para la confirmación: socios, personal, personas que se borran de las cuentas, archivos y la fecha desde la que se puede borrar. `admin_plataforma_iniciar_borrado(p_gimnasio, p_slug)` exige superadmin, estado `baja`, `baja_en + 30 días <= now()` (si no, `PLAZO_NO_VENCIDO`) y el identificador escrito (`CONFIRMACION_INVALIDA`). Crea la fila de avance (D3) y registra `iniciar_borrado_cadena`. Desde ahí no se puede reactivar (`BORRADO_INICIADO`).

### D3. Avance retomable en una tabla cerrada
`borrado_cadena (gimnasio_id pk, iniciado_en, iniciado_por, etapa, personas_total, personas_hechas, archivos_borrados, cuentas_a_borrar uuid[], terminado_en, ultimo_error)`. RLS forzada, sin grants: la lee el superadmin por RPC.
Al iniciar se fija la lista de personas de la cadena y, entre ellas, las que no tienen membresía en otra cadena ni son superadmin (`cuentas_a_borrar`): se calcula antes de borrar membresías, porque después ya no se podría saber.
Etapas, en orden: `archivos` → `personas` → `cadena` → `cuentas` → `terminado`. Cada etapa es idempotente: repetirla no falla ni borra de más.

### D4. La Edge Function `borrar-cadena` hace el trabajo por tandas
Recibe el JWT del superadmin y el `gimnasio_id`; valida que sea superadmin y que el borrado esté iniciado. En cada llamada avanza una tanda (por ejemplo, 25 personas o 500 archivos) y devuelve el avance. El panel la vuelve a llamar mientras la página está abierta; si se cierra o falla, al volver muestra «Continuar» y sigue desde la etapa guardada. Usa la service role solo en el servidor (regla dura 2).
- **archivos**: las rutas salen de la base (de personas en la cadena y de la cadena misma) y se borran de cada bucket antes de tocar filas, como `borrar-mi-cuenta`.
- **personas**: por cada persona, `privado.borrar_persona_en_cadena(usuario, gimnasio)`, que comparte la lógica de `borrar_datos_titular` pero admite al personal (en la baja de la cadena no tiene sentido el `ROL_DE_PERSONAL`).
- **cadena**: borra lo que es de la cadena y no de una persona: sedes, ejercicios, máquinas, plantillas, desafíos, avisos, invitaciones, lotes, marca, métricas. Después deja la fila de `gimnasio` con nombre, identificador y fechas, vacía el resto de sus columnas (logo, color, nombre de la app), pone `estado = 'borrada'` y `borrada_en`.
- **cuentas**: borra de Auth las de `cuentas_a_borrar`, revisando otra vez que sigan sin otra cadena (alguien pudo sumarse a otra en el medio).
- **terminado**: registra `terminar_borrado_cadena` con las cantidades.

*Alternativa*: un solo `delete from gimnasio` en cascada. Descartada: no borra archivos ni cuentas, una cadena grande excede el tiempo de una función y un error deja todo a medias sin saber dónde.

### D5. Qué queda
La fila de la cadena en estado `borrada` (para auditoría y la facturación de C-48), `borrado_cadena` y `accion_plataforma`. El registro tiene identificadores de personas en algunas acciones (por ejemplo, `alta_jefe_admin`); quedan, pero sin cuenta ni perfil detrás no identifican a nadie. No queda ningún nombre, email ni dato.

### D6. Exportación para el gimnasio
`exportar-cadena` (Edge Function, solo superadmin, cadena en `baja`) arma un ZIP con un CSV por tema, que abre en Excel: `sedes.csv`, `personal.csv` y `socios.csv` (nombre, email, rol, sedes y fecha de alta), `ejercicios.csv`, `maquinas.csv`, `rutinas.csv` (plantillas del gimnasio, no las personales), `desafios.csv` y `metricas.csv` (las del panel de los últimos 12 meses por sede, como C-42). Nunca entrenamientos, series, nutrición, medidas, fotos, consentimientos ni nada personal (RN-TE-02, regla dura 4). Lo deja en `exportaciones/cadenas/<id>/<fecha>.zip` (el bucket suma `application/zip`) y devuelve un enlace firmado de 24 horas; `limpiar-exportaciones` lo borra después. Registra `exportar_cadena`.

### D7. Los socios durante el plazo
La consulta pública del estado del servicio devuelve además `terminaEl` (fecha local de la cadena) mientras está en `baja`. La app deja iniciar sesión y usar las pestañas en solo lectura, como con una cadena suspendida, con un aviso permanente: «{cadena} deja de usar la app el {fecha}. Descargá tus datos antes de esa fecha.» y un botón a «Exportar mis datos». Con `borrada`, la pantalla de hoy: el servicio finalizó, no se puede entrar.
Hay que verificar que `exportar-mis-datos` funcione con la cadena en baja (tareas).

### D8. Aviso al dar la baja
Dar de baja crea una `notificacion` `fin_de_servicio` para cada socio con membresía activa; `enviar-push` la entrega. Es un aviso del servicio, no del gimnasio: **sale aunque el socio haya apagado los avisos del gimnasio** (la preferencia del sistema operativo sigue mandando). Texto sin datos personales: «{cadena} deja de usar la app» / «Descargá tus datos antes del {fecha}.». Reactivar no manda nada.

### D9. Panel
En el detalle de una cadena en baja: fecha en que se puede borrar y cuántos días faltan, «Reactivar», «Descargar datos del gimnasio» y «Borrar definitivamente» (deshabilitado hasta que vence el plazo). Diálogo de confirmación con las cantidades del resumen y el identificador escrito. Pantalla de avance con etapas, barra y «Continuar» si quedó a medias. La lista de cadenas muestra las borradas con insignia «Borrada» dentro del filtro de bajas; su detalle muestra solo nombre y fechas.

## Risks / Trade-offs

- [Borrar la cadena equivocada] → dos pasos separados por 30 días, identificador escrito y cantidades a la vista; solo el superadmin.
- [Se corta a mitad] → etapas idempotentes y «Continuar»; las cuentas se borran al final.
- [Persona que está en dos cadenas] → lista fijada al iniciar y revisada antes de borrar la cuenta; pgTAP y test de funciones lo cubren.
- [Tabla nueva que se olvida en el borrado] → la prueba recorre todas las tablas con `gimnasio_id` y falla si queda alguna fila.
- [Archivo huérfano] → se borran antes que las filas; los que queden los levanta `limpiar-media-huerfana`.
- [Copias de seguridad] → el proveedor las retiene por su plazo; se aclara en la política de privacidad.
- [Socio que no exporta a tiempo] → aviso en la app, push y aviso permanente; después no hay vuelta atrás.

## Migration Plan

Tres archivos: el valor `borrada` del enum, el tipo de notificación nuevo y el resto (columnas, tabla, funciones). Es aditiva; completa `baja_en` de las cadenas ya en baja. Vuelta atrás: quitar las RPC, la tabla y las columnas; los valores de enum quedan sin usar.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-16)
- Mockups: `mockups/`
- Approval: approved (2026-12-16, by user)
- Preview: rendered (2026-12-16, mockups/previews/escritorio-*.png y movil-*.png)
- Visual verify: passed (2026-12-16, mockups/verify/; panel 1–10 y app 11)
