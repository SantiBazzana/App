# logros Specification

## Purpose

Define los logros que el socio gana por sus hitos de entrenamiento: cuáles son, cuándo los otorga el servidor, quién los ve y cómo se celebran.

## ADDED Requirements

### Requirement: Catálogo de logros
El sistema SHALL tener un catálogo de logros común a todas las cadenas: primer entrenamiento; 10, 50, 100 y 250 entrenamientos; récord nuevo; 4, 12 y 26 semanas seguidas; y desafío cumplido. Nadie del gimnasio ni de los socios SHALL poder modificarlo.

#### Scenario: Catálogo igual en todas las cadenas
- **WHEN** un socio de "Cadena Norte" y otro de "Cadena Sur" abren Logros
- **THEN** los dos ven los mismos 10 logros

### Requirement: Otorgamiento automático
El servidor SHALL otorgar los logros al sincronizar un entrenamiento, sin que el socio los pida, y MUST NO aceptar que la app los otorgue. Cuenta un entrenamiento terminado, no borrado y con al menos una serie completada que no sea de calentamiento. Las semanas SHALL contarse de lunes a domingo en la hora de la cadena. Cada logro SHALL ganarse una sola vez por persona y cadena.

#### Scenario: Primer entrenamiento
- **WHEN** un socio sincroniza su primer entrenamiento con una serie completada
- **THEN** gana "Primer entrenamiento"

#### Scenario: Reintento de sincronización
- **GIVEN** un entrenamiento ya sincronizado que otorgó un logro
- **WHEN** el teléfono lo reenvía
- **THEN** el logro no se duplica y la respuesta vuelve a informarlo

#### Scenario: Socia de dos cadenas
- **GIVEN** una socia que ganó "Primer entrenamiento" en "Cadena Norte"
- **WHEN** abre Logros en la app de "Cadena Sur", donde nunca entrenó
- **THEN** no lo ve ganado

### Requirement: Logro de récord nuevo
"Récord nuevo" SHALL otorgarse cuando el socio supera una marca propia anterior en un ejercicio. La primera vez que hace un ejercicio MUST NO otorgarlo, porque no hay una marca que superar.

#### Scenario: Primera vez en un ejercicio
- **WHEN** un socio hace por primera vez "Press de banca"
- **THEN** no gana "Récord nuevo"

#### Scenario: Supera su marca
- **GIVEN** un socio cuyo mejor peso en "Press de banca" es 75 kg, de un entrenamiento anterior
- **WHEN** sincroniza una serie de 80 kg × 5
- **THEN** gana "Récord nuevo"

### Requirement: Logro de desafío cumplido
"Desafío cumplido" SHALL otorgarse la primera vez que el socio llega al objetivo de un desafío en el que participa, también si llega al sumarse porque ya había entrenado lo suficiente.

#### Scenario: Llega al objetivo
- **GIVEN** un participante con 15 de 16 días
- **WHEN** sincroniza un entrenamiento de un día nuevo del desafío
- **THEN** gana "Desafío cumplido"

### Requirement: Un logro ganado no se pierde
Un logro ganado MUST conservarse aunque después se borre el entrenamiento, se corte la racha, se borre el desafío o el socio salga de él.

#### Scenario: Entrenamiento borrado
- **GIVEN** un socio que ganó "10 entrenamientos"
- **WHEN** borra uno y queda con 9
- **THEN** sigue teniendo el logro

### Requirement: Historial anterior
Los socios con entrenamientos registrados antes de que existieran los logros SHALL recibir los que ya les corresponden.

#### Scenario: Socio con 60 entrenamientos
- **GIVEN** un socio con 60 entrenamientos registrados antes de este cambio
- **WHEN** abre Logros por primera vez
- **THEN** ve ganados "Primer entrenamiento", "10 entrenamientos" y "50 entrenamientos"

### Requirement: Logros privados
Los logros de un socio SHALL verlos solo él. Ni el staff de la cadena, ni otros socios, ni el superadmin MUST poder leerlos.

#### Scenario: Staff
- **WHEN** un entrenador, un admin o el Jefe consulta los logros de un socio
- **THEN** no recibe nada, aunque el socio comparta sus entrenamientos

### Requirement: Pantalla Logros
La pantalla Logros, a la que se llega desde Perfil, SHALL mostrar los ganados con su fecha y los que faltan con su avance. Sin conexión SHALL mostrar lo último descargado, con un aviso.

#### Scenario: Avance hacia el siguiente
- **GIVEN** un socio con 37 entrenamientos
- **WHEN** abre Logros
- **THEN** ve "10 entrenamientos" ganado y "50 entrenamientos" con 37 de 50

### Requirement: Celebración de logros
Cuando la sincronización de un entrenamiento recién terminado otorga logros, el resumen SHALL mostrarlos junto a los récords, con una animación breve que MUST respetar "reducir movimiento". Los logros que el socio todavía no vio SHALL anunciarse en Inicio con una tarjeta, hasta que los vea en el resumen o en la pantalla Logros.

#### Scenario: Con conexión
- **WHEN** un socio termina con conexión su entrenamiento número 50
- **THEN** el resumen muestra "50 entrenamientos" como logro nuevo
- **AND** Inicio no vuelve a anunciarlo

#### Scenario: Sincronizado más tarde
- **GIVEN** un socio que terminó sin conexión y cerró el resumen
- **WHEN** el entrenamiento se sincroniza y otorga un logro
- **THEN** Inicio muestra la tarjeta del logro nuevo hasta que abre Logros
