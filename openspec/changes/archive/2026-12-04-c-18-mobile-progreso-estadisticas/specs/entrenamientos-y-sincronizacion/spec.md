## ADDED Requirements

### Requirement: Lista de entrenamientos propios para el progreso
El servidor SHALL devolver al socio sus entrenamientos terminados y no borrados en una cadena, con inicio, fin, duración, volumen, repeticiones, series que cuentan y series que cuentan por ejercicio. MUST devolver solo datos del socio autenticado en la cadena pedida y MUST rechazar el pedido sin sesión iniciada.

#### Scenario: Solo lo propio
- **GIVEN** dos socios de la misma cadena con entrenamientos
- **WHEN** el primero pide su lista
- **THEN** recibe solo sus entrenamientos

#### Scenario: Otra cadena
- **GIVEN** un socio con entrenamientos en dos cadenas
- **WHEN** pide su lista de la cadena A
- **THEN** no recibe los entrenamientos de la cadena B

#### Scenario: Borrados y en curso
- **GIVEN** un entrenamiento borrado y otro en curso
- **WHEN** el socio pide su lista
- **THEN** ninguno de los dos aparece

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión iniciada pide la lista
- **THEN** el servidor lo rechaza

### Requirement: Series propias de un ejercicio
El servidor SHALL devolver al socio, para un ejercicio, las series que cuentan de cada sesión terminada y no borrada que lo incluyó, con el tipo de ejercicio y el peso corporal registrado en esa sesión. MUST NOT incluir series borradas, no completadas ni de calentamiento, y MUST devolver solo datos del socio autenticado en la cadena pedida.

#### Scenario: Series de un ejercicio
- **GIVEN** una sesión de press de banca con una serie de calentamiento, dos completadas y una sin marcar
- **WHEN** el socio pide las series de press de banca
- **THEN** recibe esa sesión con las dos series completadas

#### Scenario: Series de otro socio
- **GIVEN** otro socio de la misma cadena que entrenó press de banca
- **WHEN** el primero pide las series de press de banca
- **THEN** no recibe las sesiones del otro socio
