# Funcionalidades

Organizadas por épica e historia de usuario (US-NNN). Entre corchetes, la fase de entrega.

## Épica 1: Cuenta, gimnasio y onboarding [F1]

### US-001 — Registro e inicio de sesión
**Como** socio **quiero** registrarme con email, Google o Apple **para** usar la app sin crear otra contraseña.
- [ ] Puedo registrarme e iniciar sesión con las tres opciones.
- [ ] Puedo recuperar mi contraseña por email.
- [ ] En iOS aparece "Continuar con Apple".
**Reglas**: RN-AU-01

### US-002 — Unirme a mi gimnasio
**Como** socio **quiero** ingresar un código o escanear un QR **para** quedar asociado a mi gimnasio.
- [ ] Con un código válido quedo con membresía de socio y la app toma la marca del gimnasio.
- [ ] Un código vencido o agotado muestra un error claro.
**Reglas**: RN-AU-02, RN-AU-03, RN-TE-03

### US-003 — Consentimientos y avisos legales
**Como** socio **quiero** aceptar por separado cada uso de mis datos **para** decidir qué comparto.
- [ ] Términos y privacidad, más consentimientos separados (nutrición, fotos IA, entrenador, profesional).
- [ ] Puedo retirarlos desde Perfil > Privacidad.
- [ ] Si soy menor, se pide la autorización del tutor antes de habilitar nutrición.
**Reglas**: RN-CO-01, RN-CO-02, RN-AU-04, RN-PV-06

### US-004 — Preferencias
**Como** socio **quiero** elegir kg o lb, tema oscuro o claro y tamaño de texto **para** usar la app cómodo.
**Reglas**: RN-EN-09, RN-GL-01

## Épica 2: Biblioteca de ejercicios [F1]

### US-010 — Buscar ejercicios
- [ ] Buscador por nombre (sin distinguir acentos), filtros por equipamiento y por músculo, sección "Recientes".
- [ ] El botón de información muestra instrucciones, errores comunes e historial personal del ejercicio.
**Reglas**: RN-EJ-01, RN-EJ-02

### US-011 — Crear ejercicio personalizado
- [ ] Formulario con los obligatorios (nombre, equipamiento, músculo primario, tipo) y opcionales (media, secundarios).
- [ ] Duplicar un ejercicio existente y modificar la copia.
**Reglas**: RN-EJ-03, RN-EJ-04, RN-EJ-05, RN-EJ-06

## Épica 3: Rutinas [F1]

### US-020 — Crear y organizar rutinas
- [ ] Crear una rutina con ejercicios en orden y objetivos (series, peso, reps, descanso, notas).
- [ ] Carpetas, reordenar manteniendo presionado.
- [ ] Agrupar ejercicios en superseries o circuitos.
**Reglas**: RN-RU-01, RN-RU-02

### US-021 — Explorar plantillas
- [ ] Ver plantillas generales, del gimnasio y de entrenadores; copiarlas a "Mis rutinas".
**Reglas**: RN-RU-04

### US-022 — Rutina asignada por el entrenador [F1 lectura / F3 asignación desde el panel]
- [ ] La rutina asignada aparece en "Mis rutinas" con la etiqueta del entrenador.
**Reglas**: RN-RU-03

## Épica 4: Sesión de entrenamiento en vivo [F1]

### US-030 — Entrenar con una rutina o vacío
- [ ] Cronómetro de sesión, botón de descanso y botón "Terminar".
- [ ] Tabla por ejercicio: Serie, Anterior, Kg, Reps, check.
- [ ] Kg y reps precargados con la sesión anterior.
- [ ] Al marcar una serie arranca el descanso, con sonido y vibración.
- [ ] Tipos de serie, RPE/RIR opcional, notas por ejercicio.
- [ ] Agregar serie, agregar, reemplazar o reordenar ejercicios, descartar con confirmación.
- [ ] Las columnas cambian según el tipo de ejercicio.
**Reglas**: RN-EN-02 a RN-EN-08, RN-EJ-03

### US-031 — Entrenar sin señal
- [ ] Con modo avión puedo hacer toda la sesión; al volver la conexión se sincroniza sin duplicar ni perder series.
- [ ] Si se cierra la app a mitad de sesión, al abrirla se retoma donde estaba.
**Reglas**: RN-EN-01, RN-EN-11

### US-032 — Resumen al terminar
- [ ] Duración, volumen, series, récords nuevos y músculos trabajados.
- [ ] Título, foto y visibilidad para el entrenador.
**Reglas**: RN-EN-07, RN-EN-10, RN-PR-02

## Épica 5: Progreso [F1 básico / F2 medidas]

### US-040 — Estadísticas generales [F1]
- [x] Total de entrenamientos, gráfico semanal (Duración / Volumen / Repeticiones) con selector de período.
- [x] Calendario con días entrenados y racha semanal.
**Reglas**: RN-PR-03

### US-041 — Progreso por ejercicio [F1]
- [x] Mejor peso, mejor serie, volumen por sesión, total de reps, 1RM estimado, con gráfico de evolución.
- [x] Récords personales con fecha.
**Reglas**: RN-PR-01, RN-PR-02

### US-042 — Mapa muscular [F1]
- [x] Distribución semanal de series por grupo muscular, sobre un cuerpo coloreado.
**Reglas**: RN-PR-04

### US-043 — Medidas corporales y fotos de progreso [F2]
- [x] Cargar peso, % grasa y perímetros con fecha, más zonas propias (perímetro en cm o pliegue en mm); ver gráfico por medida y período, y el historial (C-34).
- [x] Fotos de progreso privadas, hasta 3 por fecha con pose, solo para mayores de 18; comparar dos fechas lado a lado (C-34).
- Todo es solo con conexión y con el consentimiento `medidas_corporales`.
**Reglas**: RN-PR-06

### US-044 — Exportar historial CSV [F1]
- [x] Desde Perfil, un CSV con una fila por serie completada (calentamiento incluido), con el peso en la unidad del socio, para abrir en Excel o Google Sheets en español; se comparte con la hoja del sistema (C-19).
**Reglas**: RN-PR-05

## Épica 6: Nutrición — registro [F1]

### US-050 — Configurar objetivos
- [ ] Cuestionario inicial (sexo, edad, altura, peso, actividad, objetivo), cálculo de kcal y macros, edición manual.
- [ ] Metas distintas para días de entrenamiento y de descanso.
**Reglas**: RN-NU-01, RN-NU-02, RN-NU-03, RN-NU-08

### US-051 — Diario del día
- [ ] Kcal consumidas y restantes, barras de P/C/G.
- [ ] Comidas del día editables.
- [ ] Carga manual por búsqueda y carga rápida de calorías.
- [x] Recientes, favoritos, comidas guardadas, copiar comida o día (C-23 y C-53).
- [ ] Registro de agua opcional.
**Reglas**: RN-NU-04 a RN-NU-07

### US-052 — Historial nutricional
- [x] Vista diaria, semanal y mensual; promedio semanal de calorías y macros (C-53: el promedio cuenta solo los días con registro y cada día se compara con su meta de entreno o descanso).

### US-053 — Alimentos y recetas personalizados
- [ ] Crear alimento con validación del 15 %.
- [ ] Crear recetas con ingredientes y porciones.
- [ ] Cargar el alimento por su porción (como en la etiqueta; 100 g por defecto) y ver cuánto da cada 100 g.
- [ ] Ver, editar y dar de baja mis alimentos y recetas desde "Mis alimentos y recetas" (Nutrición), y crearlos también desde Agregar.
- [ ] Registrar una receta en el diario por porciones, de a ½.
- [ ] Si edito un alimento, mis recetas se recalculan; lo ya registrado en el diario no cambia.
**Reglas**: RN-AL-03, RN-AL-04, RN-AL-05 · **Change**: C-24

## Épica 7: Nutrición — IA y compartir [F2]

### US-060 — Foto del plato con IA
- [ ] Sacar o elegir una foto y asignarla a una comida.
- [ ] Ver la lista editable de alimentos detectados con gramos y macros, y el aviso de estimación.
- [ ] Responder las preguntas por aceite, salsas y bebidas.
- [ ] Guardar solo después de confirmar; la foto queda vinculada.
- [ ] Si alcancé el límite diario, me ofrece carga manual.
**Reglas**: RN-IA-01 a RN-IA-09

### US-061 — Galería "Mis comidas"
- [ ] Grilla por día con fecha, hora, comida, alimentos, kcal, macros y nota; filtros por fechas y por comida.
- C-30: la hora y la nota se cargan o corrigen desde el detalle de la comida. Sin hora cargada se muestra la de registro, solo si se registró ese mismo día. Desde el detalle se puede borrar la foto; la comida queda. Las comidas sin foto también aparecen.

### US-062 — Informe PDF y enlace para el profesional
- [ ] Generar el PDF de un rango de fechas.
- [ ] Crear un enlace de solo lectura de 7, 15 o 30 días y revocarlo.
- [ ] Invitar a un profesional como usuario con permisos explícitos.
**Reglas**: RN-CO-04, RN-CO-05, RN-CO-06

## Épica 8: Panel del gimnasio [F3]

### US-070 — Gestión de socios e invitaciones
- [ ] Invitar por email, enlace o QR; dar de baja.
- [ ] Alta masiva: subir un CSV de socios activos (nombre, email, sede), mandar una invitación individual de un uso a cada uno, ver quién se sumó y reenviar a quien falta (RN-AU-06). En F1 lo hace el superadmin (C-08); en F3, los admins desde el panel (C-36).
- [ ] Código de mostrador desde el panel para socios nuevos en la recepción, además de la app (RN-AU-07). Sin QR fijo por sede.
**Reglas**: RN-AU-05, RN-AU-06, RN-AU-07, RN-AU-08
### US-071 — Entrenadores y asignaciones
### US-072 — Marca blanca (logo, colores, nombre)
- [x] El Jefe de Administradores cambia el color de acento y el logo de su cadena desde la sección Marca del panel (C-37).
- [x] La vista previa muestra el panel y la app en tema oscuro y claro, con el contraste del texto sobre el acento y del acento como texto; si no llega a 4,5:1, avisa que los textos usan una variante ajustada.
- [x] El logo es PNG, JPEG o WebP de hasta 1 MB; el SVG se rechaza.
- [x] El nombre de la cadena y el de la app son de solo lectura en el panel: los cambia la plataforma (requiere publicar una versión nueva de la app).
- [x] La app del socio toma el color nuevo al volver a primer plano (como mucho una recarga por minuto), sin cerrar sesión.
- [x] El admin de sede y el entrenador no ven Marca y reciben 403 si entran por URL.
### US-073 — Biblioteca del gimnasio e inventario de máquinas con QR (módulo opcional)
- [x] El Jefe y el admin de sede cargan los ejercicios propios de la cadena desde Biblioteca (nombre, equipamiento, tipo, músculos, instrucciones); los generales y los de cada socio no se editan ahí (C-38).
- [x] Cargan las máquinas de las sedes que gestionan, con foto, ubicación y hasta 20 ejercicios, e imprimen hojas A4 de QR por sede o por máquina (C-38).
- [x] El socio escanea el QR de la máquina (o escribe el código) y ve sus ejercicios y su último registro; puede empezar una sesión con ellos o sumarlos a la que tiene abierta. La sede se suma a sus habituales (C-38).
- [x] Solo disponible si la cadena tiene activado el módulo de QR; con el módulo apagado no aparece ni en el panel ni en la app. Lo enciende y apaga el superadmin desde la plataforma (C-38).
**Reglas**: RN-EJ-08, RN-EJ-09
### US-074 — Plantillas de rutina del gimnasio y asignación a socios
### US-075 — Desafíos y ranking
**Reglas**: RN-GI-03
### US-076 — Avisos y push segmentadas
**Reglas**: RN-GI-05
### US-077 — Métricas y socios en riesgo
**Reglas**: RN-GI-01, RN-GI-02, RN-GI-04
- [ ] El Jefe ve las métricas de toda la cadena o de una sede; el admin de sede, las de sus sedes. El entrenador no las ve.
- [ ] La lista de socios en riesgo muestra nombre, email, sedes, fecha de alta y fecha del último entrenamiento: nada del contenido del entrenamiento ni de la alimentación.
- [ ] Solo el Jefe cambia el umbral de días.
### US-078 — Vista del entrenador
- [ ] Ver el progreso de los socios asignados que lo autorizaron y dejar comentarios.

## Épica 9: Motivación y retención [F1 rachas / F3 resto]

### US-080 — Rachas y logros
### US-081 — Recordatorios configurables (entrenar, registrar comidas)
### US-082 — Resumen semanal automático
**Reglas**: RN-MO-01, RN-MO-02

## Épica 10: Superadministración [F1 mínimo / F4 cobro]

### US-090 — Alta y baja de gimnasios y planes [F1 por seed/SQL, F3 con interfaz]
> **Resuelta en F1 por C-08 (2026-12-05)**: panel mínimo de superadmin en `/plataforma` (cadenas, plan, marca, sedes, Jefe de Administradores inicial, invitaciones con QR, alta masiva por CSV y registro de acciones) y el script `pnpm tools:crear-gimnasio`. La baja definitiva y el cobro siguen en F3/F4.
### US-091 — Base global de ejercicios y alimentos
### US-092 — Facturación y cobro de suscripciones [F4]
**Postergada** para después del lanzamiento (2026-12-16, decisión del usuario; C-48): se cobra con factura manual y el superadmin suspende o reactiva la cadena a mano.

## Épica 11: Privacidad del titular [F1]

### US-100 — Exportar todos mis datos
Desde Perfil > Privacidad > Tus datos, el socio pide un archivo JSON con todo lo suyo en la cadena de la app (identidad, consentimientos, entrenamientos, rutinas, récords, comentarios recibidos y nutrición, también lo dado de baja). Lo recibe con un enlace de 15 minutos; las fotos van con su propio enlace firmado. Una exportación cada 5 minutos. Antes avisa si hay entrenamientos sin sincronizar (C-25).

### US-101 — Borrar mi cuenta
Borra la cuenta del socio en la cadena de la app, en tres pasos: qué se borra (con la opción de exportar primero), reingreso con su método y escribir "BORRAR". El servidor verifica el reingreso de los últimos 10 minutos y la palabra. El personal de la cadena y el superadmin no pueden borrar hasta que les quiten el rol. Si era su última cadena, también se borra su usuario. Al terminar se limpia el teléfono y vuelve a la bienvenida (C-25).

**Reglas**: RN-PV-04

## Épica 12: Integraciones [F4]

### US-110 — Código de barras (Open Food Facts)
**Implementado en C-45**: «Escanear código» en Agregar (cámara o código escrito, EAN-13, EAN-8 y UPC); primero la base, después Open Food Facts; completo se guarda como global sin verificar, incompleto o inexistente abre «Crear alimento» con el código. Solo con conexión.
### US-111 — Funciones sociales dentro del gimnasio
**Reglas**: RN-MO-03, RN-GL-02
**Implementado en C-46**: Perfil → Social: activar con alias, buscar por alias (desde 3 letras), seguir, quitar seguidores, bloquear, compartir un logro o un entrenamiento sincronizado con vista previa, feed y borrado de publicaciones. Sin comentarios, reacciones ni notificaciones. El panel no ve nada.
### US-112 — Apple Salud y Google Health Connect
**Descartada** (2026-12-16, decisión del usuario; C-47): el socio sigue cargando su peso a mano en Medidas.
