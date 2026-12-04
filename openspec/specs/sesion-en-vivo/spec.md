# sesion-en-vivo Specification

## Purpose

Define la sesión de entrenamiento en vivo en la app del socio: empezarla vacía o con una rutina, la pantalla completa con la tabla de series por tipo de ejercicio, la columna Anterior y los valores precargados, la edición de series y ejercicios, el temporizador de descanso (solo si el ejercicio lo tiene o elegido a mano) con aviso en segundo plano, terminar y descartar, y la barra de sesión en curso sobre las pestañas.

## Requirements

### Requirement: Empezar una sesión
El socio SHALL poder empezar una sesión vacía desde Inicio y desde Entrenamiento, y una sesión con rutina desde el detalle de la rutina. La sesión empezada SHALL abrirse en una pantalla completa. Empezar MUST funcionar sin conexión. Con la cadena suspendida o sin cadena activa, los botones para empezar MUST verse deshabilitados.

#### Scenario: Empezar un entrenamiento vacío
- **GIVEN** un socio de "Cadena Norte" sin sesión en curso
- **WHEN** toca "Empezar entrenamiento vacío" en Inicio
- **THEN** se abre la sesión sin ejercicios, con el cronómetro en 0:00 y el botón "Agregar ejercicio"

#### Scenario: Empezar una rutina
- **GIVEN** la rutina "Torso" con "Press de banca" (3 series objetivo de 10 reps con 40 kg)
- **WHEN** el socio toca "Empezar rutina"
- **THEN** se abre la sesión con "Press de banca" y 3 series

### Requirement: Una sola sesión en curso, siempre a mano
Con una sesión en curso, la app SHALL mostrar sobre las pestañas una barra con el título y el tiempo transcurrido que abre la sesión al tocarla. Si el socio intenta empezar otra, la app MUST NOT crearla y SHALL ofrecer retomar la que está en curso o descartarla y empezar la nueva (RN-EN-11). Al abrir la app con una sesión en curso, la barra SHALL verse con la sesión tal como quedó.

#### Scenario: Volver a la sesión desde otra pestaña
- **GIVEN** un socio con la sesión "Torso" en curso
- **WHEN** va a la pestaña Nutrición y toca la barra "Torso"
- **THEN** vuelve a la sesión, en el mismo lugar

#### Scenario: Empezar con otra sesión en curso
- **GIVEN** un socio con la sesión "Torso" en curso
- **WHEN** toca "Empezar rutina" en "Piernas"
- **THEN** la app pregunta si quiere retomar "Torso" o descartarla y empezar "Piernas"
- **AND** no se crea ninguna sesión hasta que elige

#### Scenario: La app se cerró a mitad de la sesión
- **GIVEN** un socio con la sesión "Torso" en curso y 5 series marcadas
- **WHEN** el sistema cierra la app y el socio la vuelve a abrir
- **THEN** ve la barra "Torso"
- **AND** al tocarla encuentra las 5 series marcadas

### Requirement: Tabla de series por tipo de ejercicio
Cada ejercicio de la sesión SHALL mostrarse con una tabla de series con las columnas Serie, Anterior, los valores que pide su tipo (RN-EJ-03) y un check. Las series de calentamiento, al fallo y drop set MUST distinguirse de las normales, y las normales SHALL numerarse sin contar las de calentamiento. Los ejercicios de una superserie SHALL verse unidos.

#### Scenario: Columnas de cada tipo
- **WHEN** el socio ve un ejercicio en la sesión
- **THEN** las columnas de valores son, según su tipo:
  - peso_reps: kg · reps;
  - reps_peso_corporal: reps;
  - peso_corporal_lastre: kg extra · reps;
  - peso_corporal_asistido: kg de asistencia · reps;
  - duracion: tiempo;
  - duracion_peso: kg · tiempo;
  - distancia_duracion: km · tiempo;
  - peso_distancia: kg · metros

#### Scenario: Ejercicio con peso y repeticiones
- **WHEN** el socio ve "Press de banca" en la sesión
- **THEN** ve las columnas Serie, Anterior, kg, Reps y el check

#### Scenario: Ejercicio de distancia y tiempo
- **WHEN** el socio ve "Cinta" en la sesión
- **THEN** ve las columnas Serie, Anterior, km, Tiempo y el check, sin kg ni reps

### Requirement: Peso en la unidad del socio
Los pesos de la sesión SHALL mostrarse y escribirse en la unidad elegida por el socio, y MUST guardarse siempre en kg (RN-EN-09).

#### Scenario: Peso en libras
- **GIVEN** un socio que eligió libras
- **WHEN** escribe 100 en el peso de una serie
- **THEN** la serie se guarda con 45,36 kg
- **AND** la tabla sigue mostrando 100 lb

### Requirement: Lo de la última vez y valores precargados
La columna Anterior SHALL mostrar lo hecho en la misma posición de serie del mismo ejercicio en la última sesión que lo incluyó, con el formato del tipo (por ejemplo "55 kg × 10"), y un guion si no hay (RN-EN-02). Los valores de cada serie nueva SHALL venir precargados con lo anterior y, si no hay, con el objetivo de la rutina (RN-EN-03). Marcar una serie precargada SHALL registrarla con un solo toque.

#### Scenario: Ejercicio con historia
- **GIVEN** un socio que la última vez hizo "Sentadilla" con 60 kg × 8 en la primera serie
- **WHEN** empieza una rutina con "Sentadilla"
- **THEN** la primera serie muestra "60 kg × 8" en Anterior y viene con 60 y 8
- **AND** con un toque en el check queda registrada con 60 kg y 8 reps

#### Scenario: Ejercicio sin historia
- **GIVEN** un socio que nunca hizo "Remo con barra", en una rutina con objetivo de 50 kg × 12
- **WHEN** empieza la rutina
- **THEN** Anterior muestra un guion y la serie viene con 50 y 12

### Requirement: Edición de series
El socio SHALL poder agregar una serie a un ejercicio, editar sus valores, marcarla y desmarcarla, y desde las opciones de la serie cambiar su tipo, poner RPE (1 a 10) o RIR, y quitarla. RPE y RIR MUST ser excluyentes: elegir uno borra el otro (RN-EN-06). Un valor fuera de rango MUST NOT guardarse y la app SHALL decir por qué.

#### Scenario: Serie de calentamiento
- **GIVEN** una sesión con "Press de banca" y 3 series normales
- **WHEN** el socio cambia la primera a calentamiento
- **THEN** se ve con la marca de calentamiento y las normales quedan numeradas 1 y 2

#### Scenario: RPE y después RIR
- **GIVEN** una serie con RPE 8
- **WHEN** el socio elige RIR 2
- **THEN** la serie queda con RIR 2 y sin RPE

#### Scenario: Agregar una serie
- **GIVEN** "Press de banca" con 3 series, la última con 40 kg × 10
- **WHEN** el socio toca "Agregar serie"
- **THEN** aparece una cuarta serie precargada con 40 y 10

### Requirement: Edición de ejercicios
Desde las opciones de un ejercicio el socio SHALL poder escribir una nota, reemplazarlo por otro, reordenar los ejercicios y quitarlo. Reemplazar SHALL conservar la posición y el descanso, y MUST dejar las series con los valores del ejercicio nuevo (sus valores de la última vez o vacías). El socio SHALL poder agregar ejercicios desde la biblioteca, y sin conexión SHALL ver los ejercicios guardados en el teléfono.

#### Scenario: Reemplazar un ejercicio
- **GIVEN** una sesión con "Press de banca" en segundo lugar y 3 series sin marcar
- **WHEN** el socio lo reemplaza por "Press con mancuernas"
- **THEN** "Press con mancuernas" queda en segundo lugar con 3 series precargadas con lo de su última vez

#### Scenario: Agregar un ejercicio sin conexión
- **GIVEN** un socio sin conexión que antes vio "Dominadas" en la biblioteca
- **WHEN** toca "Agregar ejercicio"
- **THEN** encuentra "Dominadas" entre los ejercicios guardados y lo suma a la sesión

### Requirement: Temporizador de descanso
Al marcar una serie de un ejercicio con descanso definido (por la rutina o por el socio en la sesión), la app SHALL arrancar ese descanso con una cuenta regresiva visible que se puede alargar o acortar de a 15 segundos y saltar. Un ejercicio sin descanso definido MUST NOT arrancar ninguno al marcar. Marcar otra serie MUST reemplazar el descanso en curso, y desmarcar la serie que lo inició MUST cancelarlo.

#### Scenario: Descanso al marcar
- **GIVEN** "Press de banca" con 120 segundos de descanso
- **WHEN** el socio marca una serie
- **THEN** ve la cuenta regresiva desde 2:00

#### Scenario: Ejercicio sin descanso
- **GIVEN** una sesión vacía con "Sentadilla" agregada, sin descanso definido
- **WHEN** el socio marca una serie
- **THEN** no arranca ningún descanso

### Requirement: Descanso en una superserie
En una superserie, el descanso SHALL arrancar al marcar la serie del último ejercicio del grupo, con el descanso de ese ejercicio; marcar las series de los otros ejercicios del grupo MUST NOT arrancarlo.

#### Scenario: Superserie
- **GIVEN** una superserie de "Curl de bíceps" y "Plancha", con descanso de 60 segundos en "Plancha"
- **WHEN** el socio marca una serie de "Curl de bíceps"
- **THEN** no arranca el descanso
- **AND** al marcar la serie de "Plancha" sí arranca

### Requirement: Descanso a mano
El botón de descanso del encabezado SHALL permitir elegir una duración, entre opciones rápidas o una a medida (de 5 segundos a 15 minutos), y arrancar con ella un descanso, que reemplaza al que esté en curso. Desde las opciones de un ejercicio el socio SHALL poder definir su descanso o dejarlo sin descanso.

#### Scenario: Elegir un descanso
- **WHEN** el socio toca el botón de descanso y elige 3 minutos
- **THEN** ve la cuenta regresiva desde 3:00

#### Scenario: Descanso a medida
- **WHEN** el socio toca el botón de descanso y escribe 1:45
- **THEN** ve la cuenta regresiva desde 1:45

#### Scenario: Definir el descanso de un ejercicio
- **GIVEN** "Sentadilla" sin descanso definido
- **WHEN** el socio le pone 2 minutos desde sus opciones y marca una serie
- **THEN** arranca un descanso de 2:00

### Requirement: Aviso al terminar el descanso
Al terminar el descanso, la app SHALL avisar con sonido y vibración, también con la app en segundo plano o cerrada, mediante una notificación local (RN-EN-04). Saltar, terminar o descartar la sesión MUST cancelar ese aviso. Si el socio no permite las notificaciones, la cuenta regresiva SHALL seguir funcionando con la app abierta y la app SHALL explicar una vez que en segundo plano no va a sonar.

#### Scenario: Descanso con la app en segundo plano
- **GIVEN** un descanso de 90 segundos en curso
- **WHEN** el socio bloquea el teléfono
- **THEN** a los 90 segundos recibe una notificación con sonido y vibración

#### Scenario: Saltar el descanso
- **GIVEN** un descanso en curso
- **WHEN** el socio toca "Saltar"
- **THEN** la cuenta regresiva desaparece y no llega ninguna notificación

### Requirement: Descartar la sesión
"Descartar entreno" SHALL pedir confirmación. Al confirmar, la sesión MUST borrarse del teléfono y nunca llegar al servidor (RN-EN-08), el descanso en curso MUST cancelarse y el socio SHALL volver a la pestaña de donde vino.

#### Scenario: Descartar con confirmación
- **GIVEN** una sesión en curso con 4 series marcadas
- **WHEN** el socio toca "Descartar entreno" y confirma
- **THEN** la sesión desaparece y la barra de sesión en curso ya no se ve

#### Scenario: Arrepentirse de descartar
- **WHEN** el socio toca "Descartar entreno" y cancela
- **THEN** la sesión sigue igual

### Requirement: Terminar la sesión
"Terminar" SHALL pedir confirmación, y si hay series sin marcar la confirmación SHALL decir cuántas. Las series sin marcar SHALL guardarse como no hechas: MUST NOT contar para el volumen ni para los récords. Una sesión sin ninguna serie marcada MUST NOT terminarse: la app SHALL ofrecer seguir o descartarla. Al terminar, el entrenamiento SHALL quedar guardado y pendiente de sincronizar, el descanso en curso MUST cancelarse y la app SHALL mostrar el resumen.

#### Scenario: Terminar con series sin marcar
- **GIVEN** una sesión con 10 series marcadas y 2 sin marcar
- **WHEN** el socio toca "Terminar"
- **THEN** la confirmación dice que quedan 2 series sin marcar
- **AND** al confirmar, el entrenamiento queda guardado con las 12 series, 2 de ellas como no hechas
- **AND** la app muestra el resumen del entrenamiento

#### Scenario: Terminar sin nada marcado
- **GIVEN** una sesión sin series marcadas
- **WHEN** el socio toca "Terminar"
- **THEN** la app no la termina y ofrece seguir entrenando o descartarla

#### Scenario: Terminar sin conexión
- **GIVEN** un socio sin conexión con 12 series marcadas
- **WHEN** termina la sesión
- **THEN** el entrenamiento queda pendiente de sincronizar
- **AND** se manda solo cuando vuelve la conexión

#### Scenario: Visibilidad al terminar
- **GIVEN** un socio con el consentimiento "compartir con el entrenador" vigente y la preferencia de visible por defecto activada
- **WHEN** termina la sesión
- **THEN** el entrenamiento queda guardado como visible para el entrenador

### Requirement: Cronómetro y bloqueo de pantalla
La sesión SHALL mostrar el tiempo transcurrido desde el inicio, calculado a partir de la hora de inicio guardada, de modo que sea correcto después de pasar a segundo plano o de un cierre. La sesión MUST NOT impedir que el teléfono apague la pantalla: se bloquea con el tiempo que cada persona tenga configurado, para no gastar batería en sesiones largas, y el fin del descanso se avisa con una notificación.

#### Scenario: El teléfono se bloquea durante la sesión
- **GIVEN** un socio con el bloqueo automático en 30 segundos y una sesión abierta
- **WHEN** pasa 30 segundos sin tocar el teléfono
- **THEN** la pantalla se apaga como en el resto de la app
- **AND** la sesión sigue en curso y el cronómetro es correcto al volver

#### Scenario: Volver después de un rato
- **GIVEN** una sesión que empezó hace 40 minutos
- **WHEN** el socio vuelve a abrir la app
- **THEN** el cronómetro muestra 40 minutos
