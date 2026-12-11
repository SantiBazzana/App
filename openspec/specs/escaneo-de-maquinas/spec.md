# escaneo-de-maquinas Specification

## Purpose

Define qué pasa cuando el socio escanea con la app el QR de una máquina del gimnasio: qué ejercicios y último registro ve, cómo se tratan los códigos ajenos o inexistentes, el módulo apagado y la sede habitual que se suma al escanear.

## Requirements

### Requirement: Escanear el QR de una máquina
Con el módulo de máquinas encendido en la cadena de la app, la pestaña Entrenar SHALL ofrecer "Escanear máquina". La app MUST leer el código desde el QR, ya sea la URL `/m/<código>` o el código solo, y SHALL permitir escribirlo a mano si no hay cámara o permiso. Escanear necesita conexión: sin conexión, la app MUST avisarlo en lugar de fallar.

#### Scenario: Escanear un QR impreso
- **GIVEN** un socio de "Cadena Norte" en la sede Centro
- **WHEN** escanea el QR de "Banco plano 1"
- **THEN** la app abre la pantalla de "Banco plano 1" con la sede Centro y su ubicación

#### Scenario: Sin permiso de cámara
- **WHEN** el socio no da permiso de cámara
- **THEN** la app le ofrece escribir el código de 12 caracteres

#### Scenario: Sin conexión
- **WHEN** el socio escanea sin conexión
- **THEN** la app muestra "Necesitás conexión para escanear la máquina"

### Requirement: Ejercicios y último registro de la máquina
Al escanear, el sistema SHALL devolver los ejercicios no borrados de la máquina y, para cada uno, el último registro de la persona: la fecha y las series completadas que no son de calentamiento del entrenamiento más reciente, no borrado, en que lo hizo dentro de esa cadena. Si nunca lo registró, MUST indicarlo. La app SHALL ofrecer empezar un entrenamiento con los ejercicios de la máquina.

#### Scenario: Ejercicio ya registrado
- **GIVEN** un socio que hizo press banca el 8 de diciembre (80 kg × 8 y 80 kg × 7, más una serie de calentamiento) y antes el 1 de diciembre
- **WHEN** escanea "Banco plano 1"
- **THEN** en press banca ve "Última vez: 8 dic · 80 kg × 8, 80 kg × 7", sin la serie de calentamiento

#### Scenario: Ejercicio nunca registrado
- **WHEN** el socio escanea una máquina con un ejercicio que nunca hizo
- **THEN** ese ejercicio muestra "Todavía no lo registraste"

#### Scenario: Empezar con los ejercicios de la máquina
- **GIVEN** el socio sin una sesión en curso
- **WHEN** toca "Empezar con estos ejercicios" en "Banco plano 1"
- **THEN** empieza una sesión titulada "Banco plano 1" con los ejercicios de la máquina

#### Scenario: Ejercicio borrado
- **GIVEN** un ejercicio del gimnasio asociado a la máquina que el Jefe borró
- **WHEN** el socio escanea la máquina
- **THEN** ese ejercicio no aparece

### Requirement: Códigos de otra cadena o inexistentes
El sistema MUST responder "No encontramos esa máquina en tu gimnasio" cuando el código no existe, la máquina está borrada o pertenece a una cadena donde la persona no es miembro activo, con la misma respuesta en los tres casos.

#### Scenario: QR de otra cadena
- **WHEN** un socio de "Cadena Sur" escanea el QR de "Banco plano 1" de "Cadena Norte"
- **THEN** ve "No encontramos esa máquina en tu gimnasio" y no recibe datos de la máquina

#### Scenario: Código inventado
- **WHEN** un socio escribe un código que no existe
- **THEN** ve el mismo mensaje

### Requirement: Escaneo con el módulo apagado
Con el módulo de máquinas apagado en la cadena, la app MUST NOT ofrecer "Escanear máquina", y el sistema MUST responder que el módulo no está habilitado si se intenta escanear igual.

#### Scenario: Módulo apagado
- **GIVEN** "Cadena Sur" con el módulo apagado
- **WHEN** un socio de "Cadena Sur" abre Entrenar
- **THEN** no ve "Escanear máquina"

#### Scenario: Llamada directa con el módulo apagado
- **GIVEN** "Cadena Norte" con el módulo apagado
- **WHEN** un socio de "Cadena Norte" escanea el código de "Banco plano 1"
- **THEN** el sistema responde que el módulo no está habilitado

### Requirement: Sede habitual al escanear
Al escanear una máquina, el sistema SHALL sumar su sede a las sedes habituales de quien tiene rol socio en la cadena, con el origen "máquina", si todavía no la tenía (RN-TE-08). Para quien solo tiene roles de staff, MUST NOT sumar ninguna sede.

#### Scenario: Socio en una sede nueva
- **GIVEN** un socio de "Cadena Norte" cuya sede habitual es solo Norte
- **WHEN** escanea una máquina de la sede Centro
- **THEN** Centro queda entre sus sedes habituales con origen "máquina"

#### Scenario: Escanear dos veces
- **WHEN** el mismo socio vuelve a escanear una máquina de Centro
- **THEN** Centro no se duplica

#### Scenario: Entrenadora escanea
- **WHEN** la entrenadora de la sede Norte escanea una máquina de Centro
- **THEN** no se le suma ninguna sede
