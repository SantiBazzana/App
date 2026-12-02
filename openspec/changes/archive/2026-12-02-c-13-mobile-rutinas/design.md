# Design

> **Aprobación**: pendiente. Antes de `apply` hacen falta el plan (D1 a D12) y el mockup aprobados.

## Context

- **C-12** dejó:
  - `carpeta_rutina`, `rutina` (cuatro dueños), `ejercicio_de_rutina` y `asignacion_rutina`, con RLS;
  - la RPC `copiar_rutina`;
  - el seed con plantillas, una rutina asignada y una carpeta.

  El guardado se hace por tabla, fila por fila. No hay forma atómica de reemplazar la lista de ejercicios.
- **C-11** dejó:
  - la biblioteca de ejercicios en la app (`/ejercicios`), con búsqueda, filtros y ficha;
  - los hooks en `estado/ejercicios.ts`;
  - TanStack Query instalado;
  - el patrón de estados: sin conexión con "Reintentar" y cadena suspendida en solo lectura.
- **Preferencias**: el socio elige kg o lb. La base guarda siempre kg (regla 7), y `packages/shared/unidades` convierte.
- **Nombres**: la RLS de `perfil` y `perfil_cadena` solo deja leer los datos propios, así que el socio no puede leer el nombre del entrenador directo.
- **Términos**: desde C-12 cubren que las rutinas propias no las revisa el gimnasio (sección "Rutinas que armás vos"). No hace falta otra casilla.

## Goals / Non-Goals

**Goals:**
- US-020: crear y organizar rutinas, con carpetas, reordenar y superseries.
- US-021: explorar y copiar plantillas.
- US-022 (parte F1): ver la rutina asignada con la etiqueta del entrenador.

**Non-Goals:**
- Empezar la rutina (C-16).
- Usarla sin conexión (C-15).
- Historial y "Anterior" por ejercicio (C-14 a C-17).
- Asignar desde el panel (C-39).

## Decisions

### D1. "Mis rutinas" vive en la pestaña Entrenamiento

Debajo de "Empezar entrenamiento vacío" y de la fila "Ejercicios" (C-11) van, en este orden:
1. la sección **"De tu entrenador"**, solo si hay rutinas asignadas. Cada una lleva la etiqueta "De Elena" (nombre del entrenador en esa cadena);
2. **las carpetas**, plegables, con la cantidad de rutinas;
3. **las rutinas sin carpeta**.

Arriba de la sección, dos botones: **"Nueva rutina"** y **"Explorar"**.

Cada rutina muestra su nombre y el resumen de sus primeros ejercicios ("Press de banca, Jalón al pecho y 2 más").

### D2. Rutas

| Ruta | Pantalla |
|---|---|
| `/rutinas/[id]` | Detalle de una rutina propia, asignada o plantilla |
| `/rutinas/nueva`, `/rutinas/[id]/editar` | Editor |
| `/rutinas/elegir-ejercicios` | Biblioteca de C-11 en modo selección múltiple |
| `/rutinas/explorar` | Plantillas por origen |
| `/rutinas/carpeta/[id]` | No hay: las carpetas se pliegan en la misma lista |

Las acciones de carpeta y de rutina van en hojas y diálogos, como en C-11.

### D3. Detalle de la rutina

- **Contenido**: nombre, notas y, por cada ejercicio:
  - la miniatura y el nombre;
  - los objetivos en una línea ("4 series · 8–12 reps · 60 kg · descanso 1:30");
  - sus notas.
- **Superseries**: una barra vertical de color une los ejercicios del mismo grupo, con la etiqueta "Superserie" (2 ejercicios) o "Circuito" (3 o más).
- **Ejercicio borrado**: se muestra con la etiqueta "Borrado de la biblioteca".
- **Botón principal**: "Empezar rutina", deshabilitado hasta C-16, igual que "Empezar entrenamiento vacío".

Según el tipo de rutina:

| Rutina | Acciones |
|---|---|
| Propia | Editar, y en "⋯": duplicar, mover a carpeta y borrar |
| Asignada | Etiqueta "Asignada por Elena · solo lectura" y "Copiar para editarla" |
| Plantilla | Origen ("General", "Del gimnasio" o "De Elena") y "Copiar a Mis rutinas" |

Copiar o duplicar llama a `copiar_rutina` y abre la copia.

### D4. Editor: todo se guarda junto

- **Campos**: nombre (obligatorio, hasta 80 caracteres) y notas (opcionales).
- **Lista de ejercicios**: cada tarjeta muestra los objetivos y un menú con:
  - editar objetivos;
  - agrupar con el siguiente o quitar de la superserie;
  - subir y bajar;
  - quitar.
- **Agregar ejercicios**: el botón abre la biblioteca en modo selección. El socio marca varios y toca "Agregar (3)".
- **Estado mientras edita**: todo queda en memoria (Zustand o estado local) y se guarda con **"Guardar"**.
- **Salir sin guardar**: si hay cambios, la app pregunta "¿Descartar los cambios?".

**Guardar llama a la RPC nueva** `public.guardar_rutina(p_rutina uuid, p_gimnasio uuid, p_nombre text, p_notas text, p_ejercicios jsonb) returns uuid`:
- es `security invoker`, así que valen la RLS y los triggers de C-12 (ejercicio permitido y tope de 50);
- con `p_rutina` null crea una rutina del socio; si no, actualiza la propia;
- reemplaza la lista de ejercicios en la misma transacción.

*Alternativa descartada*: guardar fila por fila desde la app. Un corte de red a mitad de camino deja la rutina incompleta.

### D5. Objetivos según el tipo de ejercicio

La hoja "Objetivos" muestra:
- **siempre**: series, descanso y notas;
- **según el tipo de ejercicio** (`CAMPOS_POR_TIPO_EJERCICIO` de `packages/shared`):
  - peso (en kg o lb según la preferencia, y se guarda en kg);
  - repeticiones, con un selector "Fijas | Rango";
  - duración;
  - distancia.

| Tipo | Objetivos |
|---|---|
| Peso y repeticiones | series, peso, reps, descanso |
| Duración | series, duración, descanso |
| Distancia y duración | distancia, duración |

Todos son opcionales.

**Validación**: un esquema Zod nuevo en `packages/shared` (`ejercicioDeRutinaSchema` y `rutinaSchema`) usa los mismos límites que la base (C-12 D5):
- series de 1 a 20;
- repeticiones de 1 a 999, con el rango completo y ordenado;
- descanso de 0 a 60 minutos;
- notas de hasta 500 caracteres;
- hasta 50 ejercicios.

El descanso se elige en pasos de 15 segundos ("1:30").

### D6. Reordenar manteniendo presionado (US-020)

- **Arrastre**: manteniendo presionada una tarjeta del editor (o una rutina o carpeta en "Mis rutinas") se arrastra a otra posición. Usa `react-native-gesture-handler` y `react-native-reanimated`, que ya están instalados.
- **Librería**: en `apply` se prueba `react-native-reorderable-list` con Expo 58. Si no anda, se hace una lista propia con esas dos.
- **Accesibilidad**: cada tarjeta ofrece las acciones "Subir" y "Bajar" para lectores de pantalla y para quien no puede arrastrar.
- **Al soltar**:
  - en el editor, el orden nuevo queda en memoria hasta "Guardar";
  - en "Mis rutinas" se guarda `orden` de las rutinas o carpetas afectadas.

### D7. Superseries

- En el menú de un ejercicio, "Agrupar con el siguiente" les da a los dos el mismo `grupo_superserie`. Si el siguiente ya está en un grupo, se suma a ese grupo.
- "Quitar de la superserie" lo saca del grupo. Si el grupo queda con uno solo, ese también pierde el grupo.
- Al guardar, los números de grupo se renumeran 1, 2, 3 en el orden de la lista.
- Los ejercicios de un grupo se mueven de a uno, y una función pura los vuelve a dejar juntos. Si al reordenar un ejercicio queda separado de su grupo, sale del grupo.

### D8. Carpetas y orden

- **"Nueva carpeta"** pide el nombre en un diálogo (1 a 60 caracteres).
- **El menú de la carpeta** ofrece:
  - renombrar;
  - borrar, con el aviso "Las rutinas quedan sin carpeta. No se borra ninguna rutina.".
- **"Mover a carpeta"** abre una hoja con las carpetas, "Sin carpeta" y "Nueva carpeta".
- **Carpetas, rutinas y asignaciones** se escriben por tabla: C-12 ya da los permisos y son cambios de una fila.

### D9. Explorar

- Arriba, un selector "Generales | Del gimnasio | De entrenadores". Cada opción lista sus plantillas con nombre, resumen y cantidad de ejercicios.
- "De entrenadores" agrupa las plantillas por entrenador.
- Tocar una plantilla abre su detalle (D3), con "Copiar a Mis rutinas".
- Al copiar, un aviso confirma "Copiada a Mis rutinas" y la app abre la copia.

### D10. RPC de lectura con el nombre del entrenador

`public.rutinas_de_la_app(p_gimnasio uuid)` es `security invoker`. Devuelve las rutinas que la RLS deja ver en esa cadena, sin borradas, con:
- `id`, `propietario`, `es_plantilla`, `carpeta_id`, `nombre`, `notas`, `orden`, `origen_rutina_id`;
- `asignada` (si tiene una asignación activa para el usuario);
- `autor_nombre`: el nombre y la inicial del apellido del entrenador en esa cadena, solo en las rutinas de entrenador;
- `cantidad_ejercicios` y `resumen`: los nombres de los primeros dos ejercicios.

El nombre sale de `privado.nombre_de_entrenador(p_entrenador, p_gimnasio)`, una función `security definer`. Devuelve el nombre solo si:
- el pedido tiene sesión;
- quien pregunta es miembro activo de esa cadena;
- la persona tiene o tuvo el rol de entrenador ahí.

Si no, devuelve null. No expone nada más del perfil.

El detalle de una rutina se lee por tabla, con PostgREST embebido (`rutina` → `ejercicio_de_rutina` → `ejercicio`). La RLS de C-12 ya filtra qué ve cada uno.

### D11. Sin conexión y cadena suspendida

Igual que C-11:
- **Sin conexión**: "Sin conexión" con "Reintentar". El uso de rutinas sin conexión llega con C-15.
- **Cadena suspendida**:
  - "Mis rutinas", los detalles y Explorar se ven;
  - "Nueva rutina", editar, copiar, duplicar, carpetas, mover y borrar quedan deshabilitados;
  - un aviso explica que el servicio está suspendido.

### D12. Tests

- **`packages/shared`** (Vitest):
  - los esquemas de rutina y objetivos (límites, rango, fijas contra rango);
  - las funciones puras de superseries (agrupar, quitar y renumerar al reordenar);
  - el resumen de objetivos ("4 series · 8–12 reps · 60 kg").
- **App** (Jest + RNTL):
  - "Mis rutinas" con carpetas y asignadas;
  - detalle de cada tipo de rutina;
  - editor (agregar, objetivos según el tipo, superserie, reordenar con "Subir/Bajar", guardar y descartar);
  - Explorar y copiar;
  - carpetas;
  - sin conexión y cadena suspendida.
- **pgTAP** (`210_rutinas_app`):
  - `guardar_rutina` crea, actualiza y reemplaza los ejercicios de forma atómica. Si falla un ejercicio, no cambia nada;
  - `guardar_rutina` rechaza rutinas ajenas, asignadas y de otra cadena;
  - `rutinas_de_la_app` devuelve lo visible con el nombre del entrenador, y sin nombres fuera de la cadena;
  - con la cadena suspendida, guardar se rechaza.

## UI Mockups

- Design system revision: 1
- Decision: yes — 2026-12-02 (política `system-and-mockups`; pantallas nuevas en la app)
- Mockups: `openspec/changes/c-13-mobile-rutinas/mockups/`
- Approval: approved (2026-12-02, by user)
- Preview: rendered (2026-12-02, `mockups/previews/`: escritorio 1440 × 900 y móvil 390 × 844, oscuro Cadena Norte y claro Cadena Sur)
- Visual verify: passed (2026-12-02, web de Expo a 390 × 844 y 1440 × 900 con Supabase local y el seed, tema oscuro de Cadena Norte; capturas en `mockups/verify/`)
  - Revisadas en el navegador: Mis rutinas, detalle asignada, detalle propia, editor, arrastre (durante y después), hoja de objetivos, error de rango, agregar ejercicios, opciones del ejercicio, superserie, guardado, acciones de la rutina, mover a carpeta, menú y renombrar carpeta, Explorar (generales y de entrenadores), plantilla de entrenador, copia con aviso, nueva rutina y descartar cambios. Después del arreglo de abajo, todas las solicitudes respondieron 200 y no hubo errores de consola nuevos.
  - Cubiertas solo por los tests de pantalla: estado vacío, sin conexión, cadena suspendida, borrar carpeta y borrar rutina.
  - Defectos encontrados y corregidos en la verificación:
    - el detalle no cargaba (400 de PostgREST): la autorreferencia se pide con `origen:origen_rutina_id(...)` y no con el nombre de la restricción;
    - en la web, los campos de texto desbordaban las filas de dos columnas de la hoja de objetivos (`minWidth: 0` en `CampoTexto`);
    - con una carpeta vacía, las rutinas sueltas parecían estar dentro: ahora van en su propio bloque y la carpeta dice "Carpeta vacía".
  - Diferencias menores, aceptadas:
    - la barra de acento de la superserie se corta entre tarjetas en el editor (en el detalle es continua);
    - en escritorio la pantalla ocupa todo el ancho, igual que el resto de la app (el mockup la muestra dentro de un marco de teléfono);
    - para mover una tarjeta hay que pasar el centro de la vecina, la regla usual de estas listas.

## Risks / Trade-offs

- **Arrastrar en Expo 58**: si la librería no anda, la lista propia lleva más trabajo. "Subir/Bajar" cubre el caso igual.
- **El editor guarda todo junto**: si el socio cierra la app sin guardar, pierde los cambios. Es lo esperable en un formulario, y la app avisa al salir con cambios.
- **El nombre del entrenador se ve en toda la cadena**: es personal del gimnasio, y la etiqueta lo pide (RN-RU-03). Solo se muestra el nombre y la inicial del apellido.
- **`rutinas_de_la_app` devuelve todo junto** (propias, asignadas y plantillas): la cantidad es chica. Si crece, se pagina en Explorar.

## Migration Plan

1. Migración `supabase/migrations/20261208120000_rutinas_app.sql` con `guardar_rutina`, `rutinas_de_la_app` y `privado.nombre_de_entrenador`, más el test pgTAP `210`.
2. Zod y funciones puras en `packages/shared`, con tests.
3. Pantallas, hooks e i18n en la app, con tests de pantalla.
4. Verificación visual contra el mockup aprobado, en web de Expo a 390 × 844, y los tests.

**Rollback**: borrar las dos RPC y la función privada. Las tablas de C-12 no cambian.
