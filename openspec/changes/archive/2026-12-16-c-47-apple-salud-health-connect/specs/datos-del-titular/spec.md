# datos-del-titular

## ADDED Requirements

### Requirement: Salud del teléfono en la exportación
La exportación SHALL incluir, en cada medición con peso, su origen y el momento de la lectura, y las fechas cuyos pesos importados el socio descartó. Los pasos no figuran porque el servidor no los tiene.

#### Scenario: Exportar con pesos importados
- **GIVEN** un socio con 3 pesos manuales, 10 de Apple Salud y una fecha descartada
- **WHEN** exporta sus datos
- **THEN** el archivo trae los 13 pesos con su origen y la fecha descartada

### Requirement: Salud del teléfono en el borrado
Borrar la cuenta en una cadena, o borrar la cadena, MUST eliminar los pesos importados y los descartes de esa cadena sin tocar los de otras. Al borrar la cuenta, la app MUST olvidar la conexión en ese teléfono. Nada de esto MUST modificar Apple Salud ni Health Connect.

#### Scenario: Borrar la cuenta
- **GIVEN** un socio de dos cadenas con pesos importados en las dos
- **WHEN** borra su cuenta en «Cadena Norte»
- **THEN** no queda ningún peso ni descarte suyo de «Cadena Norte», y los de «Cadena Sur» y los de su teléfono siguen
