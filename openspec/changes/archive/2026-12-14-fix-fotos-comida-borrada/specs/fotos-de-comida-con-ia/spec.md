## ADDED Requirements

### Requirement: Fotos de comidas borradas

Una foto vinculada a una comida borrada SHALL eliminarse, con su archivo y sus análisis, en la limpieza diaria, una vez pasadas 24 horas desde el borrado de la comida. Las fotos de comidas no borradas MUST NOT eliminarse. Esta limpieza MUST NOT reducir la cuota consumida ni el gasto de IA.

#### Scenario: Comida que se queda sin ítems

- **GIVEN** una comida con foto cuyo último ítem el socio borró hace 25 horas
- **WHEN** corre la limpieza diaria
- **THEN** la foto, su archivo y su análisis ya no existen

#### Scenario: Comida marcada como borrada

- **GIVEN** una comida con foto marcada como borrada hace 25 horas
- **WHEN** corre la limpieza diaria
- **THEN** la foto, su archivo y su análisis ya no existen

#### Scenario: Comida recién borrada

- **GIVEN** una comida con foto borrada hace menos de 24 horas
- **WHEN** corre la limpieza diaria
- **THEN** la foto queda

#### Scenario: Comida vigente

- **GIVEN** una comida no borrada, con foto, a la que se le borró uno de varios ítems
- **WHEN** corre la limpieza diaria
- **THEN** la foto queda

#### Scenario: Foto que ya estaba retenida

- **GIVEN** una comida con foto borrada antes de este cambio, hace más de 24 horas
- **WHEN** corre la limpieza diaria
- **THEN** la foto, su archivo y su análisis ya no existen

#### Scenario: Cuota y gasto

- **GIVEN** una foto analizada hoy cuya comida se borró hace más de 24 horas
- **WHEN** corre la limpieza diaria
- **THEN** la cuota consumida y el gasto de la cadena no cambian
