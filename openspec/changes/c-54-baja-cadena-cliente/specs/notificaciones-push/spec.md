# notificaciones-push

## ADDED Requirements

### Requirement: Aviso de fin del servicio
Al dar de baja una cadena, cada socio con membresía activa SHALL recibir una notificación `fin_de_servicio` en la bandeja y por push, con el nombre de la cadena y la fecha hasta la que puede descargar sus datos. Es un aviso del servicio: MUST entregarse aunque el socio tenga apagados los avisos del gimnasio. MUST NOT llevar datos personales. Reactivar la cadena MUST NOT mandar nada.

#### Scenario: Baja de la cadena
- **GIVEN** un socio de "Cadena Oeste" con los avisos del gimnasio apagados
- **WHEN** la superadministradora da de baja "Cadena Oeste" el 16 de diciembre
- **THEN** recibe «Cadena Oeste deja de usar la app» / «Descargá tus datos antes del 15 de enero.»

#### Scenario: Personal
- **WHEN** se da de baja la cadena
- **THEN** quien solo es personal (sin membresía de socio) no recibe el aviso
