# maquinas-de-la-sede Specification

## Purpose

Define el inventario opcional de máquinas de cada sede: quién lo ve y lo gestiona, el código QR único de cada máquina y qué ejercicios se pueden asociar, siempre condicionado al módulo de máquinas de la cadena.

## Requirements

### Requirement: Máquinas por sede
Cada máquina SHALL pertenecer a una sede de una cadena y tener nombre, ubicación dentro de la sede y foto opcionales. El sistema MUST rechazar una máquina cuya sede sea de otra cadena.

#### Scenario: Sede de otra cadena
- **WHEN** se intenta guardar una máquina de "Cadena Norte" en una sede de "Cadena Sur"
- **THEN** el sistema lo rechaza

### Requirement: Código QR único
Cada máquina SHALL recibir al crearse un código QR único, generado por el sistema y difícil de adivinar. Nadie MUST poder elegirlo ni cambiarlo.

#### Scenario: Código generado
- **WHEN** un administrador crea una máquina
- **THEN** la máquina queda con un código QR distinto del de cualquier otra máquina

#### Scenario: Cambiar el código
- **WHEN** un administrador intenta cambiar el código QR de una máquina
- **THEN** el sistema lo rechaza

### Requirement: Quién ve las máquinas
Los miembros activos de una cadena SHALL poder leer las máquinas de esa cadena y sus ejercicios solo mientras la cadena tenga el módulo de máquinas encendido. El superadministrador SHALL poder leerlas siempre. Nadie de otra cadena MUST poder verlas. Apagar el módulo MUST NOT borrar las máquinas: al encenderlo de nuevo vuelven con los mismos códigos.

#### Scenario: Socio de otra cadena
- **WHEN** un socio de "Cadena Sur" consulta las máquinas
- **THEN** no ve las de "Cadena Norte"

#### Scenario: Módulo apagado con máquinas cargadas
- **GIVEN** "Cadena Norte" con la máquina "Banco plano 1"
- **WHEN** la plataforma apaga el módulo y un socio de "Cadena Norte" consulta las máquinas
- **THEN** no ve ninguna, y el superadministrador sigue viendo "Banco plano 1"

#### Scenario: Volver a encender el módulo
- **GIVEN** "Cadena Norte" con el módulo apagado y la máquina "Banco plano 1"
- **WHEN** la plataforma lo enciende
- **THEN** los socios vuelven a ver "Banco plano 1" con el mismo código QR

### Requirement: Quién gestiona las máquinas
El Jefe de Administradores SHALL poder crear, editar y borrar máquinas en todas las sedes de su cadena, y un administrador de sede solo en sus sedes. Socios, entrenadores y profesionales MUST NOT poder gestionarlas. Borrar una máquina SHALL marcarla como borrada sin eliminarla.

#### Scenario: Admin de otra sede
- **GIVEN** un administrador de la sede "Centro" de "Cadena Norte"
- **WHEN** intenta crear una máquina en la sede "Norte"
- **THEN** el sistema lo rechaza

#### Scenario: Jefe en cualquier sede
- **WHEN** el Jefe de Administradores de "Cadena Norte" crea una máquina en la sede "Norte"
- **THEN** la máquina queda creada

#### Scenario: Entrenador intenta crear una máquina
- **WHEN** un entrenador intenta crear una máquina en su sede
- **THEN** el sistema lo rechaza

### Requirement: Módulo de máquinas apagado
Con el módulo de máquinas apagado en la cadena (es lo predeterminado), el sistema MUST rechazar que sus administradores creen, editen o borren máquinas y sus ejercicios. Las máquinas que ya existían no se borran.

#### Scenario: Módulo apagado
- **GIVEN** "Cadena Sur" con el módulo de máquinas apagado
- **WHEN** su Jefe de Administradores intenta crear una máquina
- **THEN** el sistema lo rechaza

### Requirement: Cadena suspendida
Cuando la cadena está suspendida, el sistema MUST rechazar que sus miembros creen, editen o borren máquinas y sus ejercicios, y SHALL seguir permitiendo leerlos.

#### Scenario: Cadena suspendida con el módulo encendido
- **GIVEN** "Cadena Norte" suspendida y con el módulo de máquinas encendido
- **WHEN** su Jefe de Administradores intenta crear una máquina
- **THEN** el sistema lo rechaza

### Requirement: Ejercicios de una máquina
Quien gestiona una máquina SHALL poder asociarle y quitarle ejercicios globales o del gimnasio de la misma cadena. El sistema MUST rechazar asociar un ejercicio personal, uno de otra cadena o uno borrado, y MUST rechazar la misma asociación dos veces.

#### Scenario: Asociar un ejercicio global
- **WHEN** el Jefe de Administradores de "Cadena Norte" asocia "Press de banca" a la máquina "Banco plano 1"
- **THEN** la máquina queda con ese ejercicio

#### Scenario: Asociar un ejercicio personal
- **WHEN** un administrador intenta asociar a una máquina el ejercicio personal de un socio
- **THEN** el sistema lo rechaza

#### Scenario: Asociar un ejercicio de otra cadena
- **WHEN** un administrador de "Cadena Norte" intenta asociar un ejercicio del gimnasio de "Cadena Sur"
- **THEN** el sistema lo rechaza
