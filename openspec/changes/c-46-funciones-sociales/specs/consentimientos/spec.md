# consentimientos

## ADDED Requirements

### Requirement: Consentimiento del perfil social
El tipo de consentimiento `perfil_social` SHALL existir, opcional y separado de los demás, válido solo en la cadena donde se otorga, con la misma historia inmutable, versión de texto y retiro inmediato que el resto. Su texto MUST decir qué ven los otros socios de la cadena (alias y lo que el socio comparta), qué nunca se comparte (nutrición, fotos, medidas, nombre real) y qué se borra al retirarlo. La política de privacidad MUST describir lo social.

#### Scenario: Otorgar y retirar
- **WHEN** el socio otorga y luego retira `perfil_social`
- **THEN** quedan dos registros en la historia (otorgado y retirado) y lo social de esa cadena se borra al retirar

#### Scenario: Otra cadena
- **GIVEN** el socio otorgó `perfil_social` en la cadena Norte
- **WHEN** abre la app de la cadena Sur
- **THEN** en Sur no tiene perfil social
