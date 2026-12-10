# Design

## Context

C-09 creó `ejercicio` (ámbitos global, gimnasio y personal), `maquina` y `maquina_ejercicio`, el código QR de 12 caracteres que genera la base y los permisos. Esos permisos ya separan quién ve de quién escribe, y la escritura de máquinas exige el módulo encendido y la cadena activa. El seed enciende el módulo en Cadena Norte, con la máquina "Banco plano 1" en la sede Centro. Lo que falta es todo lo que la gente usa:
- la sección Biblioteca del panel (hoy en `secciones.ts` está `disponible: false`, roles ADMINS);
- el interruptor de la plataforma;
- la lectura del QR desde la app;
- una consulta que junte máquina, ejercicios y último registro.

La app ya tiene un escáner de QR (`componentes/Canje.tsx`, C-07) y el QR de invitación ya lleva una URL del panel (`/invitacion/<código>`) con una página pública. La sesión en vivo empieza con un plan de ejercicios (`sesionNueva.empezar(plan)`, C-16).

## Goals / Non-Goals

**Goals**
- Que el Jefe y los admins de sede carguen ejercicios propios de la cadena.
- Que, con el módulo encendido, carguen máquinas, asocien ejercicios e impriman QR.
- Que el socio escanee el QR y vea, por ejercicio, su último registro, y empiece a entrenar desde ahí.
- Que el superadmin encienda o apague el módulo por cadena.

**Non-Goals**
- Imágenes de ejercicios (PA-04: se lanza sin imágenes).
- Abrir la app directamente desde la cámara del sistema (deep links o universal links): la URL del QR deja la puerta abierta para un change posterior.
- Escanear sin conexión.
- Editar ejercicios globales desde el panel: los mantiene la plataforma (C-10).

## Decisions

### D1. Una sección Biblioteca con dos pestañas
`/panel/[cadena]/biblioteca` muestra **Ejercicios** y, solo con el módulo encendido, **Máquinas** (`?vista=maquinas`). Hay una sola entrada en la navegación, como en Socios e Invitaciones (C-36). Con el módulo apagado la pestaña no existe y `?vista=maquinas` muestra Ejercicios. Roles: Jefe y admin de sede (ADMINS); el entrenador no la ve. El acceso lo decide `secciones.ts` y lo vuelve a validar la base.

### D2. Ejercicios del gimnasio
- **Listado**: búsqueda por nombre (con `buscar_ejercicios` de C-09, filtrando ámbito gimnasio) y filtros por equipamiento, músculo y tipo, paginado de a 25.
- **Formulario en diálogo**, con los campos de RN-EJ-04: nombre, equipamiento, músculo primario, secundarios (como chips, sin repetir el primario), tipo, instrucciones y errores comunes.
- **Sin imagen**: el listado muestra el marcador con la inicial del músculo, como la app (PA-04).
- **Escritura**: directa sobre la tabla con la RLS de C-09, que ya exige rol y cadena activa. No hace falta RPC nueva.
- **Borrado lógico** con confirmación:
  - el ejercicio deja de aparecer en búsquedas, en la app y en las máquinas (el escaneo filtra los borrados);
  - los entrenamientos y rutinas que lo usaban lo conservan.
- **Errores** de la base traducidos: nombre repetido, secundario igual al primario y cadena suspendida.

### D3. Máquinas
- **Listado** agrupado por sede, con tarjetas que muestran foto o ícono, nombre, ubicación, cantidad de ejercicios y el código. Filtro por sede.
  - El admin de sede ve solo las de sus sedes (la RLS deja ver todas las de la cadena; el panel filtra por `alcanza_sede` para no mostrar lo que no puede editar).
  - El Jefe ve todas.
- **Formulario en diálogo**:
  - nombre, sede (solo las que gestiona), ubicación y foto opcional;
  - ejercicios asociados: buscador de globales y del gimnasio, chips para quitar, hasta 20 por máquina.
  - Guardar sincroniza `maquina_ejercicio`: inserta los nuevos y borra los quitados.
- **Foto**: bucket nuevo `maquinas`, público como `marcas` (son fotos de equipos, no de personas), PNG, JPEG o WebP de hasta 2 MB. Ruta `<gimnasio_id>/<maquina_id>-<marca de tiempo>.<ext>`.
  - Políticas de escritura: `puede_gestionar_maquina` de la cadena de la carpeta, sobre la máquina de esa ruta.
  - Se borra la foto anterior al reemplazarla.
- **Borrar**: lógico (`borrado_en`), con confirmación. El QR impreso deja de funcionar.

### D4. QR imprimible
- **Contenido**: la URL `https://<host del panel>/m/<codigo_qr>`.
  - La app lee el código del final de la URL o el código solo, como el canje (`codigoDesdeQr`).
  - El host sale de `sitioUrl`, el mismo que arma el enlace de invitación (`urlDeInvitacion`).
- **Impresión**: `/panel/[cadena]/biblioteca/maquinas/imprimir?sede=<id>` (o `?maquina=<id>` para una sola). Es una hoja A4 con etiquetas de 2 × 3, cada una con:
  - el QR (`qrSvg`, C-07);
  - el nombre de la máquina, la sede y la ubicación;
  - el código en texto;
  - "Escaneá con la app de <nombre de la app> para ver los ejercicios".
  - Usa `@media print` y un botón Imprimir que llama a `window.print()`.
- **Página pública** `/m/[codigo]`: no consulta la base. Solo explica que el código se escanea desde la app del gimnasio. No revela si el código existe ni de qué cadena es.

### D5. Módulo apagado esconde las máquinas
- Se reemplaza la política `maquina_select`: los miembros leen solo si `gimnasio.modulo_qr_maquinas`; el superadmin, siempre.
- `maquina_ejercicio_select` hereda la condición a través de `puede_ver_maquina`, que se actualiza igual.
- Así "el panel y la app no exponen máquinas" no depende de la interfaz.
- Encender el módulo de nuevo devuelve las máquinas como estaban, con los mismos QR.

### D6. RPC `escanear_maquina(p_codigo text)`
- `security definer`, `search_path = ''`, solo `authenticated`.
- Normaliza el código (mayúsculas, sin espacios ni guiones).
- **Errores**:
  - `MAQUINA_INEXISTENTE`: el código no existe, la máquina está borrada o es de una cadena donde la persona no es miembro activo. Es el mismo error en los tres casos para no revelar códigos de otras cadenas.
  - `MODULO_NO_HABILITADO`: la cadena de la máquina tiene el módulo apagado.
  - `CADENA_SUSPENDIDA` no aplica: leer está permitido aunque la cadena esté suspendida.
- **Devuelve** `jsonb` con `maquina` (id, nombre, ubicación, foto), `sede` (id, nombre) y `ejercicios`, ordenados por nombre y sin los borrados. Cada ejercicio trae:
  - id, nombre, tipo, equipamiento y músculo;
  - `ultimo`, null si nunca lo registró: `fecha` (inicio del entrenamiento) y `series`, las series completadas que no son de calentamiento de ese ejercicio en el entrenamiento más reciente no borrado de la persona en esa cadena, con `peso_kg`, `reps`, `duracion_s`, `distancia_m` y `tipo_serie`.
  - La app las formatea con `formatearAnterior` (C-16), así el último registro se ve igual que la columna Anterior.
- **Sede habitual**: si la persona tiene rol socio activo y la sede no está entre sus sedes, inserta `membresia_sede` con origen nuevo `maquina` (valor que se agrega a `origen_sede`, RN-TE-08). Para el staff no se suma nada.

### D7. Interruptor de la plataforma
- RPC `plataforma_modulo_maquinas(p_gimnasio uuid, p_activo boolean)`: solo superadmin, con `registrar_si_superadmin('modulo_maquinas', …)`.
- En el detalle de la cadena de la plataforma, una tarjeta "Módulos" con un interruptor "Máquinas con QR" y el texto de qué cambia.
- Al apagarlo, un diálogo avisa: "Los QR impresos dejan de funcionar hasta que lo vuelvas a encender. No se borra nada".

### D8. App móvil
- **Módulo**: `cargarCadena` suma `modulo_qr_maquinas` y lo expone `useCadenaDeLaApp`. Con el módulo apagado no hay botón, y las rutas de máquina muestran "Tu gimnasio no usa QR en las máquinas".
- **Entrenar**: debajo de "Empezar entrenamiento vacío", un botón secundario "Escanear máquina".
- **`maquina/escanear`**: la cámara del canje con su manejo de permisos, se extrae a un componente `EscanerQr` compartido. Si no hay permiso o cámara, un campo "Escribí el código" (12 caracteres) con botón Buscar.
- **`maquina/[codigo]`**: llama a la RPC (TanStack Query), con estados de carga, error, sin conexión ("Necesitás conexión para escanear") y módulo apagado. Muestra:
  - la foto o el ícono, el nombre, la sede y la ubicación;
  - la lista de ejercicios con "Última vez: 12 dic · 80 kg × 8, 80 kg × 7" o "Todavía no lo registraste";
  - tocar un ejercicio abre su detalle (C-11);
  - "Empezar con estos ejercicios": empieza una sesión con el nombre de la máquina como título y sus ejercicios sin objetivos. Si ya hay una sesión en curso, ofrece sumarlos a esa sesión, como la acción de agregar ejercicios de la sesión en vivo.
- Después de escanear, se invalida la consulta de sedes habituales.

### D9. Errores y textos
Códigos nuevos en `plataforma.errores` (web) e i18n móvil:
- `MAQUINA_INEXISTENTE`: "No encontramos esa máquina en tu gimnasio".
- `MODULO_NO_HABILITADO`: "Tu gimnasio no usa QR en las máquinas".
- `EJERCICIO_NO_VALIDO`: "Ese ejercicio no se puede asociar a la máquina".
- Nombre repetido, que mapea el `23505` del índice único.

### D10. Pruebas
- **pgTAP 495**:
  - escaneo correcto con último registro (solo series completadas y no de calentamiento del entrenamiento más reciente);
  - nunca registrado;
  - código de otra cadena y código borrado (mismo error);
  - módulo apagado (RPC y lectura de máquinas);
  - sede habitual sumada con origen `maquina` y no duplicada;
  - staff sin sede sumada;
  - RPC del módulo solo superadmin y auditada;
  - Storage de `maquinas` entre cadenas y sedes.
- **Vitest**: `lib/panel/biblioteca.ts` (sincronizar ejercicios de la máquina, mapeo de errores) e integración contra la base local.
- **Jest**: lectura del código desde la URL y formato del último registro.
- **e2e del panel**:
  - el admin crea un ejercicio;
  - el Jefe crea una máquina con ejercicios y abre la hoja de impresión;
  - en Sur (módulo apagado) no hay pestaña Máquinas;
  - el entrenador no ve Biblioteca.

## Risks / Trade-offs

- **Cambiar `maquina_select`** puede romper lecturas existentes. Hoy solo las usan los pgTAP de C-09 y la matriz de acceso (440); se actualizan en la migración y en `_matriz*.psql`.
- **El último registro viene del servidor**: lo que se entrenó sin conexión y todavía no sincronizó no aparece. Se acepta, porque escanear igual necesita conexión.
- **Bucket público de fotos**: alguien con la URL ve la foto de una máquina. Las rutas llevan uuid y no son datos personales.
- **Alcance grande** (panel, plataforma y app): se mantiene en un change porque comparten la RPC y el módulo, pero las tareas se ordenan para que la base y el panel queden verdes antes de tocar la app.

## Migration Plan

Migración `20261226120000_biblioteca_maquinas.sql`:
1. `alter type origen_sede add value 'maquina'`, en su propio archivo previo `20261226110000_origen_sede_maquina.sql`, porque un valor nuevo de enum no se puede usar en la misma transacción.
2. Recrear `maquina_select` y `puede_ver_maquina` con el módulo.
3. `escanear_maquina`.
4. `plataforma_modulo_maquinas`.
5. Bucket `maquinas` y sus políticas.

No hay datos para migrar.

## Open Questions

Resueltas el 2026-12-10: el usuario aprobó los mockups y las cuatro propuestas.
1. **Contenido del QR** (D4): ¿una URL del panel con página pública que dice "escaneá desde la app", o el código solo? Propuesta: la URL, como el QR de invitación.
2. **Fotos de máquinas** (D3): ¿bucket público como `marcas`? Propuesta: sí.
3. **Módulo apagado** (D5): ¿los miembros dejan de ver las máquinas también en la base, no solo en la interfaz? Propuesta: sí.
4. **Sede habitual al escanear** (D6): solo para quien es socio, con origen nuevo `maquina`. Propuesta: sí.

## Implementación (2026-12-10): desvíos del diseño

- **Ruta de la foto** (D3): `<gimnasio_id>/<maquina_id>/<marca de tiempo>.<ext>`, en una carpeta por máquina. La política `privado.gestiona_foto_de_maquina` exige las tres partes, una máquina no borrada de esa cadena y `puede_gestionar_maquina`.
- **Sede fija al editar** (D3): la sede se elige al crear la máquina y después es de solo lectura (el QR impreso es de esa sede). Cambiarla por la acción da `SEDE_INVALIDA`. Borrar está dentro del diálogo de editar.
- **`codigo_qr` con default `''`**: el trigger de C-09 siempre lo asigna. El default solo lo vuelve opcional en los tipos generados para poder insertar desde el panel.
- **RPC de la plataforma** (D7): se llama `admin_plataforma_modulo_maquinas`, como las demás de la plataforma, y registra `modulo_maquinas` con `registrar_accion`.
- **App** (D8): en lugar de invalidar una consulta de sedes, la ficha recarga la cadena (`recargar`) cuando la sede no estaba entre las habituales del socio, y lo avisa con "Sumamos <sede> a tus sedes habituales". La consulta de la máquina usa `networkMode: "always"` para que sin red muestre el estado sin conexión en vez de quedar esperando.
- **`EscanerQr`**: pide el permiso de la cámara en un efecto, no durante el render.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-10)
- Mockups: `openspec/changes/c-38-panel-biblioteca-maquinas-qr/mockups/`
- Approval: approved (2026-12-10, by user)
- Preview: rendered (2026-12-10, `mockups/previews/`: 11 pantallas a 1440 × 900 y 390 × 844, más módulo apagado y tema claro; sin errores de consola ni scroll horizontal)
- Visual verify: passed (2026-12-10, `mockups/verify/`: panel 1–7 a 1440 × 900 y 390 × 844 como Jefe y superadmin, app 8–11 a 390 × 844 desde la exportación web como socio). Sin scroll horizontal ni errores de consola propios; el único error en la app es el 400 esperado del código inexistente (pantalla 11). Diferencias menores: la tarjeta Módulos de la plataforma es algo más ancha que en el mockup y el botón "Escanear máquina" no lleva el ícono de QR. La cámara no se probó en el navegador (sin cámara); el escaneo queda cubierto por los tests de Jest.
