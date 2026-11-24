# Prompt: sistema de entrenamiento y nutrición para socios de gimnasios

Copiá todo lo que sigue y pegalo en la IA (inteligencia artificial) que va a desarrollar el sistema.

---

## Rol y forma de trabajo

Actuá como un equipo de desarrollo completo: arquitecto de software, desarrollador full stack, diseñador de interfaces y especialista en producto. Vas a construir un sistema que yo voy a vender a gimnasios como servicio por suscripción (modelo SaaS, software como servicio). Cada gimnasio lo ofrece a sus socios para que lleven el registro de su entrenamiento y de su alimentación y les resulte más fácil cumplir sus metas.

Trabajá por fases. Antes de escribir código, entregame la arquitectura propuesta, el modelo de datos y el listado de pantallas para que lo apruebe. Si algo de este documento es ambiguo o contradictorio, preguntame en lugar de suponer. Todo el sistema va en español rioplatense (Argentina), con unidades métricas por defecto (kg, cm, g) y opción de libras.

## Contexto del producto

- Hay varios gimnasios clientes en una misma plataforma (arquitectura multi-tenant, multi-cliente). Los datos de un gimnasio nunca se mezclan con los de otro.
- Cada gimnasio puede personalizar la app con su logo, sus colores y su nombre (marca blanca).
- Producto de referencia para la parte de entrenamiento: la app Hevy (registro de rutinas, series, peso y repeticiones). Producto de referencia para la parte de nutrición: Cal AI (foto del plato y estimación de calorías y macros con IA) y MacroFactor (registro manual rápido). No copies textos, ilustraciones ni marcas de esas apps; tomá solo la lógica de uso.

## Roles de usuario

1. Socio: usa la app móvil, arma rutinas, registra entrenamientos y comidas, ve su progreso.
2. Entrenador o profesor del gimnasio: crea plantillas de rutinas, se las asigna a socios, ve el progreso de los socios que tiene asignados (solo si el socio lo autorizó) y deja comentarios.
3. Administrador del gimnasio: panel web para gestionar socios, entrenadores, la biblioteca de ejercicios del gimnasio, la marca, los desafíos y las métricas de uso.
4. Profesional externo (nutricionista, deportólogo, médico): acceso de solo lectura a la información que el socio decida compartir, por tiempo limitado.
5. Superadministrador de la plataforma (yo): alta y baja de gimnasios, planes, facturación, base global de ejercicios y alimentos.

## Plataformas y tecnología sugerida

- App móvil para iOS y Android. Proponé React Native con Expo o Flutter y justificá la elección.
- Panel web para administradores y entrenadores (React o Next.js).
- Backend con API (interfaz de programación de aplicaciones) REST o GraphQL, base de datos PostgreSQL y almacenamiento de imágenes en un servicio tipo S3 con URLs firmadas. Si te parece más rápido para un MVP (producto mínimo viable), podés proponer Supabase o Firebase, explicando ventajas y límites.
- Autenticación con email y contraseña, Google y Apple. Opción de alta por invitación del gimnasio (código o QR, código de respuesta rápida).
- Modo sin conexión obligatorio para el registro de entrenamientos: en muchos gimnasios la señal es mala. La sesión se guarda localmente y se sincroniza cuando vuelve la conexión, sin perder series.
- Notificaciones push.

---

## Módulo 1: Entrenamiento

### 1.1 Biblioteca de ejercicios

La app debe venir con una biblioteca precargada de al menos 300 ejercicios que cubra todos los grupos musculares y todos los tipos de equipamiento, más ejercicios de cardio. Cada ejercicio tiene:

- Nombre (ejemplo: "Remo Sentado (Máquina)", "Curl de Bíceps (Cable)", "Dominada Supina").
- Imagen o animación demostrativa (dejá el campo preparado; las imágenes deben ser propias o con licencia, no tomadas de otras apps).
- Equipamiento, de esta lista: Ninguno (peso corporal), Banda de resistencia, Banda de suspensión, Barra, Disco, Mancuerna, Máquina, Máquina Smith, Polea o cable, Pesa rusa, Cardio (cinta, bicicleta, elíptico, remo, escaladora), Otro.
- Grupo muscular primario y otros músculos secundarios (opcional), de esta lista: Abdominales, Abductores, Aductores, Antebrazos, Bíceps, Cardio, Cuádriceps, Cuello, Dorsales, Espalda superior, Espalda baja, Gemelos, Glúteos, Hombros, Isquiotibiales, Pecho, Trapecios, Tríceps, Cuerpo completo.
- Tipo de ejercicio, que define qué columnas aparecen al registrar cada serie:

| Tipo | Campos que se registran | Ejemplos |
|---|---|---|
| Peso y repeticiones | kg + reps | Press de banca, curl con mancuernas |
| Repeticiones con peso corporal | reps | Dominadas, abdominales, burpees |
| Peso corporal con peso añadido | reps + kg extra | Dominadas con lastre, fondos con peso |
| Peso corporal asistido | reps + kg de asistencia (se resta) | Dominadas asistidas en máquina |
| Duración | tiempo | Plancha, estiramientos |
| Duración y peso | kg + tiempo | Plancha con disco, sentadilla isométrica |
| Distancia y duración | km + tiempo | Correr, bicicleta, remo |
| Peso y distancia | kg + metros | Caminata del granjero, empuje de trineo |

- Instrucciones breves de ejecución y errores comunes (texto editable).

Buscador con filtros por equipamiento y por músculo, sección de "Ejercicios recientes" y botón de información en cada ejercicio con su historial personal.

### 1.2 Crear ejercicio personalizado

Si el ejercicio no está en la lista, el socio lo crea desde un botón "Crear". Campos:

- Foto o video (opcional).
- Nombre del ejercicio (obligatorio).
- Equipamiento (obligatorio, misma lista de arriba).
- Grupo muscular primario (obligatorio).
- Otros músculos (opcional).
- Tipo de ejercicio (obligatorio, misma tabla de arriba).

También debe poder duplicar un ejercicio existente y modificarlo. Los ejercicios personalizados son privados del socio. El administrador del gimnasio puede crear ejercicios que quedan disponibles para todos los socios de ese gimnasio.

Función diferencial para gimnasios: el administrador carga el inventario de máquinas reales de su sala (con foto y ubicación). Cada máquina puede tener un QR pegado; el socio lo escanea y la app le muestra los ejercicios que se hacen en esa máquina y su último registro.

### 1.3 Rutinas

- Crear rutina: nombre, lista de ejercicios en orden, cantidad de series objetivo, peso y reps objetivo, tiempo de descanso por ejercicio y notas.
- Organizar rutinas en carpetas y reordenarlas manteniendo presionado.
- Superseries y circuitos (agrupar dos o más ejercicios).
- Sección "Explorar" con plantillas: las del gimnasio, las que crea cada entrenador y algunas generales (por ejemplo torso y pierna, empuje, tracción y pierna, cuerpo completo para principiantes).
- El entrenador puede asignar una rutina a un socio; al socio le aparece en "Mis rutinas" con la etiqueta del entrenador.
- Opción "Empezar entrenamiento vacío" para entrenar sin rutina previa.

### 1.4 Sesión de entrenamiento en vivo

Es la pantalla más usada y tiene que ser rápida de operar con una mano, entre serie y serie.

- Cronómetro de la sesión arriba, botón de temporizador de descanso y botón "Terminar".
- Por cada ejercicio: imagen, nombre, botón de descanso configurable, botón de nota, y una tabla de series con las columnas: Serie, Anterior (lo que hizo la última vez en esa misma serie, por ejemplo "55 kg x 10"), Kg, Reps y un check para marcarla como hecha.
- Los campos de kg y reps vienen precargados con lo de la sesión anterior para que el socio solo corrija.
- Al marcar una serie, arranca solo el temporizador de descanso, con aviso sonoro y vibración.
- Tipos de serie: calentamiento, normal, al fallo y drop set (serie descendente).
- Campo opcional de esfuerzo percibido: RPE (escala de esfuerzo percibido, 1 a 10) o RIR (repeticiones en reserva).
- Botones "Agregar serie", "Agregar ejercicio", "Reemplazar ejercicio", "Configuración" y "Descartar entreno" (con confirmación).
- Al terminar: resumen con duración, volumen total (suma de kg x reps), cantidad de series, récords personales nuevos y músculos trabajados. El socio puede ponerle título, una foto y elegir si es visible para su entrenador.

### 1.5 Progreso y estadísticas

- Perfil con total de entrenamientos y gráfico de barras por semana con selector de período (último mes, 3 meses, año) y pestañas Duración, Volumen y Repeticiones.
- Por ejercicio: mejor peso, mejor serie, volumen por sesión, total de repeticiones y 1RM estimado (una repetición máxima, calculado con la fórmula de Epley: peso x (1 + reps / 30)), con gráficos de evolución.
- Récords personales con fecha.
- Calendario con los días entrenados y racha de semanas consecutivas.
- Distribución de series por grupo muscular en la semana (mapa del cuerpo coloreado).
- Medidas corporales: peso, porcentaje de grasa, cintura, cadera, brazo, pierna, con fecha y gráfico. Fotos de progreso privadas.
- Exportar historial en CSV (valores separados por comas).

---

## Módulo 2: Nutrición

### 2.1 Objetivos

En el primer ingreso se le pregunta al socio: sexo, edad, altura, peso, nivel de actividad y objetivo (bajar grasa, mantener, ganar músculo). Con eso se calcula una meta diaria de calorías con la fórmula de Mifflin-St Jeor y un reparto inicial de macros (proteínas, carbohidratos y grasas). El socio o su nutricionista pueden editar las metas a mano. Debe permitir metas distintas para días de entrenamiento y de descanso.

### 2.2 Registro diario

- Pantalla del día con calorías consumidas, calorías restantes y barras de progreso de proteínas, carbohidratos y grasas.
- Comidas del día: Desayuno, Almuerzo, Merienda, Cena y Colaciones (editables).
- Tres formas de cargar: foto con IA, búsqueda manual en la base de alimentos y carga rápida de calorías sin detalle.
- Atajos para cargar rápido: recientes, favoritos, comidas guardadas (combinaciones que se repiten), copiar una comida o un día entero a otra fecha.
- Registro de agua (opcional).
- Historial con vista diaria, semanal y mensual, y promedio semanal de calorías y macros.

### 2.3 Foto del plato con IA

Flujo:

1. El socio saca una foto o elige una de la galería y la asigna a una comida del día.
2. Se envía a un modelo de visión (proponé cuál: Gemini, GPT o Claude con visión) con un prompt que le pida devolver JSON con cada alimento detectado, la porción estimada en gramos, calorías, proteínas, carbohidratos, grasas y un nivel de confianza.
3. La app cruza cada alimento detectado con la base de alimentos propia para usar valores nutricionales confiables, en lugar de confiar solo en lo que estima el modelo.
4. Se muestra el resultado como lista editable: el socio puede cambiar cada alimento, ajustar gramos, borrar o agregar ítems, antes de guardar.
5. La app pregunta por lo que no se ve en la foto: aceite de cocción, manteca, salsas, aderezos y azúcar en bebidas.
6. Al guardar, la foto queda vinculada al registro.

Este paso de confirmación es obligatorio. Un estudio presentado en julio de 2026 en el congreso de la American Society for Nutrition (Sociedad Estadounidense de Nutrición) encontró que cuatro apps de este tipo subestimaron en promedio alrededor de un tercio las calorías y la grasa de comidas pesadas en laboratorio. Mostrá en la pantalla de resultado un aviso corto de que es una estimación.

Controlá el costo: límite de análisis por socio por día configurable por plan, compresión de la imagen antes de enviarla y cola de reintentos si falla la API.

### 2.4 Base de alimentos precargada

Valores por 100 g y además porciones caseras (unidad, rodaja, cucharada, taza, plato, presa). Categorías mínimas:

- Carnes vacunas (cortes argentinos: bife de chorizo, vacío, asado, nalga, peceto, carne picada común y magra), cerdo, pollo, pescados y mariscos, fiambres.
- Huevos y lácteos (leche, yogur, quesos, ricota).
- Verduras.
- Frutas.
- Legumbres (lentejas, garbanzos, porotos, arvejas).
- Harinas, cereales y derivados (arroz, fideos, pan, galletitas, avena, polenta, harina de trigo).
- Grasas y aceites, frutos secos y semillas.
- Bebidas (gaseosas, jugos, alcohol, mate con y sin azúcar).
- Comidas típicas preparadas: milanesa, empanada, pizza, tarta, guiso, ñoquis, facturas, medialunas, alfajor, dulce de leche.
- Suplementos comunes (proteína en polvo, creatina).

Fuentes sugeridas para cargar los datos: la tabla ARGENFOODS de la Universidad Nacional de Luján y, como complemento, FoodData Central del USDA (Departamento de Agricultura de Estados Unidos). Guardá en cada alimento la fuente de donde salió el dato. Como agregado, lector de código de barras para productos envasados usando Open Food Facts.

### 2.5 Crear alimento personalizado

Si el alimento no está, el socio lo crea con:

- Nombre (obligatorio).
- Marca (opcional).
- Porción de referencia (por ejemplo 100 g, 1 unidad de 60 g).
- Calorías, proteínas, carbohidratos y grasas (obligatorios).
- Fibra, azúcares y sodio (opcionales).

Validación: si las calorías cargadas se alejan más de un 15 % de la cuenta (proteínas x 4) + (carbohidratos x 4) + (grasas x 9), mostrar una advertencia para que revise. También debe poder crear recetas sumando ingredientes y cantidad de porciones.

### 2.6 Sección "Mis comidas" (galería)

- En el perfil, una sección "Mis comidas" con todas las fotos de platos ordenadas por día, en grilla.
- Cada foto muestra fecha, hora, comida del día (almuerzo, cena), alimentos, calorías y macros, y una nota.
- Filtros por rango de fechas y por comida del día.
- Las fotos son privadas por defecto.

### 2.7 Compartir con un profesional

Pensado para cuando el socio va a un nutricionista o deportólogo:

- Generar un informe en PDF de un rango de fechas con: fotos de los platos, detalle de cada comida, totales diarios, promedios semanales, peso corporal y resumen de entrenamientos del período.
- Generar un enlace de solo lectura con vencimiento (7, 15 o 30 días) que el socio puede revocar cuando quiera.
- Opción de invitar al profesional como usuario con rol "profesional externo" para que vea el diario en línea y pueda ajustar las metas de macros, siempre con permiso explícito del socio.

---

## Módulo 3: Panel del gimnasio (web)

- Alta de socios por invitación (email, enlace o QR) y baja.
- Gestión de entrenadores y asignación de socios a cada entrenador.
- Personalización de marca: logo, colores, nombre de la app.
- Biblioteca propia de ejercicios e inventario de máquinas con QR.
- Plantillas de rutinas del gimnasio.
- Desafíos mensuales (por ejemplo, 12 entrenamientos en el mes o mayor volumen en sentadilla) con ranking opcional y logros.
- Comunicación: avisos dentro de la app y notificaciones push segmentadas.
- Métricas: socios activos por semana, entrenamientos totales, horarios pico de uso y lista de socios en riesgo de abandono (por ejemplo, sin registrar entrenamientos en los últimos 10 días) para que el gimnasio los contacte. El administrador nunca ve datos de alimentación de los socios, solo métricas agregadas de uso.

## Módulo 4: Motivación y retención

- Rachas semanales, logros por hitos (primer entrenamiento, 50 sesiones, récord nuevo).
- Recordatorios configurables para entrenar y para registrar comidas.
- Resumen semanal automático: entrenamientos, volumen, promedio de calorías y proteínas contra la meta.
- Funciones sociales opcionales dentro del mismo gimnasio (seguir a otros socios, ver entrenamientos públicos). Todo privado por defecto.

---

## Privacidad, seguridad y aspectos legales

- Los datos de salud y alimentación son datos sensibles según la Ley 25.326 de Protección de los Datos Personales de Argentina. Pedí consentimiento explícito y separado para: registro nutricional, uso de fotos con IA, compartir con el entrenador y compartir con profesionales externos. Cada consentimiento se puede retirar.
- Política de privacidad y términos y condiciones redactados en lenguaje claro.
- Cifrado en tránsito (HTTPS) y en reposo para fotos y datos de salud.
- Exportar todos los datos propios y borrar la cuenta desde la app.
- Separación estricta de datos entre gimnasios y control de permisos por rol en el backend, no solo en la interfaz.
- Si el socio es menor de 18 años, pedir autorización de madre, padre o tutor y desactivar por defecto los objetivos de déficit calórico.
- Aviso visible de que la app no reemplaza la consulta con un profesional de la salud.

## Modelo de datos mínimo

Proponé el esquema completo, pero que incluya al menos: Gimnasio, Usuario, Membresía (usuario-gimnasio-rol), Ejercicio (global, del gimnasio o personal), Máquina, Rutina, CarpetaRutina, EjercicioDeRutina, Entrenamiento, SerieRegistrada, MedidaCorporal, MetaNutricional, Alimento (con fuente), Receta, RegistroComida, ItemRegistroComida, FotoComida, Consentimiento, EnlaceCompartido, Desafío y Notificación.

## Plan de entrega por fases

1. Fase 1 (MVP): registro, login, alta por invitación al gimnasio, biblioteca de ejercicios, ejercicios personalizados, rutinas, sesión en vivo con columna "Anterior", historial y gráficos básicos. Registro manual de comidas con base de alimentos y alimentos personalizados.
2. Fase 2: foto con IA, galería "Mis comidas", informe PDF y enlace para profesionales, medidas corporales.
3. Fase 3: panel web del gimnasio, entrenadores, marca blanca, QR de máquinas, desafíos y métricas de retención.
4. Fase 4: código de barras, funciones sociales, integración con Apple Salud y Google Health Connect, cobro de suscripciones a gimnasios.

Para cada fase entregame: lista de pantallas con su contenido, criterios de aceptación, código, datos de ejemplo (seed) para probar y las instrucciones para correrlo localmente y desplegarlo.

## Diseño de la interfaz

- Modo oscuro por defecto y modo claro opcional.
- Navegación inferior con tres o cuatro pestañas: Inicio, Entrenamiento, Nutrición y Perfil.
- Botones grandes y campos numéricos con teclado numérico, porque se usa con las manos ocupadas y transpiradas.
- Los colores de acento cambian según la marca del gimnasio.
- Accesible: tamaños de texto ajustables y buen contraste.
