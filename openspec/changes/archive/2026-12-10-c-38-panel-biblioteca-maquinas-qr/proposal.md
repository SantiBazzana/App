# Proposal

## Why

La base ya tiene ejercicios del gimnasio, máquinas por sede con su código QR y los permisos para gestionarlos (C-09). Pero nadie puede usarlos sin escribir SQL: el panel no tiene sección Biblioteca y la app no sabe escanear. US-073 y RN-EJ-08 piden que el gimnasio cargue sus propios ejercicios y, si contrató el módulo de máquinas (RN-EJ-09), que imprima un QR por máquina. Al escanearlo, el socio ve los ejercicios de esa máquina y su último registro en cada uno. Con el marco del panel listo (C-35), toca abrir la sección **Biblioteca**.

## What Changes

- **Biblioteca del panel** (`/panel/[cadena]/biblioteca`), para el Jefe y los admins de sede:
  - **Ejercicios del gimnasio**: listado con búsqueda y filtros, alta, edición y borrado lógico. Los campos siguen RN-EJ-04: nombre, equipamiento, músculo primario, secundarios, tipo, instrucciones y errores comunes. No hay imagen (PA-04).
  - **Máquinas** (solo con el módulo encendido):
    - inventario por sede con nombre, ubicación y foto opcional;
    - ejercicios asociados, globales o del gimnasio;
    - QR imprimible, de a uno o una hoja por sede.
  - El admin de sede ve y gestiona las máquinas de sus sedes; el Jefe, las de todas.
- **Plataforma**: el superadmin enciende o apaga el módulo de máquinas de cada cadena, con auditoría. Al apagarlo no se borra nada.
- **Base de datos**:
  - RPC `escanear_maquina(p_codigo)`:
    - exige el módulo encendido y ser miembro de la cadena;
    - devuelve la máquina, su sede y sus ejercicios con las series del último entrenamiento de la persona en cada uno;
    - suma la sede a las habituales del socio, con un origen nuevo `maquina` (RN-TE-08).
  - Con el módulo apagado, los miembros dejan de ver las máquinas; el superadmin las sigue viendo.
  - RPC de la plataforma para el módulo y bucket nuevo `maquinas` para las fotos.
- **App móvil** (solo con el módulo encendido):
  - en Entrenar, "Escanear máquina" abre la cámara;
  - si la cámara no está disponible, se puede escribir el código;
  - la pantalla de la máquina muestra sus ejercicios con el último registro y un botón para empezar un entrenamiento con esos ejercicios;
  - escanear necesita conexión.
- **QR**: el código lleva una URL del panel (`/m/<código>`). Si alguien lo escanea con la cámara del teléfono, una página pública le dice que lo escanee desde la app del gimnasio, sin mostrar datos de la máquina.

## Capabilities

### New Capabilities
- `escaneo-de-maquinas`: escanear el QR desde la app, qué devuelve, quién puede, la sede habitual y el módulo apagado.

### Modified Capabilities
- `panel-del-gimnasio`:
  - nuevos requisitos "Ejercicios del gimnasio en el panel" y "Máquinas y QR en el panel";
  - "Navegación por rol": Biblioteca pasa a disponible.
- `maquinas-de-la-sede`: "Quién ve las máquinas" exige el módulo encendido para los miembros.
- `plataforma-superadmin`: nuevo requisito "Módulo de máquinas por cadena".

## Impact

- **Base de datos**: migración con `escanear_maquina`, el valor `maquina` en `origen_sede`, la política de lectura de `maquina` atada al módulo, la RPC del módulo para la plataforma y el bucket `maquinas` con sus políticas. Con pgTAP:
  - QR de otra cadena;
  - último registro por ejercicio;
  - módulo apagado;
  - sede habitual;
  - acceso cruzado entre cadenas y roles.
- **Web**:
  - páginas `app/(panel)/panel/[cadena]/biblioteca/` (ejercicios, máquinas, impresión) y sus acciones;
  - `lib/panel/biblioteca.ts`;
  - el interruptor en el detalle de la cadena de la plataforma;
  - página pública `app/m/[codigo]`;
  - `secciones.ts` y textos en `i18n/es-AR.ts`.
- **Móvil**:
  - pantallas `maquina/escanear` y `maquina/[codigo]`;
  - el botón en Entrenar;
  - `cargarCadena` lee `modulo_qr_maquinas`;
  - textos en i18n.
  - `expo-camera` ya está instalado: se reusa el escáner del canje de invitaciones (C-07).
- **Fuera de alcance**: imágenes de ejercicios (PA-04), abrir la app desde la cámara del sistema (deep links) y las plantillas de rutina del gimnasio (C-39).
