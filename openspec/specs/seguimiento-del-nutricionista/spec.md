# seguimiento-del-nutricionista Specification

## Purpose

Datos que el socio comparte uno por uno con su nutricionista y lo que este puede ver y habilitar en la ficha.

## Requirements

### Requirement: Secciones opcionales, una por una
Además de comidas, agua y metas, el socio SHALL poder compartir con su nutricionista, cada una por separado: fotos de sus platos, peso, medidas y fotos de progreso. Todas MUST empezar apagadas al elegir nutricionista y al cambiar de nutricionista. Medidas y fotos de progreso MUST exigir el consentimiento `medidas_corporales` vigente. Fotos de progreso MUST NO ofrecerse ni guardarse para un menor de 18 (`SECCIONES_INVALIDAS`).

#### Scenario: Elegir nutricionista
- **WHEN** un socio elige nutricionista
- **THEN** comparte solo comidas, agua y metas, y la app le ofrece sumar más

#### Scenario: Menor con fotos de progreso
- **WHEN** un socio de 16 intenta compartir fotos de progreso
- **THEN** se rechaza con `SECCIONES_INVALIDAS`

#### Scenario: Medidas sin consentimiento
- **GIVEN** un socio sin el consentimiento de medidas corporales
- **WHEN** abre «Qué le compartís»
- **THEN** medidas y fotos de progreso aparecen apagadas, con el aviso de que primero tiene que activar medidas

### Requirement: Cambiar lo que comparte
El socio SHALL poder prender y apagar cada sección en «Mi nutricionista» cuando quiera. Apagarla MUST regir en la siguiente consulta del nutricionista. Retirar `medidas_corporales` MUST dejar de mostrar medidas y fotos de progreso sin cambiar lo elegido. Cada cambio MUST guardar la fecha.

#### Scenario: Apaga el peso
- **GIVEN** un nutricionista con la ficha abierta
- **WHEN** el socio apaga «Peso» y el nutricionista recarga
- **THEN** ya no ve el peso

### Requirement: Qué ve el nutricionista de cada sección
Con cada sección prendida, la ficha SHALL mostrar en el mismo rango de hasta 90 días las fotos de los platos dentro del diario, el peso por fecha con gráfico (de la medición del día o, si no hay, del último entrenamiento del día), las medidas sin notas y las fotos de progreso con fecha y pose. Las fotos MUST servirse con direcciones firmadas de 10 minutos. Una sección apagada MUST NO mostrarse ni poder pedirse a la base.

#### Scenario: Peso de una medición y de un entrenamiento
- **GIVEN** una medición de 64,5 kg el lunes y un entrenamiento con 65 kg el lunes y otro con 64,8 kg el miércoles
- **WHEN** el nutricionista mira el peso
- **THEN** ve 64,5 kg el lunes y 64,8 kg el miércoles

#### Scenario: Sección apagada
- **GIVEN** un socio que no comparte medidas
- **WHEN** el nutricionista abre la ficha
- **THEN** ve «No te comparte medidas» y la respuesta de la base no trae medidas

### Requirement: Nada de esto para el gimnasio
Administradores, Jefe de Administradores, entrenadores, otros nutricionistas y el superadministrador MUST NO poder leer qué secciones comparte un socio ni sus datos.

#### Scenario: Entrenador del socio
- **WHEN** el entrenador consulta las fotos de progreso de su socio
- **THEN** no recibe ninguna fila

### Requirement: Habilitar «bajar grasa» a un menor
El nutricionista vinculado a un socio menor de 18 con la autorización del tutor vigente SHALL poder habilitar o quitar el objetivo «bajar grasa» desde la ficha, confirmando una declaración de que lo evaluó. MUST registrarse quién y cuándo. La habilitación MUST perderse cuando el vínculo termina o deja de valer, y MUST NO poder hacerla un tutor ni otra persona del gimnasio. Habilitar a un mayor MUST rechazarse con `NO_ES_MENOR`. El socio SHALL recibir un aviso sin contenido.

#### Scenario: Habilita
- **GIVEN** un socio de 16 con tutor autorizado que eligió a Lucía
- **WHEN** Lucía confirma «Habilitar bajar grasa»
- **THEN** queda registrado con su nombre y la fecha, y el socio recibe «Tu nutricionista cambió tus objetivos»

#### Scenario: Deja de compartir
- **GIVEN** un menor con «bajar grasa» habilitado por su nutricionista
- **WHEN** deja de compartir
- **THEN** la habilitación se pierde
