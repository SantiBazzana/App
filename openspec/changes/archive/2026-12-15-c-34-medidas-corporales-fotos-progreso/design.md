# Design

## Context

- C-18 dejó la pantalla de Progreso (`apps/mobile/src/app/progreso.tsx`) y gráficos propios con `react-native-svg`.
- C-20 y C-27 dejaron el patrón de datos personales por cadena (DD-13): `usuario_id` + `gimnasio_id`, RLS forzada, funciones `privado.puede_ver_*` / `puede_escribir_*` con membresía de socio, consentimiento vigente y cadena activa para escribir.
- C-27 dejó el patrón de bucket privado (`fotos-comida`): JPEG de hasta 2 MB, ruta `<persona>/<cadena>/<foto>.jpg`, políticas de Storage por función, foto reducida en el teléfono con `expo-image-manipulator`.
- C-52 dejó la regla de menores en `otorgar_consentimiento` (fecha de nacimiento y autorización del tutor) y `revocar_tutor`, que retira los consentimientos que dependen de ella. El texto que acepta el tutor (`TEXTO_AUTORIZACION_TUTOR`, v1) habla de comidas, calorías, peso y fotos de platos, **no** de fotos del cuerpo.
- C-25 dejó `exportar-mis-datos` y `borrar-mi-cuenta`, que recorren los buckets de la persona.
- PA-03 (resuelta 2026-12-01): el entrenador no ve medidas ni fotos. RN-CO-04: el enlace y el PDF nunca las incluyen. RN-PR-06: las fotos de progreso no se comparten con nadie salvo exportación propia.
- Governance **ALTO**: nada de código hasta que el usuario apruebe las decisiones y los mockups.

## Goals / Non-Goals

**Goals:** registrar medidas fijas y zonas personalizadas (perímetros y pliegues) con gráfico; fotos privadas por fecha con pose y comparación; todo solo del titular, con consentimiento propio; exportable y borrable.

**Non-Goals:** acceso del profesional (C-33); medidas en el enlace o el PDF; uso del peso cargado para recalcular metas nutricionales; cálculo de % de grasa a partir de pliegues (fórmulas de Jackson-Pollock, etc.); uso sin conexión; panel web.

## Decisions

D1, D2, D4, D5, D6 y D8 salen de las respuestas del usuario del 2026-12-15 (consentimiento propio, tarjeta en Progreso, solo con conexión, 3 fotos con pose y comparación, medidas de la KB más zonas personalizadas). **D3 aprobada por el usuario el 2026-12-15** (como recomendada: medidas con regla de nutrición, fotos solo para mayores de 18). D7, D9 y D10 las derivé yo; se aprueban junto con los mockups.

- **D1 Consentimiento propio `medidas_corporales`** (valor nuevo de `tipo_consentimiento`), uno solo para medidas y fotos. Se pide la primera vez que el socio abre «Cuerpo» y se puede retirar en Perfil → Privacidad. Retirarlo corta el acceso en la consulta siguiente sin borrar nada, igual que `registro_nutricional`.
  - Texto (provisorio): «Guardar tus medidas corporales y fotos de progreso. Las ves solo vos: ni tu entrenador ni el gimnasio. Podés compartir las medidas con un profesional de la salud si lo invitás; las fotos, nunca.»
- **D2 Modelo de datos** (migración `20270112120000_medidas_fotos_progreso.sql`):
  - `medida_corporal`: `id`, `usuario_id`, `gimnasio_id`, `fecha` (date), `peso_kg` numeric(5,2), `grasa_pct` numeric(4,1), `cintura_cm`, `cadera_cm`, `brazo_cm`, `pierna_cm` numeric(4,1), `nota` (hasta 280), `creada_en`, `actualizada_en`. Única `(usuario_id, gimnasio_id, fecha)`: una medición por día; cargar otra vez el mismo día la edita.
  - `zona_medida`: zonas personalizadas del socio en la cadena. `id`, `usuario_id`, `gimnasio_id`, `nombre` (1–40), `tipo` (`perimetro` → cm | `pliegue` → mm), `orden`, `archivada_en`. Nombre único sin acentos ni mayúsculas por persona y cadena, distinto de las medidas fijas. Hasta 30 activas.
  - `valor_zona_medida`: `medida_id` (→ `medida_corporal`, cascade), `zona_id` (→ `zona_medida`), `valor` numeric(4,1). PK `(medida_id, zona_id)`.
  - Rangos (validados en la base y en Zod): peso 20–400 kg, grasa 2–75 %, perímetros 10–300 cm, pliegues 1–80 mm. Fecha no futura (zona horaria del socio) ni anterior a 2000-01-01. Una medición necesita al menos un valor.
  - Se guarda en kg, cm y mm; el peso se muestra en kg o lb según la preferencia (regla dura 7, conversión de `packages/shared`).
  - Una zona con valores no se borra: se **archiva** (deja de aparecer en la carga, sus valores y su gráfico siguen). Sin valores, se borra.
  - Escritura por RPC `guardar_medida(p_gimnasio, p_fecha, p_valores jsonb)` (fijas + zonas en una transacción) y `borrar_medida(id)`; lectura directa con RLS. Zonas: `crear_zona_medida`, `renombrar_zona_medida`, `archivar_zona_medida`.
- **D3 Menores — aprobada (2026-12-15).** Decisión: **medidas** con la misma regla que nutrición (fecha de nacimiento cargada y, si es menor, autorización del tutor vigente); **fotos de progreso bloqueadas para menores de 18**, aun con autorización. Fotos del cuerpo de menores guardadas en un servidor son un riesgo que no compensa, y el texto que firmó el tutor (v1) no las menciona.
  - Para medidas, el texto del tutor pasa a v2 y suma «sus medidas corporales». Las autorizaciones v1 siguen valiendo para nutrición; para medidas alcanza la v1 porque ya dice «peso», y los perímetros son del mismo tipo de dato. *(Alternativa: exigir autorización v2 para medidas.)*
  - `otorgar_consentimiento` aplica a `medidas_corporales` la regla de `registro_nutricional`; `revocar_tutor` lo retira también. Las fotos se cortan en la base: la RPC de alta y la política de subida exigen mayoría de edad.
  - Alternativas: (a) fotos con autorización del tutor, como medidas; (b) medidas y fotos bloqueadas para menores.
- **D4 Solo con conexión.** Medidas y fotos se leen y escriben contra el servidor con TanStack Query; sin red, la pantalla muestra el aviso «Necesitás conexión» y no deja cargar. No pasan por SQLite ni por el outbox: son pocas escrituras, no hay un momento crítico sin señal como la sesión en vivo, y se evita sincronizar fotos.
- **D5 Fotos de progreso.**
  - `foto_progreso`: `id`, `usuario_id`, `gimnasio_id`, `fecha`, `pose` (`frente | perfil | espalda`, opcional), `storage_path`, `creada_en`. Hasta 3 por persona, cadena y fecha; una sola por pose y fecha.
  - Bucket privado `fotos-progreso`, JPEG de hasta 2 MB, ruta `<persona>/<cadena>/<id>.jpg`. La app reduce la foto (lado mayor 1600 px, calidad de C-29) y la vuelve a codificar, lo que le quita los metadatos EXIF (ubicación incluida).
  - Alta en dos pasos, como `fotos-comida`: RPC `registrar_foto_progreso` crea la fila y devuelve la ruta; la app sube el archivo; la política de subida exige que la fila exista y sea de quien sube. Si la subida falla, la app borra la fila; `limpiar-media-huerfana` borra a las 24 h las filas sin archivo y los archivos sin fila.
  - Se ven con URL firmada de 10 minutos (KB §08). Nadie más: ni staff, ni superadmin, ni profesional (C-33 tampoco las va a ver, RN-PR-06).
- **D6 Comparar.** El socio elige dos fechas con fotos; se ven lado a lado con la misma pose (si las dos tienen esa pose), con la fecha y, si hay medición ese día, el peso. Sin pose en común, se ven las primeras de cada fecha.
- **D7 Gráfico.** Selector de medida (peso por defecto, después las que tienen al menos un valor: fijas y zonas, archivadas incluidas) y período (3 meses, 6 meses, 1 año, todo). Un punto por medición, línea entre puntos y la variación entre el primero y el último del período. Reusa los componentes de gráfico de C-18. Debajo, el historial de mediciones, de la más reciente a la más vieja; al tocar una se edita.
- **D8 Dónde vive.** Tarjeta «Cuerpo» en Progreso (último peso con fecha y variación contra la medición anterior, o «Cargá tu primera medición») → pantalla «Cuerpo» con dos segmentos, **Medidas** y **Fotos**. «Nueva medición» es una hoja con fecha, las medidas fijas, las zonas del socio y «Agregar zona» (nombre, tipo). Al agregar, se sugieren zonas comunes como atajo: pliegues tricipital, bicipital, subescapular, suprailíaco, abdominal, muslo y pantorrilla; perímetros pecho, cuello, antebrazo y pantorrilla. Son solo sugerencias de texto; el socio puede escribir cualquier nombre.
- **D9 Exportación y borrado.** La exportación agrega `medidas` (mediciones con zonas por nombre y unidad), `zonas_medida` y `fotos_progreso` (fecha, pose y enlace firmado de 10 minutos, como las otras fotos). El borrado elimina filas y archivos del bucket en la misma operación que el resto.
- **D10 Textos legales.** Política de privacidad `2026-12-provisorio-6` (se vuelve a aceptar): qué son las medidas y fotos de progreso, que las ve solo el socio, que el gimnasio y el entrenador no las ven y que nunca entran en el enlace ni en el PDF. Texto del consentimiento `medidas_corporales` v1 y, según D3, texto del tutor v2.

### Errores con código (traducidos en la app)

`SIN_CONSENTIMIENTO`, `FALTA_FECHA_NACIMIENTO`, `REQUIERE_AUTORIZACION_TUTOR`, `FOTOS_SOLO_MAYORES` (según D3), `MEDIDA_VACIA`, `VALOR_FUERA_DE_RANGO`, `FECHA_INVALIDA`, `ZONA_DUPLICADA`, `DEMASIADAS_ZONAS`, `DEMASIADAS_FOTOS_FECHA`, `POSE_REPETIDA`, `CADENA_SUSPENDIDA`, `SIN_CONEXION`.

## Risks / Trade-offs

- [Fotos del cuerpo: el dato más sensible de la app] → bucket privado, URL firmada corta, sin EXIF, sin acceso de staff ni superadmin, test pgTAP de Storage; D3 deja afuera a menores.
- [Zonas con nombres libres (typos, duplicados «Abdomen» / «abdomen»)] → unicidad normalizada y sugerencias al agregar; renombrar no pierde valores.
- [Sin conexión no se puede cargar] → aviso claro; decisión del usuario (D4).
- [Almacenamiento: 3 fotos por día sin tope total] → fotos de ~300 KB; si crece, se agrega un tope por persona más adelante.
- [Cambia la política de privacidad otra vez] → todos vuelven a aceptar; mismo criterio que C-31 y C-32.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-15)
- Mockups: `openspec/changes/c-34-medidas-corporales-fotos-progreso/mockups/`
- Approval: approved (2026-12-15, by user)
- Preview: rendered (2026-12-15, mockups/previews/)
- Visual verify: manual (2026-12-15): el servidor de desarrollo web se quedó sin memoria al renderizar, así que no se capturó contra los mockups; la revisó el usuario en el teléfono (2026-12-15) y dijo que funciona todo correcto

## Desvíos respecto del diseño aprobado (apply, 2026-12-15)

- Las fotos llevan `confirmada_en`: registrar → subir → `confirmar_foto_progreso`. La limpieza diaria borra las que quedaron sin confirmar a las 24 horas (en lugar de buscar archivos huérfanos).
- Las URLs firmadas de la exportación y de la galería viven 10 minutos (como las fotos de comida), no 15.
- La fecha de una medición admite hasta `greatest(dia_cadena, current_date)`; el código de cadena suspendida es `CADENA_SUSPENDIDA`.
- RPC extra: `restaurar_zona_medida`, `cambiar_foto_progreso`, `confirmar_foto_progreso`, `borrar_foto_progreso`, `fotos_progreso_huerfanas`.
- La fecha de una medición se tipea como AAAA-MM-DD (sin selector de fecha nativo todavía).
- Los textos legales (D10) no prometen compartir las medidas con un profesional: esa función no existe (C-33 las deja afuera, RN-PR-06), así que el texto dice que ni medidas ni fotos entran en enlaces ni informes. Si más adelante se agrega, se cambia el texto y la versión.
