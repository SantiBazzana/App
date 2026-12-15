# datos-del-titular

## ADDED Requirements

### Requirement: Medidas y fotos de progreso en la exportación
La exportación de los datos del socio en una cadena SHALL incluir sus mediciones (con los valores de las zonas, su nombre y su unidad), sus zonas, incluidas las archivadas, y sus fotos de progreso con fecha, pose y un enlace firmado que vence a los 10 minutos, aunque el consentimiento de medidas corporales esté retirado.

#### Scenario: Exportar con fotos
- **GIVEN** una socia con 4 mediciones, la zona «Subescapular» y 6 fotos de progreso
- **WHEN** exporta sus datos
- **THEN** el archivo trae las 4 mediciones con el valor de «Subescapular» en mm y las 6 fotos con su enlace

### Requirement: Medidas y fotos de progreso en el borrado
El borrado de la cuenta en una cadena MUST eliminar las mediciones, zonas y fotos de progreso de esa cadena, con los archivos del bucket `fotos-progreso`, y MUST NOT tocar los de otras cadenas.

#### Scenario: Borrar en una sola cadena
- **GIVEN** una persona socia de «Cadena Norte» y «Cadena Sur» con fotos de progreso en las dos
- **WHEN** borra su cuenta en «Cadena Norte»
- **THEN** se eliminan sus mediciones y fotos de «Cadena Norte», con los archivos, y las de «Cadena Sur» siguen
