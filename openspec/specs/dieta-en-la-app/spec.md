# dieta-en-la-app Specification

## Purpose

Cómo ve el socio en la app la dieta que le publicó su nutricionista de la cadena, también sin conexión.

## Requirements

### Requirement: Elegir nutricionista desde la app
Nutrición SHALL ofrecer «Elegí tu nutricionista» solo si hay al menos uno disponible en las sedes del socio y todavía no eligió. La pantalla SHALL listar nombre y sedes en común, y antes de confirmar MUST mostrar qué va a ver, qué no va a ver y que puede dejar de compartir cuando quiera.

#### Scenario: Cadena sin nutricionistas
- **GIVEN** una cadena sin nutricionistas en las sedes del socio
- **WHEN** abre Nutrición
- **THEN** no ve la invitación a elegir

#### Scenario: Menor sin autorización
- **GIVEN** un socio menor sin autorización del tutor
- **WHEN** abre Nutrición
- **THEN** ve el bloqueo de siempre y no puede elegir

### Requirement: Dieta de hoy en Nutrición
Con una dieta publicada, Nutrición SHALL mostrar una tarjeta con la comida que sigue hoy según la hora y el acceso a la dieta completa.

#### Scenario: A la mañana
- **GIVEN** una dieta publicada con desayuno y almuerzo los lunes
- **WHEN** el socio abre Nutrición un lunes a las 8
- **THEN** la tarjeta muestra el desayuno del lunes

### Requirement: Ver la dieta por día
La pantalla Mi dieta SHALL abrir en el día de hoy, dejar cambiar entre los siete días y mostrar indicaciones, comidas con cantidades y aclaraciones, totales por comida y por día, y quién la armó y cuándo.

#### Scenario: Día sin comidas
- **GIVEN** una dieta sin nada cargado el domingo
- **WHEN** el socio elige domingo
- **THEN** ve que su nutricionista no cargó comidas para ese día

#### Scenario: Sin conexión
- **GIVEN** un socio que ya abrió su dieta en este teléfono
- **WHEN** la abre sin conexión
- **THEN** ve la última versión descargada y cuándo se actualizó

### Requirement: Mi nutricionista
El socio SHALL ver quién es su nutricionista, qué le comparte, desde cuándo y la última apertura, y poder cambiarlo o dejar de compartir con una confirmación.

#### Scenario: Dejar de compartir
- **WHEN** confirma «Dejar de compartir»
- **THEN** el acceso se corta y la dieta queda marcada «sin seguimiento»

#### Scenario: Nutricionista que ya no atiende
- **GIVEN** un socio cuya nutricionista dejó la cadena
- **WHEN** abre Nutrición
- **THEN** ve que ya no tiene seguimiento y puede elegir a otro
