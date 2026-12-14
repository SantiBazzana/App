# Spec Delta

## ADDED Requirements

### Requirement: Autorización del tutor en la exportación y el borrado
La exportación SHALL incluir la autorización del tutor del socio en esa cadena (fecha, vía, nombre y vínculo del tutor, fecha de revocación). El borrado de la cuenta en la cadena MUST eliminar los pedidos y las autorizaciones, incluidos los datos del tutor.

#### Scenario: Borrado
- **WHEN** un menor autorizado borra su cuenta en la cadena
- **THEN** no queda el nombre ni el email de su tutor
