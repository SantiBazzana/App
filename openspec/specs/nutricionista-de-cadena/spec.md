# nutricionista-de-cadena Specification

## Purpose

Elección del nutricionista de la cadena por el socio, consentimiento y alcance del acceso mientras dura el vínculo.

## Requirements

### Requirement: El socio elige a su nutricionista
Un socio SHALL poder elegir como nutricionista a una persona con membresía activa de `nutricionista` que trabaje en al menos una de sus sedes habituales. Cada socio MUST tener como máximo un nutricionista vigente por cadena; elegir a otro termina el vínculo anterior. Elegir MUST exigir los consentimientos vigentes de registro nutricional y de compartir con el nutricionista, y la cadena activa.

#### Scenario: Elegir
- **GIVEN** una socia de Centro y una nutricionista que trabaja en Centro
- **WHEN** la elige y acepta compartir
- **THEN** la nutricionista la ve en su lista de socios

#### Scenario: Nutricionista de otra sede
- **WHEN** una socia que solo tiene la sede Centro intenta elegir a una nutricionista que solo trabaja en Norte
- **THEN** se rechaza con `NUTRICIONISTA_NO_DISPONIBLE`

#### Scenario: Cambiar de nutricionista
- **GIVEN** un socio con nutricionista
- **WHEN** elige a otro
- **THEN** el anterior deja de verlo en la consulta siguiente

### Requirement: Acceso verificado en cada pedido
El nutricionista SHALL leer o escribir datos de un socio solo si, en ese momento, el vínculo está vigente, los dos consentimientos siguen vigentes, ambas membresías están activas, comparten al menos una sede y, si el socio es menor, la autorización del tutor sigue vigente. Con la cadena suspendida MUST NO poder abrir la ficha ni escribir.

#### Scenario: Socio sin vínculo
- **WHEN** una nutricionista de Centro pide la ficha de un socio de Centro que no la eligió
- **THEN** recibe la misma respuesta que para un socio inexistente

#### Scenario: Otra cadena
- **WHEN** una nutricionista de "Cadena Sur" pide la ficha de un socio de "Cadena Norte"
- **THEN** recibe la misma respuesta que para un socio inexistente

#### Scenario: Sin sede en común
- **GIVEN** un socio que quitó la única sede que compartía con su nutricionista
- **WHEN** la nutricionista abre su ficha
- **THEN** no la ve

### Requirement: Qué ve el nutricionista
El nutricionista vinculado SHALL ver nombre, sedes en común, objetivo, metas vigentes y el registro de comidas y agua de los últimos 90 días, con totales por día. MUST NO ver email, teléfono, fecha de nacimiento, notas ni horas de las comidas, fotos, peso, medidas ni entrenamientos. SHALL saber si el socio es menor de 18.

#### Scenario: Comida con nota y foto
- **GIVEN** una comida del socio con nota y foto
- **WHEN** la nutricionista abre el diario
- **THEN** ve los alimentos y sus valores, sin la nota, la hora ni la foto

### Requirement: Fin del vínculo
El vínculo MUST terminar cuando el socio deja de compartir, retira cualquiera de los dos consentimientos, elige a otro nutricionista o se da de baja, cuando el tutor revoca la autorización y cuando el nutricionista pierde su rol. Un vínculo terminado MUST NO reactivarse: para volver, el socio elige de nuevo.

#### Scenario: Retira el consentimiento
- **WHEN** el socio retira «compartir con el nutricionista»
- **THEN** el vínculo termina y volver a otorgarlo no lo reactiva

#### Scenario: Nutricionista dada de baja
- **WHEN** la administradora quita a la nutricionista de su última sede
- **THEN** todos sus vínculos terminan

### Requirement: El gimnasio no ve el vínculo
Administradores de sede, Jefe de Administradores, entrenadores, otros nutricionistas y otros socios MUST NO poder leer vínculos, dietas ni el diario de un socio. El superadministrador tampoco.

#### Scenario: Jefe de la cadena
- **WHEN** el Jefe consulta vínculos o dietas de su cadena
- **THEN** no recibe ninguna fila

#### Scenario: Jefe que también es nutricionista
- **GIVEN** una persona Jefa y nutricionista en Centro
- **WHEN** abre Nutrición
- **THEN** ve solo a los socios que la eligieron

### Requirement: El socio sabe cuándo lo miraron
El socio SHALL ver en la app desde cuándo comparte y la última vez que su nutricionista abrió su ficha.

#### Scenario: Última apertura
- **GIVEN** una nutricionista que abrió la ficha hoy
- **WHEN** el socio mira «Mi nutricionista»
- **THEN** ve la fecha de hoy como última apertura
