# socios-en-riesgo Specification

## Purpose

Define cuándo un socio está en riesgo de abandono, qué muestra la lista del panel, quién la ve y quién cambia el umbral de días.

## Requirements

### Requirement: Quién está en riesgo
Un socio SHALL estar en riesgo cuando tiene la membresía activa y pasaron al menos N días, en la zona de la cadena, desde su último entrenamiento que cuenta o, si es posterior, desde su alta. N es el umbral de la cadena. El cálculo MUST reflejar los datos del momento en que se consulta.

#### Scenario: En el límite
- **GIVEN** un umbral de 10 días y hoy 12 de diciembre
- **WHEN** un socio entrenó por última vez el 2 de diciembre y otro el 3
- **THEN** el primero está en riesgo y el segundo no

#### Scenario: Socio recién sumado
- **GIVEN** un socio que se dio de alta hace 4 días y todavía no entrenó
- **WHEN** se calcula el riesgo con umbral 10
- **THEN** no está en riesgo

#### Scenario: Nunca entrenó
- **GIVEN** un socio que se dio de alta hace 20 días y nunca registró un entrenamiento
- **WHEN** se calcula el riesgo
- **THEN** está en riesgo, como "Sin entrenamientos en la app"

#### Scenario: Vuelve a entrenar
- **GIVEN** un socio en riesgo
- **WHEN** sincroniza un entrenamiento de hoy
- **THEN** la próxima vez que se abre la lista ya no está

#### Scenario: De baja
- **GIVEN** un socio dado de baja hace un mes
- **WHEN** se calcula el riesgo
- **THEN** no está en la lista

### Requirement: Lista de socios en riesgo
El panel SHALL mostrar al Jefe los socios en riesgo de la cadena y a cada admin de sede los de sus sedes, con nombre, email, sedes, fecha de alta, fecha del último entrenamiento y días sin entrenar. A cualquier otro rol MUST rechazarlo. La pantalla MUST aclarar que se basa en lo que los socios registran en la app.

#### Scenario: Admin de sede
- **GIVEN** un socio en riesgo de Centro y otro que solo tiene Norte
- **WHEN** la admin de Centro abre la lista
- **THEN** ve solo al de Centro

#### Scenario: Nadie en riesgo
- **GIVEN** que todos los socios activos entrenaron en los últimos 10 días
- **WHEN** el Jefe abre la lista
- **THEN** ve un mensaje que lo dice, sin tabla

#### Scenario: Otros roles
- **WHEN** un entrenador, un socio, el superadministrador o la Jefa de otra cadena piden la lista
- **THEN** la operación se rechaza con `SIN_PERMISO`

### Requirement: Orden y filtros de la lista de riesgo
La lista SHALL mostrar primero a los que dejaron de entrenar hace menos y al final a los que nunca entrenaron. SHALL poder filtrarse por sede y por tiempo sin entrenar (hasta 30 días, de 31 a 60, más de 60, sin entrenamientos), de a 50 por página y con el total.

#### Scenario: Orden
- **GIVEN** socios sin entrenar hace 12 y 45 días, y uno que nunca entrenó
- **WHEN** el Jefe abre la lista
- **THEN** los ve en ese orden

#### Scenario: Filtrar por tiempo
- **GIVEN** socios sin entrenar hace 12, 45 y 90 días
- **WHEN** el Jefe elige "De 31 a 60 días"
- **THEN** ve solo al de 45 días, y el total dice 1

### Requirement: Solo la fecha del último entrenamiento
De la actividad de un socio en riesgo, el gimnasio SHALL ver únicamente la fecha del último entrenamiento y los días que pasaron. La lista MUST NOT incluir la hora, el contenido del entrenamiento, medidas, fotos, ni nada de alimentación (RN-GI-04).

#### Scenario: Respuesta del servidor
- **WHEN** se consulta la lista de socios en riesgo
- **THEN** ninguna columna trae la hora, ejercicios, pesos, comidas, calorías, macros ni medidas

#### Scenario: Registró comidas ayer
- **GIVEN** un socio que no entrena hace 15 días y ayer registró comidas
- **WHEN** el Jefe abre la lista
- **THEN** lo ve en riesgo con la fecha de su último entrenamiento, sin ningún indicio de que usó Nutrición

### Requirement: Umbral de la cadena
Cada cadena SHALL tener un umbral de días sin entrenar, entero, de 5 a 60, con 10 por defecto. Solo el Jefe de Administradores SHALL poder cambiarlo desde la lista de riesgo, y el cambio MUST valer para toda la cadena y verse de inmediato. El admin de sede SHALL ver el valor sin poder cambiarlo.

#### Scenario: Cambiar el umbral
- **GIVEN** un socio que no entrena hace 12 días
- **WHEN** el Jefe cambia el umbral de 10 a 15
- **THEN** ese socio sale de la lista

#### Scenario: Valor fuera de rango
- **WHEN** el Jefe guarda 3
- **THEN** no cambia nada y ve "Poné un número de 5 a 60"

#### Scenario: Admin de sede por la API
- **WHEN** la admin de Centro intenta cambiar el umbral
- **THEN** la operación se rechaza con `SIN_PERMISO` y el valor no cambia

#### Scenario: Otra cadena
- **WHEN** el Jefe de "Cadena Norte" cambia su umbral
- **THEN** el de "Cadena Sur" no cambia
