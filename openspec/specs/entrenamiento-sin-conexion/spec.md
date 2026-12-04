# entrenamiento-sin-conexion Specification

## Purpose

Define cómo la app del socio registra entrenamientos sin conexión: la sesión guardada en una base local del teléfono en cada cambio, que se retoma después de un cierre forzado; la cola de envío con reintentos y backoff que no duplica ni pierde series; qué se sincroniza y cuándo; la separación por socio y cadena en el mismo teléfono; la foto diferida; la sesión anterior por ejercicio; y las rutinas y ejercicios disponibles sin red.

## Requirements

### Requirement: Sesión guardada en el teléfono en cada cambio
La app SHALL guardar la sesión de entrenamiento en una base local del teléfono, y cada cambio (agregar o quitar un ejercicio, registrar, editar, marcar o quitar una serie) MUST quedar escrito antes de que la operación termine. La sesión MUST funcionar completa sin conexión, empezada desde una rutina o vacía. Un valor que no cumple las reglas de la serie MUST NOT guardarse.

#### Scenario: Entrenar en modo avión
- **GIVEN** un socio de "Cadena Norte" con el teléfono en modo avión y la rutina "Torso" guardada en el teléfono
- **WHEN** empieza "Torso", registra 12 series en 3 ejercicios y termina el entrenamiento
- **THEN** las 12 series quedan guardadas en el teléfono
- **AND** el entrenamiento queda pendiente de sincronizar

#### Scenario: Serie con un valor inválido
- **GIVEN** un socio con una sesión en curso con "Press de banca"
- **WHEN** intenta guardar una serie con RPE 8 y RIR 2
- **THEN** la serie no se guarda
- **AND** las series anteriores siguen intactas

### Requirement: Una sesión en curso por socio en el teléfono
La app MUST NOT permitir empezar una sesión si el socio ya tiene una sesión en curso en ese teléfono en la misma cadena (RN-EN-11). Cada teléfono SHALL tener un identificador propio y estable, que viaja con cada entrenamiento.

#### Scenario: Empezar con otra sesión en curso
- **GIVEN** un socio con una sesión en curso en su teléfono
- **WHEN** intenta empezar otra
- **THEN** la app no la crea e informa `SESION_EN_CURSO`

#### Scenario: El identificador del teléfono no cambia
- **GIVEN** un teléfono en el que ya se entrenó
- **WHEN** el socio cierra sesión, vuelve a entrar y entrena de nuevo
- **THEN** los dos entrenamientos llevan el mismo identificador de dispositivo

### Requirement: Retomar o descartar la sesión después de un cierre
Si la app se cierra o se interrumpe con una sesión en curso, al abrirla de nuevo SHALL detectar esa sesión con todas las series que se habían guardado. Descartar una sesión MUST borrarla del teléfono, y esa sesión MUST NOT llegar nunca al servidor (RN-EN-08).

#### Scenario: Cierre forzado a mitad de la sesión
- **GIVEN** un socio con una sesión en curso con 7 series guardadas
- **WHEN** el sistema cierra la app y el socio la vuelve a abrir
- **THEN** la app detecta la sesión en curso
- **AND** la sesión tiene las 7 series

#### Scenario: Descartar la sesión
- **GIVEN** un socio con una sesión en curso
- **WHEN** la descarta
- **THEN** la sesión ya no está en el teléfono
- **AND** no queda nada pendiente de sincronizar
- **AND** el servidor nunca la recibe

### Requirement: Sincronización con reintentos sin duplicados
Un entrenamiento terminado, y cualquier edición o borrado posterior, SHALL quedar en una cola y mandarse completo al servidor cuando haya conexión. La app SHALL reintentar los errores transitorios con espera creciente, sin límite de intentos, y MUST NOT crear duplicados al reintentar. Cuando el servidor confirma, el entrenamiento SHALL quedar sincronizado con la versión y los récords nuevos que devolvió.

#### Scenario: Vuelve la conexión
- **GIVEN** un socio con un entrenamiento terminado pendiente de sincronizar
- **WHEN** el teléfono recupera la conexión
- **THEN** la app manda el entrenamiento
- **AND** queda sincronizado, con los récords nuevos que informó el servidor

#### Scenario: Se pierde la respuesta del servidor
- **GIVEN** un entrenamiento que el servidor ya guardó, pero cuya respuesta no llegó al teléfono
- **WHEN** la app lo reintenta
- **THEN** en el servidor hay un solo entrenamiento, con todas sus series

#### Scenario: Espera creciente entre reintentos
- **GIVEN** un entrenamiento pendiente y un servidor que responde con error
- **WHEN** la app lo reintenta varias veces
- **THEN** la espera entre intentos crece y no supera los 15 minutos
- **AND** sin conexión la app no gasta intentos

#### Scenario: Editar un entrenamiento ya sincronizado
- **GIVEN** un entrenamiento sincronizado en su versión 1
- **WHEN** el socio corrige una serie
- **THEN** el entrenamiento vuelve a la cola con la versión 2

### Requirement: Ninguna serie se pierde
Ninguna serie guardada SHALL perderse: ni por un cierre de la app, ni por falta de conexión, ni por un rechazo del servidor (RN-EN-01). Si el servidor rechaza un entrenamiento por un error definitivo, la app SHALL conservarlo en el teléfono marcado como rechazado, con el código de error, y MUST NOT reintentarlo sola hasta que se pida reintentar. Un entrenamiento rechazado porque la cadena está suspendida SHALL seguir pendiente, con una espera larga.

#### Scenario: Rechazo definitivo
- **GIVEN** un entrenamiento con un ejercicio que la cadena ya no permite
- **WHEN** el servidor lo rechaza con `EJERCICIO_NO_PERMITIDO`
- **THEN** el entrenamiento queda rechazado en el teléfono con todas sus series
- **AND** la app no lo vuelve a mandar sola

#### Scenario: Reintentar un rechazado
- **GIVEN** un entrenamiento rechazado
- **WHEN** se pide reintentarlo
- **THEN** vuelve a la cola

#### Scenario: Cadena suspendida
- **GIVEN** un entrenamiento pendiente y una cadena suspendida
- **WHEN** el servidor responde `CADENA_SUSPENDIDA`
- **THEN** el entrenamiento sigue pendiente y se reintenta más adelante

### Requirement: Conflicto con otro dispositivo
Si el servidor tiene una versión mayor del mismo entrenamiento (porque se editó en otro dispositivo), la app SHALL reemplazar su copia local con la del servidor (SU-04).

#### Scenario: Editado en la tablet
- **GIVEN** un entrenamiento en la versión 2 en el teléfono y en la versión 3 en el servidor, editado desde la tablet
- **WHEN** el teléfono sincroniza
- **THEN** el teléfono queda con la versión 3 del servidor

### Requirement: Socios separados en el mismo teléfono
Los datos locales SHALL estar separados por socio y por cadena. La app MUST mostrar y sincronizar solo los entrenamientos del socio con la sesión iniciada en la cadena activa. Los entrenamientos pendientes de otro socio SHALL quedar en el teléfono hasta que ese socio vuelva a entrar.

#### Scenario: Otro socio en el mismo teléfono
- **GIVEN** un teléfono con un entrenamiento pendiente del socio A, que cerró sesión
- **WHEN** entra el socio B
- **THEN** B no ve el entrenamiento de A y la app no lo manda
- **AND** cuando A vuelve a entrar, la app lo manda

### Requirement: Foto del entrenamiento con subida diferida
La foto elegida para un entrenamiento SHALL guardarse en una carpeta de la app y subirse a la carpeta del socio en el almacenamiento privado cuando haya conexión. La sincronización del entrenamiento MUST NOT esperar a la foto. Cuando la foto se sube, el entrenamiento SHALL actualizarse con su ruta.

#### Scenario: Foto sin conexión
- **GIVEN** un socio sin conexión que termina un entrenamiento con foto
- **WHEN** vuelve la conexión
- **THEN** la foto se sube a su carpeta
- **AND** el entrenamiento queda sincronizado con la ruta de la foto

#### Scenario: Falla la subida de la foto
- **GIVEN** un entrenamiento con foto pendiente
- **WHEN** la subida falla
- **THEN** el entrenamiento se sincroniza igual, sin foto
- **AND** la foto se reintenta más tarde

### Requirement: Lo que hizo el socio la última vez
La app SHALL tener a mano, sin conexión, las series de la última sesión terminada que incluyó cada ejercicio, para la columna "Anterior" y los valores precargados (RN-EN-02, RN-EN-03). Esa información SHALL actualizarse al terminar un entrenamiento en el teléfono, aunque no haya red, y desde el servidor al abrir la app con conexión. Si las dos fuentes difieren, MUST ganar la sesión más reciente.

#### Scenario: Anterior después de entrenar sin red
- **GIVEN** un socio que, sin conexión, terminó un entrenamiento con "Press de banca" 60 kg × 8 en la serie 1
- **WHEN** empieza otra sesión con "Press de banca", todavía sin conexión
- **THEN** la serie 1 muestra como anterior 60 kg × 8

#### Scenario: Teléfono nuevo
- **GIVEN** un socio con entrenamientos en el servidor que instala la app en otro teléfono
- **WHEN** abre la app con conexión
- **THEN** el teléfono tiene lo anterior de cada ejercicio que ya entrenó

#### Scenario: Gana la sesión más reciente
- **GIVEN** un entrenamiento local de hoy todavía sin sincronizar y uno del servidor de ayer, los dos con "Sentadilla"
- **WHEN** la app actualiza lo anterior desde el servidor
- **THEN** "Sentadilla" sigue mostrando lo de hoy

### Requirement: Rutinas y ejercicios disponibles sin conexión
Las rutinas del socio (propias y asignadas) y los ejercicios que usan SHALL guardarse en el teléfono cuando la app los trae con conexión, incluidos el músculo principal y los secundarios de cada ejercicio, y la sesión SHALL poder usarlos sin conexión. Un dato guardado que no cumple el formato esperado MUST descartarse.

#### Scenario: Empezar una rutina sin conexión
- **GIVEN** un socio que abrió la app con conexión, con la rutina "Piernas" asignada
- **WHEN** sin conexión empieza "Piernas"
- **THEN** la sesión arranca con los ejercicios y las series objetivo de la rutina

#### Scenario: Músculos trabajados sin conexión
- **GIVEN** un socio que abrió la app con conexión y tiene guardado el press de banca, con principal pecho y secundario tríceps
- **WHEN** sin conexión termina una sesión con press de banca
- **THEN** el resumen muestra pecho y tríceps como músculos trabajados

#### Scenario: Ejercicio guardado antes de este cambio
- **GIVEN** un ejercicio guardado en el teléfono sin los músculos secundarios
- **WHEN** el socio termina una sesión sin conexión con ese ejercicio
- **THEN** el resumen muestra su músculo principal
- **AND** los secundarios se completan la próxima vez que la app trae el ejercicio con conexión

### Requirement: Récords nuevos después de sincronizar
Cuando el servidor confirma la sincronización de un entrenamiento, los récords nuevos que devuelve SHALL guardarse en el teléfono con ese entrenamiento. Si el resumen está abierto, MUST mostrarlos sin que el socio haga nada.

#### Scenario: Sincroniza con el resumen abierto
- **GIVEN** un socio que terminó sin conexión y tiene el resumen abierto
- **WHEN** vuelve la conexión y el entrenamiento se sincroniza con un récord nuevo de peso en sentadilla
- **THEN** el resumen muestra ese récord
