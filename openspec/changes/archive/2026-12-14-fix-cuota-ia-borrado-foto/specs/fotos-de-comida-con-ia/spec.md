## MODIFIED Requirements

### Requirement: Cuota diaria de análisis
Cada socio SHALL poder pedir hasta 3 análisis por día en cada cadena con IA encendida. El día MUST ser el de la zona horaria de la cadena, calculado por el servidor. La reserva MUST ser atómica: pedidos simultáneos no pueden superar el tope. Un análisis que terminó en `error` MUST NO contar; los reintentos de un mismo análisis MUST NO consumir cuota; pedir de nuevo el análisis de una foto que ya tiene uno vigente MUST devolver ese mismo análisis. Un lugar consumido MUST seguir contando aunque después se borre la foto o su análisis, sea por el titular o por la limpieza diaria.

#### Scenario: Cuarto análisis del día
- **GIVEN** un socio con 3 análisis reservados hoy en su cadena
- **WHEN** pide un cuarto
- **THEN** se rechaza con `CUOTA_AGOTADA`

#### Scenario: Pedidos simultáneos
- **GIVEN** un socio con 2 análisis hoy
- **WHEN** llegan dos pedidos al mismo tiempo
- **THEN** se reserva uno solo y el otro recibe `CUOTA_AGOTADA`

#### Scenario: Un error devuelve el lugar
- **GIVEN** un socio con 3 análisis hoy, uno de ellos terminado en `error`
- **WHEN** pide otro
- **THEN** se reserva

#### Scenario: Cambio de día de la cadena
- **GIVEN** una cadena en `America/Argentina/Buenos_Aires` y un socio que agotó la cuota a las 23:50 de ese huso
- **WHEN** pide un análisis a las 00:10 del día siguiente en ese huso
- **THEN** se reserva

#### Scenario: Otra cadena
- **GIVEN** una persona socia de dos cadenas con IA que agotó la cuota en una
- **WHEN** pide un análisis en la otra
- **THEN** se reserva

#### Scenario: Cuota visible
- **WHEN** el socio consulta su cuota del día
- **THEN** ve el tope, cuántos usó y cuántos le quedan; con la IA apagada o sin consentimiento ve que no tiene análisis disponibles

#### Scenario: Borrar una foto no devuelve el lugar
- **GIVEN** un socio con 3 análisis hoy
- **WHEN** borra una de esas fotos y pide analizar otra
- **THEN** sigue viendo 3 usados y se rechaza con `CUOTA_AGOTADA`

#### Scenario: La limpieza diaria no devuelve el lugar
- **GIVEN** un análisis hecho hoy sobre una foto que nunca se confirmó
- **WHEN** la limpieza diaria borra la foto
- **THEN** ese análisis sigue contando para la cuota de hoy
