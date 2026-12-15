# datos-del-titular

## ADDED Requirements

### Requirement: Lo social en la exportación
La exportación de datos de la cadena SHALL incluir el alias social, las publicaciones propias, los alias que el socio sigue y los que bloqueó, y la cantidad de seguidores. MUST NOT incluir quiénes lo siguen ni nada de otros socios más allá de esos alias.

#### Scenario: Exportar con Social activo
- **GIVEN** un socio con alias, 2 publicaciones, 3 seguidos, 1 bloqueado y 4 seguidores
- **WHEN** exporta sus datos
- **THEN** el archivo tiene el alias, las 2 publicaciones, los 3 alias seguidos, el bloqueado y «4 seguidores» sin sus alias

### Requirement: Lo social en el borrado
Borrar la cuenta en una cadena SHALL borrar el perfil social de esa cadena, las publicaciones, los seguimientos en los dos sentidos y los bloqueos hechos o recibidos.

#### Scenario: Borrar la cuenta
- **WHEN** un socio con perfil social borra su cuenta en la cadena
- **THEN** no queda ninguna fila social suya en esa cadena y desaparece de las listas de los demás
