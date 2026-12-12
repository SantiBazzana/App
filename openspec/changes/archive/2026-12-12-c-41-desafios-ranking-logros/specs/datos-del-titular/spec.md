## MODIFIED Requirements

### Requirement: Exportar mis datos de la cadena
La app SHALL permitir, desde Perfil > Privacidad, pedir un archivo JSON con todos los datos del socio en la cadena de esa app: identidad y consentimientos, entrenamiento (con rutinas, récords, comentarios recibidos, participaciones en desafíos y logros) y nutrición (con alimentos y recetas propios, también los dados de baja). MUST incluirlos aunque haya retirado un consentimiento, y MUST NO incluir datos de otras cadenas ni de otras personas.

#### Scenario: Exportación completa
- **GIVEN** una socia de "Cadena Norte" con entrenamientos, comidas, una receta propia y metas
- **WHEN** pide exportar sus datos
- **THEN** recibe un archivo con cada una de esas tablas y sus filas

#### Scenario: Consentimiento de nutrición retirado
- **GIVEN** una socia que retiró el consentimiento de nutrición
- **WHEN** exporta sus datos
- **THEN** el archivo incluye igual sus comidas registradas antes

#### Scenario: Socia de dos cadenas
- **GIVEN** una socia de "Cadena Norte" y "Cadena Sur"
- **WHEN** exporta desde la app de "Cadena Norte"
- **THEN** el archivo no contiene nada de "Cadena Sur"

#### Scenario: Desafíos y logros
- **GIVEN** un socio que participó en un desafío con alias y ganó dos logros
- **WHEN** exporta sus datos
- **THEN** el archivo incluye su participación, con el alias y el progreso, y los dos logros, sin datos de otros participantes

### Requirement: Alcance del borrado
El borrado MUST eliminar, en una sola operación, todos los datos del titular en esa cadena (con la membresía, el perfil de la cadena y los consentimientos) y sus fotos de entrenamiento de esa cadena. MUST NO conservar copias anonimizadas para métricas (PA-15). Los datos de otras cadenas y de otras personas MUST quedar intactos.

#### Scenario: Borrado completo
- **GIVEN** un socio de "Cadena Norte" con entrenamientos con foto, comidas y recetas propias
- **WHEN** confirma el borrado
- **THEN** no queda ninguna fila suya de "Cadena Norte" en la base ni ninguna foto suya de esos entrenamientos en el bucket

#### Scenario: Otra cadena intacta
- **GIVEN** un socio de "Cadena Norte" y "Cadena Sur"
- **WHEN** borra su cuenta desde la app de "Cadena Norte"
- **THEN** sigue pudiendo ingresar a la app de "Cadena Sur" con todos sus datos de ahí

#### Scenario: Última cadena
- **GIVEN** un socio que solo es miembro de "Cadena Norte"
- **WHEN** borra su cuenta
- **THEN** su usuario de Auth también se borra y el mismo email puede registrarse de nuevo como una persona nueva

#### Scenario: Otros socios
- **WHEN** un socio borra su cuenta
- **THEN** los entrenamientos, comidas y rutinas de los demás socios de la cadena no cambian

#### Scenario: Participante de un desafío
- **GIVEN** un socio que figura en el ranking de un desafío terminado
- **WHEN** confirma el borrado
- **THEN** su fila desaparece del ranking y no queda ninguna participación ni logro suyo de esa cadena
