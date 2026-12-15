# Design

## Context

- C-31 dejó `leer_enlace_compartido`, que arma en la base los datos filtrados por rango y secciones (comidas, agua, metas, días con entreno, fotos, peso, entrenamientos), y `armarInforme` en `packages/shared` (totales del día, meta del día, promedio, mejor serie).
- C-25 dejó el patrón de Edge Function con cliente de servicio, usuario validado contra Auth, archivo en bucket privado con URL firmada y limpieza por pg_cron (`exportar-mis-datos`).
- Las fotos de comida son JPEG (bucket `fotos-comida`, hasta 2 MB, reducidas en la app).
- No hay historial de peso propio hasta C-34: el peso sale de `entrenamiento.peso_corporal_kg`, igual que en el enlace.
- La KB (Flujo 5) y el roadmap dicen «archivo temporal con URL firmada y limpieza programada». D2 propone otra cosa.
- Governance **ALTO**: nada de código hasta que el usuario apruebe D1–D10 y los mockups.

## Goals / Non-Goals

**Goals:** PDF fiel a RN-CO-05, con el mismo alcance y los mismos cortes que el enlace; que el socio lo mande por donde quiera. **Non-Goals:** profesional con cuenta, PDF desde la página del enlace, envío automático por mail, medidas y fotos de progreso.

## Decisions

Todas **aprobadas por el usuario el 2026-12-15**.

- **D1 Se genera en el servidor, en la Edge Function `generar-informe` con `pdf-lib`.** Mismo resultado en iPhone, Android y web; los datos los arma la base con las mismas reglas que el enlace; se prueba con Vitest. `pdf-lib` corre en Deno sin binarios nativos e incrusta JPEG sin recodificar.
  - Alternativa A: en el teléfono con `expo-print` (HTML → PDF). Los datos no pasan por otro servidor, pero cada sistema dibuja distinto, depende de la WebView y no se puede probar en CI.
  - Alternativa B: route handler de Next con `@react-pdf/renderer`. Pone datos de salud y la service role en el panel, que hoy no los toca salvo la página del enlace.
- **D2 El PDF vuelve directo en la respuesta, sin archivo en el servidor.** La app lo escribe en su caché, abre la hoja de compartir y lo borra al cerrarla. No queda copia en Storage, no hace falta bucket ni limpieza, y el socio comparte el archivo, no una URL que vence a los minutos (con URL, el profesional que abre el WhatsApp una hora después encuentra un enlace muerto).
  - Alternativa: lo que dice la KB, bucket privado `informes`, URL firmada de 10 minutos y limpieza cada hora. Queda una copia de datos de salud hasta la limpieza y el socio igual tiene que descargarlo para compartirlo.
  - Si se aprueba, se actualiza el Flujo 5 de la KB y el scope de C-32 en `CHANGES.md`.
- **D3 Mismas condiciones que crear un enlace, salvo la cadena suspendida.** Exige membresía activa, `compartir_profesional` vigente, fecha de nacimiento cargada y, si es menor, autorización del tutor vigente (RN-CO-04, D6 de C-31). Sin `registro_nutricional` vigente el PDF sale sin comidas, agua ni fotos, con un aviso en la portada. Con la cadena **suspendida sí se puede generar**: es lectura de los propios datos, como la exportación (SU-05); el enlace no se puede crear porque deja un acceso vivo.
- **D4 Rango de hasta 92 días** (no 366 como el enlace) y **hasta 60 fotos**, las más recientes, una por comida; si hay más, la portada lo dice. Un PDF de un año con fotos pesaría decenas de MB y no lo manda WhatsApp (límite práctico ~100 MB, y en datos móviles es mucho). Con 60 fotos de ~250 KB el archivo queda cerca de 15 MB.
  - Ajuste de la implementación (2026-12-15): además hay un tope de **20 MB de fotos**. La prueba de carga mostró que la Edge Function corta por CPU con 60 fotos de 1 MB o más; con 300 KB (lo que sube la app) entran las 60.
- **D5 Tope de 5 informes por hora** por persona y cadena, contados en una tabla privada `privado.pedido_informe` (usuario, cadena, fecha) que se purga al día. Protege la función (cada informe lee fotos) sin molestar a quien corrige y vuelve a generar. Alternativa: uno cada 5 minutos como la exportación; frena a quien prueba otro rango enseguida.
- **D6 La base arma los datos con una sola función compartida con el enlace.** El cuerpo de `leer_enlace_compartido` que arma comidas, agua, metas, fotos, peso y entrenamientos pasa a `privado.datos_compartidos(usuario, cadena, desde, hasta, secciones)`; el enlace y la RPC nueva `public.datos_informe` (solo `service_role`) la llaman. Así el PDF y el enlace no pueden divergir en qué muestran. Los tests pgTAP de C-31 siguen pasando sin cambios.
- **D7 Contenido y orden del PDF** (A4 vertical):
  1. Portada: nombre del socio, cadena, rango, «Generado el …», secciones incluidas, aviso «Contiene datos de salud. Compartilo solo con tu profesional.» y avisos de lo que falta (sin registro nutricional, fotos recortadas).
  2. Resumen: promedios semanales (lunes a domingo) de kcal, proteínas, carbohidratos y grasas sobre los días con registro, con días registrados de la semana; promedio del rango contra la meta.
  3. Peso: tabla fecha/kg y variación entre el primero y el último.
  4. Comidas, un bloque por día: total contra la meta del día (entreno o descanso), agua, comidas con ítems (gramos, kcal, P/C/G) y fotos del día en miniatura.
  5. Entrenamientos: totales del rango (sesiones, tiempo, volumen) y una fila por sesión con ejercicios, series y mejor serie.
  - Pie en cada página: «<Nombre> · <cadena> · <rango> · página n de m».
  - Nunca: email, fecha de nacimiento, notas de comidas, comentarios, fotos de progreso, medidas, datos de otras cadenas (igual que el enlace).
  - Los cálculos (promedios semanales, meta del día, mejor serie, variación de peso) viven en `packages/shared` y se reusan de C-31 (regla dura 6).
- **D8 Aspecto: tema claro de los tokens y el acento de la cadena, sin logo.** Colores de `@app/ui-tokens` (`tokensClaro`) y `gimnasio.color_acento` para títulos y barras, ajustado a contraste AA sobre blanco como hace el panel. Sin logo en esta versión: el logo de la cadena puede ser SVG, que `pdf-lib` no incrusta; el nombre de la cadena va en la portada. Tipografía: Helvetica estándar del PDF (cubre castellano: tildes, ñ, ¿¡); los caracteres que no puede dibujar (emojis en nombres de alimentos propios) se reemplazan por un espacio. Alternativa: incrustar una fuente OFL con fontkit (+~300 KB por archivo y una dependencia más).
- **D9 Nombre del archivo** `informe-<AAAA-MM-DD>-a-<AAAA-MM-DD>.pdf`, sin el nombre del socio (el archivo queda en Descargas o en chats). Metadatos del PDF: título «Informe <rango>», productor `<cadena>`; sin autor.
- **D10 Política de privacidad versión nueva** (`2026-12-provisorio-5`, se vuelve a aceptar): describe el informe PDF, que no se guarda copia en el servidor y que, una vez enviado, el archivo queda en manos de quien lo recibe. Mismo criterio que D9 de C-31.

### Flujo

1. App → `POST generar-informe` con `{ gimnasioId, desde, hasta, secciones }` y la sesión.
2. La función valida el pedido con Zod, el usuario contra Auth y llama `datos_informe` (condiciones de D3, tope de D5, rango de D4); la base devuelve error con código o los datos.
3. La función lee las fotos (sin URL firmada: los bytes van dentro del PDF) con el cliente de servicio desde `fotos-comida` (hasta 60), arma el PDF y responde `application/pdf` con `Cache-Control: no-store`.
4. La app escribe el archivo en la caché, abre la hoja de compartir y lo borra al volver.

Errores con código, traducidos en la app: `SIN_CONSENTIMIENTO`, `REQUIERE_AUTORIZACION_TUTOR`, `FALTA_FECHA_NACIMIENTO`, `RANGO_INVALIDO`, `SECCIONES_INVALIDAS`, `DEMASIADOS_PEDIDOS`, `SIN_DATOS` (el rango no tiene nada de lo elegido: no se genera un PDF vacío), `SIN_CONEXION`, `ERROR_INTERNO`.

## Risks / Trade-offs

- [El PDF se reenvía a terceros y no se puede revocar] → aviso antes de generar y en la portada; a diferencia del enlace, se dice explícitamente que no se puede retirar.
- [Datos de salud en la caché del teléfono] → se borra al volver de la hoja de compartir; si la app se cierra antes, el sistema limpia la caché.
- [Memoria y CPU de la Edge Function con 60 fotos] → JPEG sin recodificar; test de carga con 60 fotos de 2 MB antes de cerrar; si no entra, bajar el tope.
- [Fotos de 2 MB hacen un PDF grande] → tope de D4; las fotos ya vienen reducidas por la app (C-29).
- [Diverge de la KB] → se actualiza Flujo 5 si se aprueba D2.

## Migration Plan

Migración aditiva más el refactor de `leer_enlace_compartido` (mismo resultado, cubierto por pgTAP de C-31). Vuelta atrás: quitar la RPC, la tabla y la función; la pantalla muestra «no disponible».

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-15)
- Mockups: `mockups/`
- Approval: approved (2026-12-15, by user)
- Preview: rendered (2026-12-15, `mockups/previews/`: app a 390 y 1440, PDF a 390 y 1440)
- Visual verify: differences (2026-12-15, web exportada a 390×844 contra la base local, y PDF generado con datos ficticios). Menores: en el PDF las etiquetas de «Incluye» son rectángulos en vez de píldoras y los totales de entrenamiento van sin recuadro. No revisado en el teléfono: la hoja de compartir del sistema (tarea 4.2).
