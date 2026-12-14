# auditoria-de-consentimientos Specification

## Purpose

TBD - created by archiving change c-44-superadmin-plataforma-ui. Update Purpose after archive.

## Requirements

### Requirement: Totales de consentimientos por cadena
El superadministrador SHALL ver, por cadena, cuántos consentimientos hay vigentes y cuántos retirados, por tipo y por versión del texto, sin ninguna identidad. La vista MUST ser de solo lectura. Nadie más que el superadministrador MUST poder verla.

#### Scenario: Ver los totales
- **GIVEN** "Cadena Norte" con 80 consentimientos de términos vigentes en la versión 2 y 3 retirados
- **WHEN** la superadministradora abre Consentimientos y elige "Cadena Norte"
- **THEN** ve 80 vigentes y 3 retirados para términos, versión 2

#### Scenario: Jefe consulta los totales
- **WHEN** el Jefe de Administradores llama a la operación de totales de consentimientos
- **THEN** la base la rechaza con `SIN_PERMISO`

### Requirement: Historial de consentimientos de una persona
El superadministrador SHALL poder buscar a una persona por su email exacto, sin distinguir mayúsculas, y ver su historial en todas las cadenas: cadena, tipo, versión del texto, fecha de otorgado, fecha de retirado, IP y navegador. La vista MUST ser de solo lectura. Cada búsqueda, con o sin resultados, MUST quedar en el registro de acciones con la cantidad de resultados y MUST NOT guardar el email buscado. Un email sin cuenta MUST devolver una lista vacía sin revelar si existe.

#### Scenario: Buscar a una socia
- **GIVEN** "socia.demo@ejemplo.test" con consentimientos en "Cadena Norte"
- **WHEN** la superadministradora busca ese email
- **THEN** ve cada consentimiento con su fecha, versión, IP y navegador, y el registro guarda "consultar_consentimientos" con la cantidad de resultados y sin el email

#### Scenario: Email inexistente
- **WHEN** busca un email que no tiene cuenta
- **THEN** ve que no hay resultados, y la búsqueda queda registrada igual

#### Scenario: Nadie modifica un consentimiento desde la plataforma
- **WHEN** cualquier usuario, incluido un superadministrador, intenta modificar o borrar un consentimiento
- **THEN** la operación se rechaza
