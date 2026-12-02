## Context

- C-09 dejó en la base:
  - la tabla `ejercicio` con tres ámbitos y sus RLS;
  - la RPC `buscar_ejercicios(p_gimnasio, p_texto, p_equipamientos, p_musculos, p_limite, p_desde)`;
  - la RPC `duplicar_ejercicio(p_ejercicio, p_gimnasio)`, que copia también `media_path`.
- La columna `media_path` existe pero no hay bucket.
- La app móvil (C-04, C-05, C-51) ya tiene:
  - pestañas con Expo Router y componentes base (`Pantalla`, `Texto`, `Boton`, `Basicos`);
  - tokens de la marca de la cadena e i18n es-AR;
  - el cliente Supabase y la cadena activa en `estado/`.
- `packages/shared` tiene:
  - los enums y sus etiquetas (`etiquetas.es-AR.ts`);
  - el esquema `ejercicioPersonalizadoSchema`.
- No hay TanStack Query instalado todavía, aunque el stack lo prevé.

## Goals / Non-Goals

**Goals**
- Buscar, filtrar y abrir la ficha de cualquier ejercicio visible en la cadena activa.
- Crear, editar, duplicar y borrar ejercicios personales, con foto opcional.
- Dejar la lista lista para reutilizarse como selector en C-13 (modo "elegir ejercicio").

**Non-Goals**
- "Recientes" con datos (C-14).
- Historial personal (C-17).
- Uso sin conexión (C-15).
- Imágenes de los globales (PA-04).
- Media de los ejercicios del gimnasio (panel, Fase 3).
- Video.
- QR de máquinas.

## Decisions

### D1. Navegación
- Stack `apps/mobile/src/app/ejercicios/` con estas pantallas:
  - `index` (biblioteca);
  - `[id]` (ficha);
  - `nuevo`;
  - `[id]/editar`.
- Se entra desde una fila "Ejercicios" en la pestaña Entrenamiento, debajo del botón "Empezar entrenamiento vacío".
- La pantalla `index` acepta un parámetro `modo=elegir`, que C-13 usará para seleccionar ejercicios. En C-11 solo se deja el parámetro tipado, sin comportamiento.
- *Alternativa descartada*: una quinta pestaña. IN-06 fija cuatro.

### D2. Datos con TanStack Query
- Se instala `@tanstack/react-query` con un `QueryClient` en el layout raíz.
- La búsqueda usa `useInfiniteQuery` con estas reglas:
  - páginas de 30;
  - clave `['ejercicios', gimnasioId, texto, equipamientos, musculos]`;
  - texto con debounce de 250 ms.
- La ficha lee la fila con `select` por id. Las mutaciones (crear, editar, duplicar y borrar) invalidan `['ejercicios', gimnasioId]`.
- Todo pasa por `lib/ejercicios.ts`, que traduce camelCase ↔ columnas y los errores de Postgres a códigos de la app:
  - `23505` → `NOMBRE_REPETIDO`;
  - `42501` → `SIN_PERMISO`;
  - `CADENA_SUSPENDIDA`;
  - error de red → `SIN_CONEXION`.
- *Alternativa*: seguir con `useEffect` y estado local. Se descarta porque C-13 a C-17 necesitan caché e invalidación.

### D3. Filtros
- Una fila de chips arriba de la lista: "Equipamiento" y "Músculo".
- Cada chip abre una hoja inferior de selección múltiple, con "Limpiar" y "Aplicar".
- Los chips activos muestran el valor, o "Mancuerna +1" si hay más de uno.
- El músculo filtra por primario o secundario, igual que la RPC.
- Con filtros activos se ocultan "Recientes" y la separación A–Z: se muestra una sola lista de resultados con el total cargado.

### D4. Lista y ficha
- **Cada fila de la lista** muestra:
  - una miniatura de 44 px: la foto, o un círculo con el acento suave y la inicial del músculo primario;
  - el nombre;
  - "Equipamiento · Músculo primario";
  - una marca "Personal" o "Del gimnasio" cuando corresponde. Los globales no llevan marca.
- **La ficha** tiene:
  - la foto en 4:3, o el marcador;
  - chips de equipamiento, músculo primario y secundarios;
  - el tipo con los campos que se registran (RN-EJ-03, desde las etiquetas compartidas);
  - las secciones "Instrucciones" y "Errores comunes", que se ocultan si están vacías;
  - "Tu historial" con un estado vacío.
- **Acciones de la ficha**: el botón "Duplicar" siempre; en los personales propios, "Editar" y "Borrar" en un menú.
- **Borrar** pide confirmación y hace `update borrado_en = now()`.

### D5. Formulario
- Campos, en orden:
  1. nombre;
  2. equipamiento (hoja de selección única);
  3. músculo primario (única);
  4. tipo (única, con la descripción de qué se registra);
  5. músculos secundarios (múltiple, sin el primario);
  6. instrucciones y errores comunes (texto multilínea, 2000 caracteres como máximo);
  7. foto.
- Valida con `ejercicioPersonalizadoSchema` ampliado con `instrucciones` y `erroresComunes` opcionales. Los mensajes salen del i18n.
- "Guardar" queda deshabilitado mientras faltan obligatorios. El error de nombre repetido se muestra bajo el campo.
- Al cambiar el primario se lo quita de los secundarios.

### D6. Foto del ejercicio personal
- **Bucket privado `ejercicios-media`**, creado en una migración:
  - 5 MB como máximo;
  - `image/jpeg`, `image/png` y `image/webp`.
- **Ruta**: `<gimnasio_id>/<usuario_id>/<uuid>.jpg`.
- **Políticas** sobre `storage.objects`, para `bucket_id = 'ejercicios-media'`:
  - insert y delete: el primer segmento es una cadena activa donde el usuario es miembro activo y el segundo segmento es `auth.uid()`;
  - select:
    - lo anterior (el dueño ve sus archivos, incluso antes de guardar el ejercicio), o
    - existe un ejercicio no borrado con `media_path = name` que el usuario puede ver (`privado.puede_ver_ejercicio`). Así la copia de un duplicado sigue mostrando la foto del original.
- **Subida**:
  - elegir con `expo-image-picker` (galería o cámara);
  - redimensionar a 1280 px de lado mayor y JPEG 0,8 con `expo-image-manipulator`;
  - subir y guardar `media_path`.
- Al reemplazar o quitar la foto se borra el archivo anterior solo si no lo usa otro ejercicio. Si es de un original duplicado, no es del socio y la política no lo deja borrar.
- **Mostrar**: `createSignedUrl` de 10 minutos, cacheada por TanStack Query 8 minutos.
- *Riesgo*: un archivo subido y nunca guardado queda huérfano. Se acepta en F1; se limpia con un job en C-26 (anotado).

### D7. Sin conexión y errores
- C-11 necesita conexión.
- Error de red: estado "Sin conexión" con "Reintentar".
- Cadena suspendida: aviso y acciones de escritura deshabilitadas (la lectura sigue).

### D8. Accesibilidad y marca
- Todo con tokens (regla 9): objetivos táctiles de `touch-min` o más, etiquetas accesibles en chips e íconos.
- La lista se hace con `FlatList` virtualizada.

## Risks / Trade-offs

- **Las políticas de Storage tocan datos privados.** Se cubren con pgTAP, probando acceso cruzado entre cadenas y entre socios. Es el punto que requiere revisión humana antes de apply.
- **Búsqueda con debounce en redes lentas.** Las respuestas viejas se descartan por la clave de la query.
- **PA-04 sigue abierta**: los globales se ven con el marcador hasta que se decida. La ficha ya soporta foto, así que no habrá que tocarla.

## Migration Plan

- Migración `20261206120000_ejercicios_media.sql`: bucket y políticas. No modifica tablas existentes.
- Rollback: borrar las políticas y el bucket vacío.

## Open Questions

- Ninguna bloqueante.
- A confirmar con el usuario: foto sí y video no en F1; globales sin imagen mientras siga abierta PA-04.

## UI Mockups

- Design system revision: 1
- Decision: yes — 2026-12-02 (política `system-and-mockups`; pantallas nuevas en la app)
- Mockups: `openspec/changes/c-11-mobile-biblioteca-ejercicios/mockups/`
- Approval: approved (2026-12-02, by user)
- Preview: rendered (2026-12-02, `mockups/previews/`: escritorio 1440 oscuro Cadena Norte y claro Cadena Sur; móvil 390 oscuro, sin scroll horizontal)
- Visual verify: passed (2026-12-02, web de Expo a 390 × 844 con Supabase local, tema oscuro de Cadena Norte; capturas en `mockups/verify/`)
  - Revisadas en el navegador: 1, 2, 3, 4, 5, 8, 9 (copia sin foto), 10, 11, 13 y 15. Sin errores de consola ni solicitudes fallidas.
  - Cubiertas solo por los tests de pantalla: 6 (sin resultados), 7 (sin conexión), 12 (cadena suspendida) y 14 (nombre repetido). La foto subida en la ficha y el selector de cámara/galería no se probaron en un dispositivo; el bucket se verificó contra la API de Storage local.
  - Diferencias menores, aceptadas:
    - la ficha suma los chips de equipamiento y músculos (pedidos en D4);
    - "Qué se registra" no lleva unidades ("peso + reps" en vez de "kg + reps"), porque la unidad depende de la preferencia del socio; las columnas de la ficha sí usan su unidad (KG o LB).
- Pantallas:
  - Entrenamiento con la fila "Ejercicios";
  - biblioteca: inicio con Recientes vacío y A–Z, búsqueda con resultados, filtros activos, hoja de filtro, sin resultados y sin conexión;
  - ficha de un global sin foto y de un personal con foto, con el menú de acciones;
  - crear ejercicio, vacío y con error de nombre repetido;
  - confirmación de borrado.
