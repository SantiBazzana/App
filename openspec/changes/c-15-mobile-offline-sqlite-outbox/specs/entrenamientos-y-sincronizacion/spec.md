## ADDED Requirements

### Requirement: Últimas series por ejercicio
El sistema SHALL devolver al socio, para cada ejercicio que entrenó en una cadena, las series de la última sesión terminada y no borrada que lo incluyó, ordenadas y renumeradas desde 1. MUST incluir solo las series completadas, sin las de calentamiento ni las borradas, y solo los entrenamientos propios de la cadena pedida. Un entrenamiento en curso MUST NOT contar. Un usuario anónimo MUST NOT poder consultarlas.

#### Scenario: La sesión más reciente
- **GIVEN** un socio de "Cadena Norte" con "Press de banca" a 75 kg × 5 hace 3 días y a 80 kg × 5 ayer
- **WHEN** consulta sus últimas series por ejercicio en "Cadena Norte"
- **THEN** "Press de banca" trae la sesión de ayer, con 80 kg × 5

#### Scenario: Sin calentamientos ni entrenamientos borrados
- **GIVEN** un socio cuya última sesión de "Sentadilla" está borrada, y la anterior tiene un calentamiento y dos series normales
- **WHEN** consulta sus últimas series
- **THEN** "Sentadilla" trae la sesión anterior, solo con las dos series normales

#### Scenario: Solo lo propio y de la cadena pedida
- **GIVEN** un socio con entrenamientos en "Cadena Norte" y otro socio con entrenamientos en la misma cadena
- **WHEN** el primero consulta sus últimas series en "Cadena Norte"
- **THEN** recibe solo las suyas

#### Scenario: Anónimo
- **WHEN** un usuario sin sesión consulta las últimas series
- **THEN** el sistema lo rechaza
