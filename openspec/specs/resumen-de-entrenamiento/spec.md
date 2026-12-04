# resumen-de-entrenamiento Specification

## Purpose

Muestra al socio lo que logró al terminar una sesión (duración, volumen, series, récords nuevos y músculos trabajados) y le deja ponerle título, foto y decidir si su entrenador lo ve.

## Requirements

### Requirement: Resumen al terminar
Al terminar una sesión, la app SHALL mostrar un resumen del entrenamiento recién guardado con la duración, el volumen, la cantidad de series hechas, los récords nuevos y los músculos trabajados. El resumen MUST verse también sin conexión, con los datos guardados en el teléfono.

#### Scenario: Resumen de una sesión con conexión
- **GIVEN** un socio que hizo 12 series en 52 minutos
- **WHEN** termina la sesión
- **THEN** ve un resumen con "52 min", el volumen total, "12 series", los récords nuevos y los músculos trabajados

#### Scenario: Resumen sin conexión
- **GIVEN** un socio sin conexión
- **WHEN** termina la sesión
- **THEN** ve el resumen con la duración, el volumen, las series y los músculos trabajados

### Requirement: Qué cuenta en el resumen
El volumen y la cantidad de series del resumen SHALL contar solo las series marcadas como hechas que no son de calentamiento, con las mismas reglas que el resto de las métricas (RN-EN-05, RN-EN-07). El volumen MUST mostrarse en la unidad de peso del socio.

#### Scenario: Calentamiento y series sin marcar
- **GIVEN** una sesión con 2 series de calentamiento de 40 kg × 10, 3 series normales de 80 kg × 8 y 1 serie sin marcar de 80 kg × 8
- **WHEN** el socio ve el resumen
- **THEN** el volumen es 1.920 kg
- **AND** dice "3 series"

#### Scenario: Series con peso corporal sin peso registrado
- **GIVEN** un socio sin peso corporal registrado y una sesión con 3 series de dominadas y 3 de press de banca
- **WHEN** ve el resumen
- **THEN** el volumen suma solo el press de banca
- **AND** el resumen aclara que las series con peso corporal no suman volumen hasta que registre su peso

#### Scenario: Volumen en libras
- **GIVEN** un socio que eligió libras y un volumen guardado de 1.920 kg
- **WHEN** ve el resumen
- **THEN** el volumen se muestra en lb, convertido para mostrar, sin cambiar lo guardado

### Requirement: Músculos trabajados
El resumen SHALL mostrar los músculos trabajados, ordenados por series que cuentan. Cada serie suma una al músculo principal del ejercicio y media a cada músculo secundario, igual que la distribución por músculo (C-04).

#### Scenario: Músculo principal y secundario
- **GIVEN** 3 series de press de banca (principal pecho, secundario tríceps)
- **WHEN** el socio ve el resumen
- **THEN** pecho aparece primero con 3 series y tríceps después con 1,5

### Requirement: Récords nuevos confirmados por el servidor
Los récords nuevos del resumen SHALL ser los que confirma el servidor al sincronizar el entrenamiento (RN-PR-02). Las series de calentamiento y las no marcadas MUST NOT generar récords. Mientras el entrenamiento no se sincronizó, el resumen SHALL decir que los récords se calculan al sincronizar.

#### Scenario: Récord confirmado
- **GIVEN** un socio con conexión cuyo mejor peso en sentadilla era 100 kg
- **WHEN** termina una sesión con una serie normal de 105 kg × 5 en sentadilla
- **THEN** el resumen muestra el récord nuevo de peso en sentadilla con 105 kg

#### Scenario: Calentamiento más pesado que el récord
- **GIVEN** un socio cuyo mejor peso en sentadilla era 100 kg
- **WHEN** termina una sesión con una serie de calentamiento de 110 kg
- **THEN** el resumen no muestra un récord de sentadilla

#### Scenario: Récords sin conexión
- **GIVEN** un socio sin conexión
- **WHEN** termina la sesión
- **THEN** el resumen dice que los récords se calculan al sincronizar
- **AND** al volver la conexión y sincronizar, el resumen abierto muestra los récords nuevos

### Requirement: Celebración de récords
Cuando el resumen muestra al menos un récord nuevo, la app SHALL celebrarlo con una animación breve y una vibración leve. Con "reducir movimiento" activado en el teléfono, la animación MUST reemplazarse por un cambio sin movimiento.

#### Scenario: Celebración
- **WHEN** el resumen muestra 2 récords nuevos
- **THEN** la app los celebra una sola vez con una animación breve

#### Scenario: Reducir movimiento
- **GIVEN** un teléfono con "reducir movimiento" activado
- **WHEN** el resumen muestra un récord nuevo
- **THEN** el récord se destaca sin animación de movimiento

### Requirement: Título y foto del entrenamiento
En el resumen el socio SHALL poder cambiar el título del entrenamiento (hasta 120 caracteres, el máximo del entrenamiento) y agregar, cambiar o quitar una foto, desde la galería o la cámara. Los cambios MUST guardarse en el teléfono al instante y sincronizarse como el resto del entrenamiento. La foto se sube cuando haya conexión.

#### Scenario: Cambiar el título
- **WHEN** el socio cambia el título a "Piernas pesado" y sale del resumen
- **THEN** el entrenamiento queda con ese título en el teléfono y en el servidor al sincronizar

#### Scenario: Foto sin conexión
- **GIVEN** un socio sin conexión
- **WHEN** agrega una foto en el resumen
- **THEN** la foto se ve en el resumen
- **AND** se sube a su carpeta cuando vuelve la conexión

### Requirement: Visibilidad para el entrenador
El resumen SHALL tener un control "Visible para mi entrenador". Su valor inicial MUST ser la preferencia del socio si tiene vigente el consentimiento "compartir con el entrenador", y "privado" en cualquier otro caso (RN-EN-10). Sin ese consentimiento, el control MUST NOT poder activarse: la app SHALL explicar por qué y ofrecer ir a Privacidad.

#### Scenario: Privado por defecto
- **GIVEN** un socio con el consentimiento vigente y sin la preferencia de visible por defecto
- **WHEN** ve el resumen
- **THEN** el control dice privado

#### Scenario: Visible por la preferencia
- **GIVEN** un socio con el consentimiento vigente y la preferencia de visible por defecto activada
- **WHEN** ve el resumen
- **THEN** el control dice visible para su entrenador

#### Scenario: Sin consentimiento
- **GIVEN** un socio sin el consentimiento "compartir con el entrenador"
- **WHEN** intenta activar la visibilidad en el resumen
- **THEN** la app no la activa, explica que hace falta compartir sus entrenamientos con el entrenador y ofrece ir a Privacidad

#### Scenario: Cambiar la visibilidad
- **GIVEN** un socio con el consentimiento vigente
- **WHEN** activa "Visible para mi entrenador" en el resumen
- **THEN** el entrenamiento queda visible para el entrenador al sincronizar

### Requirement: Salir del resumen
El resumen SHALL cerrarse con "Listo", que lleva al socio a la pestaña de donde empezó la sesión. Si sale del resumen de cualquier otra forma, el entrenamiento MUST quedar guardado igual, con los cambios que haya hecho.

#### Scenario: Listo
- **GIVEN** un socio que empezó la sesión desde Entrenamiento
- **WHEN** toca "Listo" en el resumen
- **THEN** vuelve a la pestaña Entrenamiento y la barra de sesión en curso ya no se ve

#### Scenario: Cerrar la app en el resumen
- **GIVEN** un socio que cambió el título en el resumen
- **WHEN** cierra la app sin tocar "Listo"
- **THEN** el entrenamiento queda guardado con el título nuevo
