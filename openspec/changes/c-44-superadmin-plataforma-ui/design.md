# Design

## Context

Lo que ya existe y condiciona el diseño:

- C-08 dejó la sección `/plataforma` con RPC `admin_plataforma_*` (todas `security definer`, con `privado.exigir_superadmin()` primero y `privado.registrar_accion` en la misma operación) y su propio CSS (`plataforma.css`).
- `plan` y `gimnasio.plan_id` existen desde C-02; el plan hoy solo se elige al crear la cadena. `gimnasio.limite_ia_diario` nunca se usó.
- `privado.gimnasio_activo()` es verdadera solo con estado `activo`: suspendido y baja ya son solo lectura para todo el que escribe (RN-TE-04, test `060_suspension`). La app responde `baja` ante un slug inexistente (C-51).
- RLS ya permite al superadmin escribir ejercicios y alimentos globales y leer todos los consentimientos. Falta la interfaz, el registro de acciones y la marca para que los importadores respeten lo editado.
- Los importadores (`importar_ejercicios`, `importar_alimentos`) pisan los datos por clave o `fuente_ref` y solo respetan `borrado_en` y `verificado`.

## Goals / Non-Goals

**Goals:**
- Que el dueño pueda operar clientes, catálogo y auditoría sin SQL.
- Que cada cambio quede registrado en la misma operación, sin datos personales.
- Que la baja no destruya nada y se pueda deshacer hasta C-54.

**Non-Goals:**
- Cobro, precios, límite de socios, cuota diaria de IA, borrado real de una cadena.
- Subir archivos de catálogo por pantalla.

## Decisions

### D1. IA como interruptor por cadena, tope fijo de 3
`gimnasio.ia_habilitada boolean not null default false`. RPC `admin_plataforma_cambiar_ia(p_gimnasio, p_activo)` con registro `cambiar_ia` (`{ de, a }`). El tope de 3 análisis por socio y día es la constante `ANALISIS_IA_POR_SOCIO_DIA` en `packages/shared`, que C-27 reusa; no hay excepción por cadena. Apagarla no borra nada. Se elimina `limite_ia_diario`.
`admin_plataforma_crear_cadena(p_nombre, p_slug, p_ia boolean default false)` reemplaza la firma con plan; `admin_plataforma_cambiar_plan` se elimina (el valor `cambiar_plan` queda permitido en el check para no invalidar el historial). `admin_plataforma_cadenas()` devuelve `ia_habilitada` en lugar del plan.
*Alternativa*: dejar `plan` con dos filas ("Con IA", "Sin IA"). Se descarta: el usuario no vende planes elegibles y dos filas fijas esconden el dato real.

### D2. Estados y baja
- `admin_plataforma_cambiar_estado_cadena` acepta solo `activo` y `suspendido`, y solo desde `activo` o `suspendido`; si no, `ESTADO_INVALIDO`.
- `admin_plataforma_dar_de_baja_cadena(p_gimnasio, p_slug)`: exige que `p_slug` coincida con el de la cadena (`CONFIRMACION_INVALIDA`), pasa a `baja` desde `activo` o `suspendido`. Registro `dar_de_baja_cadena`.
- `admin_plataforma_reactivar_cadena(p_gimnasio)`: de `baja` vuelve a `activo`. Registro `reactivar_cadena`.
La baja no toca membresías, invitaciones, datos ni archivos. Las invitaciones de una cadena en baja ya no se pueden canjear (la cadena no está activa). C-54 agrega el borrado y se apoya en este estado.
La lista oculta las cadenas en `baja` salvo con el filtro "Mostrar bajas".

### D3. Catálogo global
Columna `editado_en_plataforma boolean not null default false` en `ejercicio` y `alimento`.
- Ejercicios: RPC `admin_plataforma_guardar_ejercicio(p_id, p_datos jsonb)` (crea con `clave` generada del nombre, estable e irrepetible, o edita) y `admin_plataforma_borrar_ejercicio(p_id)` (lógico). Al editar uno que viene de la semilla se marca `editado_en_plataforma`. Un ejercicio nuevo de la plataforma nace marcado.
- Alimentos: `admin_plataforma_guardar_alimento(p_id, p_datos jsonb)` con porciones, `admin_plataforma_verificar_alimento(p_id, p_verificado)` y `admin_plataforma_borrar_alimento(p_id)` (lógico). Fuente `plataforma` si se crea ahí; los importados conservan su fuente.
- `importar_ejercicios` e `importar_alimentos` saltean las filas marcadas y las informan en `omitidos`, igual que las borradas.
- Lo borrado deja de ofrecerse en las bibliotecas; las rutinas, plantillas y registros que ya lo usan siguen mostrándolo (no hay borrado físico). Validan los mismos límites que las tablas, repetidos con Zod en `packages/shared`.
- Listados con búsqueda sin acentos (`privado.normalizar`) y paginados.
*Alternativa*: dejar que el importador siga pisando. Se descarta: el superadmin perdería correcciones en la próxima corrida.

### D4. Auditoría de consentimientos
- `admin_plataforma_consentimientos_resumen(p_gimnasio uuid default null)`: por cadena, tipo y versión del texto, cantidad de vigentes y de retirados. Sin identidades.
- `admin_plataforma_consentimientos_de(p_email text)`: busca por email exacto (sin distinguir mayúsculas) y devuelve el historial de la persona en todas las cadenas: cadena, tipo, versión, fecha de otorgado, fecha de retirado, IP y navegador. Registro `consultar_consentimientos` con `{ resultados: n }`, **sin el email**. Sin coincidencia devuelve vacío y también registra.
- No hay escritura. Solo superadmin, también para la base (`SIN_PERMISO`).

### D5. Interfaz
Sección `(plataforma)` con navegación lateral: Cadenas, Ejercicios, Alimentos, Consentimientos, Registro. Detalle de cadena: pestañas existentes más un bloque "Análisis con IA" (interruptor con confirmación al apagar) y una zona "Dar de baja" separada y de color de peligro. Ejercicios y Alimentos: tabla con búsqueda y filtros, y diálogo de alta y edición, como el panel de la Biblioteca. Consentimientos: tarjetas de totales por cadena y campo de búsqueda de una persona. Textos en `textos.plataforma` (español rioplatense), colores y espaciados de `design-system/tokens.css`.

## Risks / Trade-offs

- Cambiar la firma de `crear_cadena` rompe al CLI y a los tests de C-08: se actualizan en la misma tarea.
- La baja es reversible solo mientras no exista C-54; la spec de C-54 deberá cambiar la reversión.
- La búsqueda de una persona expone IP y navegador al superadmin. Es la finalidad de la auditoría; queda el registro de cada consulta.
- Un ejercicio borrado de forma lógica sigue ocupando su `clave`; no se puede reutilizar para uno nuevo.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-13)
- Mockups: `openspec/changes/c-44-superadmin-plataforma-ui/mockups/` (`index.html`, 12 pantallas; base visual: mockup aprobado de C-08)
- Approval: approved (2026-12-13, by user)
- Preview: rendered (2026-12-13, `mockups/previews/1440-*.png` y `390-*.png`)
- Visual verify: passed (2026-12-13) — capturas en `mockups/verify/` a 1440×900 y 390×844; sin desborde horizontal ni errores de consola. Diferencia menor: el resumen del listado dice «1 ejercicios» (sin plural).
