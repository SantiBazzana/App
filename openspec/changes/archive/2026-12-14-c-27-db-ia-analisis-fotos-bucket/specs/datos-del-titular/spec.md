## MODIFIED Requirements

### Requirement: Alcance del borrado
El borrado MUST eliminar, en una sola operación, todos los datos del titular en esa cadena (con la membresía, el perfil de la cadena y los consentimientos), sus fotos de entrenamiento de esa cadena y sus fotos de comida de esa cadena con sus análisis. MUST NO conservar copias anonimizadas para métricas (PA-15). Los datos de otras cadenas y de otras personas MUST quedar intactos.

#### Scenario: Borrado completo
- **GIVEN** un socio de "Cadena Norte" con entrenamientos con foto, comidas, fotos de comida analizadas y recetas propias
- **WHEN** confirma el borrado
- **THEN** no queda ninguna fila suya de "Cadena Norte" en la base ni ninguna foto suya de esos entrenamientos o de sus comidas en los buckets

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
