## ADDED Requirements

### Requirement: Módulo de máquinas por cadena
El superadministrador SHALL poder encender y apagar el módulo de máquinas con QR de cada cadena desde el detalle de la cadena. El cambio MUST quedar en el registro de acciones de la plataforma. Apagarlo MUST NOT borrar máquinas ni sus ejercicios. Nadie más MUST poder cambiarlo.

#### Scenario: Encender el módulo
- **GIVEN** "Cadena Sur" con el módulo apagado
- **WHEN** el superadministrador lo enciende
- **THEN** el Jefe de "Cadena Sur" ve la pestaña Máquinas en la Biblioteca y el registro de acciones guarda "modulo_maquinas" con la cadena y el valor nuevo

#### Scenario: Apagar el módulo
- **WHEN** el superadministrador apaga el módulo de "Cadena Norte"
- **THEN** ve el aviso de que los QR impresos dejan de funcionar hasta que lo vuelva a encender, y las máquinas siguen guardadas

#### Scenario: Jefe intenta cambiar el módulo
- **WHEN** el Jefe de "Cadena Norte" intenta encender o apagar el módulo
- **THEN** el sistema lo rechaza
