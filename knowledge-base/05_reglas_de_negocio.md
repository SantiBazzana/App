# Reglas de Negocio

Cada regla tiene un código `RN-{DOMINIO}-{NN}` para trazabilidad.

## Dominio: Tenancy (RN-TE)
- **RN-TE-01**: Los datos de un gimnasio nunca se mezclan ni son visibles desde otro. Toda tabla con datos del gimnasio lleva `gimnasio_id` y política RLS basada en `membresia`.
- **RN-TE-02**: Los datos personales del socio (nutrición, medidas, fotos, ejercicios y rutinas personales) pertenecen al usuario, no al gimnasio. Si el socio se da de baja del gimnasio, sus datos personales se conservan.
- **RN-TE-03**: Cada gimnasio personaliza logo, colores y nombre de la app. Los colores de acento de la app cambian según el gimnasio activo.
- **RN-TE-04**: Un gimnasio `suspendido` deja a sus socios en modo solo lectura; ningún dato se borra (supuesto SU-05).
- **RN-TE-05**: "Gimnasio" es la **cadena** (el cliente). Una cadena tiene una o más **sedes**. La membresía del socio es con la cadena y le permite entrenar en cualquiera de sus sedes (DD-10).
- **RN-TE-06**: Una persona tiene un solo login y puede tener membresías en varias cadenas. La app muestra una **cadena activa** por vez (marca, rutinas, desafíos, entrenadores) y permite cambiar de cadena. Lo de una cadena nunca se ve desde otra; los datos personales acompañan a la persona (DD-11).
- **RN-TE-07**: Roles (DD-12):
  - Jefe de Administradores: uno o más por cadena; crea sedes, da de alta y de baja a los admins de sede y gestiona la marca.
  - Administrador de sede: uno o más por sede; da de alta y de baja a los entrenadores de su sede.
  - Entrenador: trabaja en una o más sedes.
- **RN-TE-08**: Sedes habituales del socio: las elige él o se suman automáticamente al registrar un entrenamiento o escanear una máquina en una sede (si la cadena tiene el módulo de QR, RN-EJ-09), o al entrar por el control de acceso de la sede (integración futura, PA-19). Se guarda el origen de cada una (`elegida`, `entrenamiento`, `maquina`, `control_acceso`). Escanear una máquina suma su sede solo a los socios; al staff no le cambia sus sedes de trabajo (C-38). El entrenador ve a los socios de sus sedes que dieron `compartir_entrenador`.
- **RN-TE-09**: De los sistemas de control de acceso de las cadenas (por ejemplo, reconocimiento facial) solo se reciben eventos de ingreso: quién, qué sede y a qué hora. **Nunca se reciben ni guardan datos biométricos.** Vincular los ingresos con la app requiere el consentimiento del socio.
- **RN-TE-10** (C-54): Cadena cliente que termina su contrato. La superadministradora la da de **baja** (solo lectura, aviso push a los socios, reactivable) y recién a los **30 días** puede **borrarla definitivamente** escribiendo su identificador. El borrado no se deshace: elimina todo lo de la cadena y de sus personas en ella, sus archivos y las cuentas sin otra cadena. El gimnasio se lleva solo sus datos (sedes, personal y socios con nombre, email, sedes y alta, catálogo propio, máquinas, rutinas, desafíos y métricas agregadas); nunca entrenamientos, comidas, medidas, fotos ni consentimientos.

## Dominio: Autenticación (RN-AU)
- **RN-AU-01**: Login con email y contraseña, Google o Apple. En iOS, si se ofrece Google, también Apple.
- **RN-AU-02**: El alta al gimnasio es por invitación: código, enlace o QR. Sin invitación válida no hay membresía.
- **RN-AU-03**: Una invitación tiene vencimiento y cantidad de usos; al canjearla se crea la membresía con el rol de la invitación. La cantidad de usos puede ser ilimitada solo en el código de mostrador temporal (C-07): lo abre el Jefe o un admin de sede, vale para una sede, se anula al cerrarlo y vence a los 15 minutos sin renovarse. El canje vive en una RPC transaccional con límite de 10 intentos fallidos cada 15 minutos por usuario; un código de otro gimnasio se informa como inexistente.
- **RN-AU-05**: Pueden invitar el Jefe de Administradores (cualquier sede de su cadena) y el administrador de sede (solo sus sedes). Los entrenadores no invitan. PA-20 y PA-14 resueltas el 2026-11-30.
- **RN-AU-06**: **Alta masiva de socios** (decisión del usuario, 2026-11-30, opción "un código por persona"):
  - se sube un listado de socios activos (nombre, email, sede) y se crea **una invitación de un solo uso por persona, atada a su email**;
  - cada socio recibe un mail con la marca de la cadena;
  - si se registra con ese email, entra directo sin escribir el código;
  - una invitación atada a un email solo puede canjearla una cuenta con ese email verificado, así que reenviarla no sirve;
  - el panel muestra quién ya se sumó y quién no, y permite reenviar.
- **RN-AU-07**: Para socios nuevos del día a día se usa el **código de mostrador** (RN-AU-03): lo abre en el momento la persona de turno (Jefe o admin de esa sede), desde la app o desde el panel, y vence a los 15 minutos. **No hay un QR fijo por sede**: un cartel impreso con un código de usos ilimitados lo podría usar cualquiera (decisión del usuario, 2026-12-01, confirmada el 2026-12-09).
- **RN-AU-08**: El listado de socios que entrega una cadena es dato personal de la cadena; la plataforma lo procesa solo para invitarlos, según los términos con cada cadena (Ley 25.326).
- **RN-AU-04**: Si la fecha de nacimiento indica menos de 18 años, hace falta la autorización de madre, padre o tutor antes de habilitar el registro nutricional (ver PA-09). Desde C-52: el tutor la da por email (sin ser socio ni crear cuenta, enlace de un solo uso de 72 horas, hasta 3 envíos por día) o firmando en la recepción (código de 30 minutos que valida el Jefe o un admin de una sede del socio); la puede revocar el tutor desde su mail o el gimnasio a pedido suyo, sin borrar lo registrado. La fecha de nacimiento es obligatoria para activar el registro y queda fija una vez cargada.

## Dominio: Ejercicios (RN-EJ)
- **RN-EJ-01**: La biblioteca global trae al menos 300 ejercicios: todos los grupos musculares, todos los tipos de equipamiento y cardio.
- **RN-EJ-02**: Equipamiento permitido: Ninguno (peso corporal), Banda de resistencia, Banda de suspensión, Barra, Disco, Mancuerna, Máquina, Máquina Smith, Polea o cable, Pesa rusa, Cardio, Otro. Músculos permitidos: Abdominales, Abductores, Aductores, Antebrazos, Bíceps, Cardio, Cuádriceps, Cuello, Dorsales, Espalda superior, Espalda baja, Gemelos, Glúteos, Hombros, Isquiotibiales, Pecho, Trapecios, Tríceps, Cuerpo completo.
- **RN-EJ-03**: El tipo de ejercicio define las columnas de la serie:

| Tipo | Campos |
|---|---|
| peso_reps | kg + reps |
| reps_peso_corporal | reps |
| peso_corporal_lastre | reps + kg extra |
| peso_corporal_asistido | reps + kg de asistencia (se resta) |
| duracion | tiempo |
| duracion_peso | kg + tiempo |
| distancia_duracion | km + tiempo |
| peso_distancia | kg + metros |

- **RN-EJ-04**: Para crear un ejercicio personalizado son obligatorios: nombre, equipamiento, músculo primario y tipo. Foto/video y músculos secundarios son opcionales.
- **RN-EJ-05**: Los ejercicios personalizados son privados del socio. Los del gimnasio los crea el admin y los ven todos los socios de ese gimnasio.
- **RN-EJ-06**: Un ejercicio se puede duplicar; la copia es personal y editable y conserva la referencia `duplicado_de`.
- **RN-EJ-07**: Las imágenes y animaciones deben ser propias o con licencia; nunca tomadas de otras apps.
- **RN-EJ-08**: Al escanear el QR de una máquina se muestran los ejercicios asociados a esa máquina y el último registro del socio en cada uno.
- **RN-EJ-09**: El inventario de máquinas con QR es un **módulo opcional por cadena**, desactivado por defecto (`gimnasio.modulo_qr_maquinas`). Se activa solo si el cliente lo quiere (decisión del usuario, 2026-11-30). Con el módulo apagado, el panel no muestra el inventario ni los QR, la app no ofrece escanear y las sedes habituales se suman igual por las otras vías (RN-TE-08).

## Dominio: Rutinas (RN-RU)
- **RN-RU-01**: Una rutina tiene nombre, ejercicios en orden y, por ejercicio: series objetivo, peso y reps objetivo, descanso y notas.
- **RN-RU-02**: Dos o más ejercicios con el mismo `grupo_superserie` forman una superserie o circuito.
- **RN-RU-03**: Una rutina asignada por un entrenador aparece en "Mis rutinas" con la etiqueta del entrenador. El socio puede usarla y copiarla, pero no editar el original.
- **RN-RU-04**: Las plantillas de "Explorar" se copian al usarlas; editar la copia no cambia la plantilla.

## Dominio: Entrenamiento en vivo (RN-EN)
- **RN-EN-01**: La sesión se guarda localmente en cada cambio y se sincroniza cuando hay conexión. Nunca se pierde una serie (idempotencia por UUID del cliente).
- **RN-EN-02**: La columna "Anterior" muestra lo hecho en la misma posición de serie del mismo ejercicio en la última sesión que lo incluyó (ejemplo: "55 kg x 10").
- **RN-EN-03**: Los campos de kg y reps vienen precargados con la sesión anterior; si no hay sesión anterior, con el objetivo de la rutina.
- **RN-EN-04**: Al marcar una serie como hecha arranca el temporizador de descanso del ejercicio **solo si ese ejercicio tiene un descanso definido** (no hay descanso por defecto); en una superserie arranca con el último ejercicio del grupo. El socio también puede empezar un descanso a mano, eligiendo el tiempo. Al terminar suena y vibra, aunque la app esté en segundo plano (notificación local). Ajustado el 2026-12-04 en C-16 (DD-14).
- **RN-EN-05**: Tipos de serie: calentamiento, normal, al fallo y drop set. Las series de calentamiento no cuentan para récords ni para volumen (supuesto SU-06).
- **RN-EN-06**: RPE (1–10) y RIR son opcionales y excluyentes por serie (supuesto SU-07).
- **RN-EN-07**: Volumen = Σ (kg efectivos × reps) de las series completadas que no son de calentamiento. Kg efectivos:
  - con carga: los kilos cargados;
  - solo peso corporal: el peso corporal registrado;
  - con lastre: peso + lastre;
  - asistido: peso − asistencia, con mínimo 0.
  Sin peso corporal registrado, esas series no suman volumen y se informa cuántas se excluyeron. Los ejercicios de duración o distancia no suman volumen. PA-11 resuelta el 2026-11-30; implementado en `@app/shared` (C-03).
- **RN-EN-08**: "Descartar entreno" pide confirmación y borra la sesión local sin sincronizarla.
- **RN-EN-09**: Los pesos se guardan siempre en kg; las libras son solo de visualización (1 lb = 0,45359237 kg).
- **RN-EN-10**: Por defecto el entrenamiento no es visible para el entrenador; el socio lo elige al terminar, y solo aplica si dio el consentimiento `compartir_entrenador`.
- **RN-EN-11**: Solo puede haber una sesión en vivo activa por socio y por dispositivo.

## Dominio: Progreso (RN-PR)
- **RN-PR-01**: 1RM estimado con Epley: `peso efectivo × (1 + reps / 30)`, a un decimal; con 1 repetición el 1RM es el peso. No se calcula para series de más de 12 reps (supuesto SU-08) ni de calentamiento.
- **RN-PR-02**: Un récord personal se registra cuando una serie supera el mejor valor histórico de su tipo de récord; se guarda con fecha.
- **RN-PR-03**: La racha cuenta semanas consecutivas (lunes a domingo, hora local) con al menos un entrenamiento.
- **RN-PR-04**: La distribución por grupo muscular cuenta las series completadas: 1 por músculo primario y 0,5 por cada secundario (supuesto SU-09).
- **RN-PR-05**: El historial se exporta en CSV con una fila por serie.
- **RN-PR-06**: Las fotos de progreso son privadas: no las ven el entrenador, el gimnasio ni los enlaces compartidos. Solo las ve un profesional invitado (C-33) si el socio las incluyó en su acceso, con `medidas_corporales` vigente, y nunca las de un menor. También se exportan por el propio socio.

## Dominio: Nutrición (RN-NU)
- **RN-NU-01**: Meta calórica con Mifflin-St Jeor: hombre `10·kg + 6,25·cm − 5·edad + 5`; mujer `… − 161`; sexo "otro" o "prefiero no decirlo" `… − 78`, promedio de ambas (PA-08, resuelta el 2026-11-30). Se multiplica por el factor de actividad (1,2 / 1,375 / 1,55 / 1,725 / 1,9) y se redondea a kcal enteras. Bajar grasa: −20 %; ganar músculo: +10 % (SU-10, valores por defecto configurables).
- **RN-NU-02**: Reparto inicial de macros: proteínas 1,8 g/kg (2,0 g/kg si baja grasa), grasas 25 % de las kcal y carbohidratos el resto, nunca negativos (SU-11, valores por defecto configurables). Los parámetros viven en `packages/shared/src/nutricion/parametros.ts`.
- **RN-NU-03**: El socio o su profesional (con permiso) pueden editar las metas a mano. Se permiten metas distintas para días de entrenamiento y de descanso; un día cuenta como "de entrenamiento" si tiene al menos un entrenamiento registrado.
- **RN-NU-04**: Momentos de comida por defecto: Desayuno, Almuerzo, Merienda, Cena y Colaciones; se pueden editar.
- **RN-NU-05**: Tres formas de carga: foto con IA, búsqueda manual y carga rápida de calorías sin detalle.
- **RN-NU-06**: Los valores nutricionales del ítem se congelan al guardarlo (snapshot).
- **RN-NU-07**: Se puede copiar una comida o un día entero a otra fecha.
- **RN-NU-08**: Un menor de 18 años no puede elegir el objetivo "bajar grasa" (déficit calórico). Solo un profesional de la salud (nutricionista o médico) con acceso otorgado por el socio puede habilitarlo; la autorización del tutor (RN-AU-04) habilita el uso del módulo de nutrición, pero no el déficit. Decidido por el usuario el 2026-11-30.

## Dominio: Alimentos (RN-AL)
- **RN-AL-01**: Valores por 100 g + porciones caseras (unidad, rodaja, cucharada, taza, plato, presa).
- **RN-AL-02**: Todo alimento guarda su fuente (ARGENFOODS, USDA, Open Food Facts, usuario). Lo que viene de Open Food Facts (licencia ODbL) se atribuye en pantalla con enlace a la fuente y se avisa que no está verificado (C-45).
- **RN-AL-03**: Alimento personalizado: obligatorios nombre, porción de referencia, kcal, proteínas, carbohidratos y grasas; opcionales marca, fibra, azúcares y sodio.
- **RN-AL-04**: Si `|kcal − (P·4 + C·4 + G·9)| / (P·4 + C·4 + G·9) > 15 %`, se muestra una advertencia (no bloquea).
- **RN-AL-05**: Una receta suma ingredientes y se divide por la cantidad de porciones.

## Dominio: IA de fotos (RN-IA)
- **RN-IA-01**: Hace falta el consentimiento `fotos_ia` antes del primer análisis.
- **RN-IA-02**: La imagen se comprime antes de enviarse (lado mayor ≤ 1024 px, JPEG calidad ~0,7) (supuesto SU-12).
- **RN-IA-03**: El modelo devuelve JSON con: alimento, gramos estimados, kcal, proteínas, carbohidratos, grasas y confianza. La respuesta se valida contra un esquema.
- **RN-IA-04**: Cada alimento detectado se cruza con la base propia; si hay coincidencia, se usan los valores de la base y no los del modelo.
- **RN-IA-05**: La confirmación es obligatoria: el resultado es una lista editable y nada se guarda sin que el socio confirme.
- **RN-IA-06**: Siempre se pregunta por lo que no se ve: aceite, manteca, salsas, aderezos y azúcar en bebidas.
- **RN-IA-07**: La pantalla de resultado muestra un aviso corto de que es una estimación.
- **RN-IA-08**: Cada socio puede pedir hasta 3 análisis por día en cada cadena que tenga la IA encendida (`gimnasio.ia_habilitada`); el tope es fijo y común (`ANALISIS_IA_POR_SOCIO_DIA`, C-44). El día es el de la zona horaria de la cadena. Un análisis que termina en error no cuenta y los reintentos no consumen. Al superarlo se ofrece la carga manual.
- **RN-IA-09**: Si la API falla, el análisis queda en cola de reintentos con backoff (máximo 3 intentos) y se avisa al socio.

## Dominio: Consentimientos y compartir (RN-CO)
- **RN-CO-01**: Consentimientos explícitos y separados: registro nutricional, fotos con IA, medidas corporales y fotos de progreso (C-34; un menor necesita la autorización del tutor para las medidas y no puede subir fotos de progreso), compartir con el entrenador y compartir con profesionales externos.
- **RN-CO-02**: Cada consentimiento se puede retirar en cualquier momento; queda registro de versión de texto, fecha, IP y dispositivo.
- **RN-CO-03**: Al retirar un consentimiento, el acceso correspondiente se corta de inmediato (RLS consulta consentimientos vigentes).
- **RN-CO-04**: Los enlaces de solo lectura vencen a los 7, 15 o 30 días y se pueden revocar. Se guarda solo el hash del token. El enlace se muestra una sola vez; máximo 5 vigentes por persona y cadena; un menor de 18 necesita la autorización de su tutor, y sin fecha de nacimiento no se crean. Nunca incluyen fotos de progreso, medidas ni notas. Con la cadena suspendida no se crean nuevos (C-31).
- **RN-CO-05**: El informe PDF incluye, para un rango de fechas: fotos de platos, detalle de comidas, totales diarios, promedios semanales, peso corporal y resumen de entrenamientos.
- **RN-CO-06**: Un profesional invitado solo accede a lo que el socio compartió y por el tiempo indicado. Puede incluir medidas corporales y fotos de progreso (salvo las de un menor), que el entrenador no ve (PA-03, 2026-12-01; C-33 2026-12-15): con "compartir con el entrenador" solo se comparten los entrenamientos.
- **RN-CO-07**: Cada consentimiento vale solo en el gimnasio donde se otorgó (DD-13; decisión del usuario 2026-12-01, C-06). Términos y privacidad se aceptan por gimnasio y se vuelven a pedir cuando cambia su versión; no se retiran desde la app (dejar de aceptarlos es dejar el gimnasio, C-25).
- **RN-CO-08** (C-55): Cada socio elige como máximo un nutricionista de la cadena, entre los que atienden en sus sedes, con el consentimiento propio `compartir_nutricionista` (además de `registro_nutricional`; un menor necesita a su tutor). El acceso se verifica en cada pedido y se corta al retirar el consentimiento, cambiar de nutricionista, perder la sede en común o el rol. Si deja de compartir, conserva la dieta marcada «sin seguimiento» hasta que la quite. Comidas, agua y metas van siempre; fotos de platos, peso, medidas y fotos de progreso se activan una por una y empiezan apagadas (medidas y fotos de progreso piden `medidas_corporales`; un menor no comparte fotos de progreso). El nutricionista vinculado puede habilitar «bajar grasa» a un menor con una declaración que queda con fecha y autor; se pierde al terminar el vínculo o la autorización del tutor (C-55b).

## Dominio: Panel del gimnasio (RN-GI)
- **RN-GI-01**: Socio en riesgo de abandono: membresía de socio activa y N días o más (default 10, configurable por el Jefe entre 5 y 60) desde su último entrenamiento que cuenta o, si es posterior, desde su alta. Cuenta un entrenamiento terminado, no borrado y con al menos una serie que no sea de calentamiento. Las fechas son las de la zona de la cadena (C-42).
- **RN-GI-02**: Métricas: socios activos por semana (lunes a domingo), entrenamientos totales, horarios pico (franjas de 2 horas, promedio de las semanas completas, hasta 12) y retención a 30, 60 y 90 días (sigue de alta en el día N y entrenó en los 14 días anteriores). Por sede se cuentan los socios según sus sedes habituales. Con menos de 5 socios no se muestran métricas, y un grupo de retención de menos de 5 no informa cuántos quedaron (C-42).
- **RN-GI-03**: Desafíos mensuales con ranking opcional; en el ranking aparece solo el alias que el socio elija. Desde C-41: duran de 7 a 31 días; cuentan días entrenados, kilos en un ejercicio (sin calentamiento) o semanas seguidas; participar es voluntario y lo ya entrenado dentro de las fechas suma; el resultado queda fijo 3 días después del último; una vez empezado o con participantes solo cambian título y descripción; el admin puede ocultar un alias y no ve nunca quién está detrás.
- **RN-GI-04**: El administrador nunca ve datos de alimentación de los socios, ni siquiera agregados por socio. Solo ve métricas agregadas de uso de la app.
- **RN-GI-05**: Las notificaciones push segmentadas respetan las preferencias de notificación del socio.

## Dominio: Motivación (RN-MO)
- **RN-MO-01**: Logros por hitos: primer entrenamiento; 10, 50, 100 y 250 entrenamientos; récord nuevo (superar una marca propia, no la primera vez); 4, 12 y 26 semanas seguidas; desafío cumplido. Los otorga el servidor al sincronizar, por persona y cadena; no se pierden y solo los ve su dueño (C-41).
- **RN-MO-02**: El resumen semanal automático (lunes) incluye entrenamientos, volumen y promedio de calorías y proteínas contra la meta.
- **RN-MO-03**: Las funciones sociales son opcionales, solo dentro del mismo gimnasio y privadas por defecto. Se activan con el consentimiento `perfil_social` y un alias; se comparte una publicación por vez, solo logros o el resumen de un entrenamiento, visible para quienes siguen. Bloquear corta en las dos direcciones sin avisar. Retirar el consentimiento (o que el tutor revoque la autorización) borra todo lo social (C-46).

## Dominio: Privacidad (RN-PV)
- **RN-PV-01**: Los datos de salud y alimentación son datos sensibles (Ley 25.326).
- **RN-PV-02**: Cifrado en tránsito (HTTPS) y en reposo para fotos y datos de salud.
- **RN-PV-03**: Las fotos están en buckets privados y se sirven solo con URLs firmadas de vida corta.
- **RN-PV-04**: El socio puede exportar todos sus datos y borrar su cuenta desde la app.
- **RN-PV-05**: Los permisos se controlan en el backend (RLS y Edge Functions), no solo en la interfaz.
- **RN-PV-06**: Hay un aviso visible de que la app no reemplaza la consulta con un profesional de la salud. Se muestra en "Antes de empezar", en el paso 1 de los objetivos de Nutrición y en Perfil → Privacidad (C-26).

## Dominio: Excepciones globales
- **RN-GL-01**: Toda la interfaz está en español rioplatense, con unidades métricas por defecto.
- **RN-GL-02**: Todo es privado por defecto: entrenamientos, fotos y perfil social.
- **RN-GL-03**: Los datos de prueba (seed) son siempre ficticios.
