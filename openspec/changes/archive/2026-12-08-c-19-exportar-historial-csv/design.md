# Design

## Context

- **C-14:** guarda entrenamientos, ejercicios y series en el servidor (`entrenamiento`, `ejercicio_de_entrenamiento`, `serie_registrada`). Los pesos están siempre en kg (RN-EN-09).
- **C-15:** guarda en SQLite los entrenamientos del teléfono. Los ya sincronizados se conservan solo 90 días.
- **C-18:** muestra Progreso combinando el servidor con lo local (`combinarEntrenamientos`): lo pendiente del teléfono gana y lo borrado en el teléfono no se muestra.
- **C-25:** dejó el patrón de pantalla de exportación, con avisos de sin conexión y de pendientes (`usePendientesSinSincronizar`, `DatosTitular.tsx`).
- **Compartir archivos:** la app ya usa `expo-file-system`. Para compartir un archivo (no un enlace) en Android hace falta `expo-sharing`; `Share` de React Native solo comparte texto o URL.

## Goals / Non-Goals

**Goals:**
- un CSV con una fila por serie, que abra bien en Excel en español;
- que incluya lo pendiente del teléfono;
- generado en el teléfono y compartido con la hoja nativa.

**Non-Goals:**
- filtros por fecha o por ejercicio;
- otros formatos;
- comidas;
- exportación desde el panel web.

## Decisions

### D1. Lectura del servidor: `series_para_exportar(p_gimnasio uuid)`
- `security invoker`, con filtro por `auth.uid()` y la cadena pedida, como `entrenamientos_para_progreso` (C-18). La RLS de C-14 se aplica igual.
- **Columnas:**
  - del entrenamiento: `entrenamiento_id`, `inicio`, `titulo`;
  - del ejercicio: `ejercicio_orden`, `ejercicio_nombre`, `tipo_ejercicio`;
  - de la serie: `numero`, `tipo_serie`, `peso_kg`, `reps`, `duracion_s`, `distancia_m`, `rpe`, `rir`.
- **Filtros:** series completadas y no borradas, de entrenamientos terminados (`fin` no nulo) y no borrados.
- **Orden:** por `inicio`, `ejercicio_orden` y `numero`.
- **Ejercicio dado de baja:** el nombre se lee con un join a `ejercicio`. Lo implementado: la baja es lógica (`borrado_en`) y `puede_ver_ejercicio` no la filtra, así que el dueño sigue viendo el nombre y la función queda `security invoker`. El pgTAP lo prueba con un ejercicio personal dado de baja.
- **Permisos:** `execute` para `authenticated`; nada para `anon`.

### D2. Lo del teléfono y la combinación (`apps/mobile/src/offline/historial-local.ts`)
- `seriesLocalesParaExportar(tx, ctx, nombres)` lee los entrenamientos terminados del socio en la cadena:
  - los no borrados, con sus series completadas, en la misma forma que D1;
  - la lista de ids borrados en el teléfono;
  - los ids pendientes o rechazados.
- `combinarHistorial(servidor, locales)` agrupa por `entrenamientoId`:
  - lo borrado en el teléfono no entra;
  - lo pendiente o rechazado del teléfono reemplaza al entrenamiento del servidor;
  - lo que solo está en el teléfono se agrega.
  - Es el mismo criterio que `combinarEntrenamientos` de C-18. Queda en un módulo propio para no tocar Progreso.
- El nombre del ejercicio local sale del caché del catálogo (`nombres`, armado con `useCatalogoSinConexion`); el teléfono no guarda nombres con la sesión. Si no aparece, la celda queda vacía y no se rompe la exportación.

### D3. CSV en `@app/shared` (`src/historial/csv.ts`)
- Firma: `historialACsv(filas, opciones)`.
  - `filas`: las de D1 y D2 en una forma común.
  - `opciones`: `{ unidadPeso, zona, encabezados, etiquetasTipoSerie, etiquetasTipoEjercicio }`.
  - Devuelve el texto con BOM.
- Los textos visibles (encabezados y etiquetas) los pasa la app desde `es-AR` (regla dura 10). `shared` no tiene textos de UI.
- **Formato:**
  - separador `;` y fin de línea `\r\n`;
  - números con coma decimal, sin separador de miles y sin ceros de más (`60`, `8,5`, `220,46`);
  - comillas dobles cuando el valor tiene `;`, `"`, `\r` o `\n`, con las comillas internas duplicadas;
  - fecha `AAAA-MM-DD HH:mm` en la zona del teléfono (`zonaDelTelefono()` de C-18), con la función de fechas locales que ya usa `@app/shared`.
- **Peso:** con `kgALb` de `unidades.ts` (regla dura 6) y `redondear(…, 2)`. `mostrarPeso` redondea a 1 decimal para la pantalla, por eso no se usa. El encabezado del peso depende de la unidad: "Peso (kg)" o "Peso (lb)". En los tipos con peso corporal, el peso es el lastre o la asistencia, como lo registra la app; la columna "Tipo de ejercicio" lo aclara.
- **Nombre del archivo:** `nombreArchivoHistorial(fecha, zona)` devuelve `historial-AAAA-MM-DD.csv`.

### D4. Escribir y compartir (`apps/mobile/src/lib/compartir-archivo.ts`)
- Escribe el texto con `File` de `expo-file-system` en `Paths.cache`, pisando el archivo anterior del día.
- Comparte con `Sharing.shareAsync(uri, { mimeType: "text/csv", UTI: "public.comma-separated-values-text", dialogTitle })`.
- En la web de desarrollo (`compartir-archivo.web.ts`) descarga el archivo con un enlace `blob:`.
- **Dependencia:** `expo-sharing`, instalada con `npx expo install expo-sharing` para que quede la versión del SDK 58.
- La pantalla importa `compartirArchivo` de ese módulo, que los tests reemplazan con `jest.mock`. Los datos los arma `useHistorialParaExportar` (`src/estado/exportar-historial.ts`).

### D5. Pantalla y navegación
- **Perfil:** una fila nueva "Exportar mi historial", con el subtítulo "CSV para Excel o Google Sheets", antes de "Privacidad".
- **`/exportar-historial`:** pantalla con `PantallaAcceso` y vuelta a "Perfil", igual que C-25.
  - **Resumen:** "N entrenamientos · M series" y "El peso va en kg" o "en lb".
  - **Qué incluye:** la lista de columnas.
  - **Avisos:** sin conexión (botón desactivado), N entrenamientos sin sincronizar (se exporta igual) y sin entrenamientos (botón desactivado).
  - **Botón** "Exportar CSV": mientras arma el archivo muestra "Preparando…" y después abre la hoja de compartir. Un error muestra un aviso con reintento.
- La consulta al servidor se hace al abrir la pantalla, así el resumen muestra números reales. El archivo se arma al tocar el botón, con esos mismos datos.
- La hoja de compartir es del sistema y no entra en el mockup.

### D6. Tests
- **pgTAP** (`supabase/tests/420_series_para_exportar.test.sql`):
  - solo las series del socio y de la cadena;
  - incluye el calentamiento;
  - excluye las no completadas, las borradas, los entrenamientos borrados y los que están en curso;
  - mantiene el orden;
  - anónimo sin acceso;
  - nombre de un ejercicio dado de baja.
- **Vitest en shared:**
  - filas = series;
  - encabezado según la unidad y conversión a lb;
  - coma decimal;
  - vacíos;
  - comillas y `;`;
  - BOM y acentos;
  - fecha local en `America/Argentina/Buenos_Aires`;
  - nombre del archivo.
- **Jest en mobile:**
  - `combinarHistorial`: pendiente gana, borrado local afuera, solo local se agrega;
  - `seriesLocalesParaExportar` con SQLite en memoria (patrón de C-15);
  - pantalla con RNTL: sin conexión, pendientes, vacío, exportar (llama a compartir con el texto esperado) y error.

## Risks / Trade-offs

- **Historiales largos:** un historial muy largo, de miles de series, se arma en memoria. Con un uso normal (unas 100 series por semana durante años) son decenas de miles de filas y algunos MB. Es aceptable para F1. Si hiciera falta, se pagina la función.
- **Nombre del ejercicio:** sale del ejercicio actual. Si el socio renombró un ejercicio personal, el CSV muestra el nombre nuevo también en las sesiones viejas. Es lo mismo que muestra la app.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-08)
- Mockups: `openspec/changes/c-19-exportar-historial-csv/mockups/`
- Approval: approved (2026-12-08, by user)
- Preview: rendered (2026-12-08, `mockups/previews/desktop-1440.png`, `mockups/previews/mobile-390.png`)
- Visual verify: passed (2026-12-08, `mockups/verify/`). App web local con el seed (socio.centro): Perfil (1), listo en kg (2, también a 1440) y en lb (3) coinciden con el mockup; el CSV real se leyó interceptando la descarga (BOM, `;`, CRLF, coma decimal, 10 series con calentamiento, lb convertido). Sin errores de consola de estas pantallas; la RPC respondió 200. Diferencias menores aceptadas: las filas de Perfil no llevan íconos, como el resto de la lista de la app; la unidad no va en negrita; a 1440 la pantalla ocupa todo el ancho, como las otras pantallas de la app en la web. Sin conexión, pendientes, preparando, vacío y error se verificaron con los tests de pantalla (Jest), no en el navegador; la hoja nativa de compartir no se puede ver en la web.
