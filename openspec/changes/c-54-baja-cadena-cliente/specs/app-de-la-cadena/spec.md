# app-de-la-cadena

## MODIFIED Requirements

### Requirement: Servicio dado de baja
Si la cadena de la app está de baja y todavía no se borró, la app SHALL dejar iniciar sesión y ver los datos en solo lectura, con un aviso permanente que diga la fecha en que termina el servicio y un acceso a «Exportar mis datos». Si la cadena ya se borró, la app SHALL mostrar, con o sin sesión, que el servicio finalizó y que consulte con su gimnasio, y MUST NOT mostrar pestañas ni permitir iniciar sesión.

#### Scenario: Cadena de baja
- **GIVEN** "Cadena Norte" de baja, con el servicio terminando el 15 de enero
- **WHEN** un socio abre la app e inicia sesión
- **THEN** ve sus datos sin poder cambiarlos, el aviso «Cadena Norte deja de usar la app el 15 de enero» y el botón para exportar sus datos

#### Scenario: Cadena borrada
- **GIVEN** "Cadena Norte" borrada
- **WHEN** alguien abre la app de "Cadena Norte"
- **THEN** ve que el servicio finalizó y no puede ingresar
