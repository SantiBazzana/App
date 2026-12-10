## MODIFIED Requirements

### Requirement: Quién ve las máquinas
Los miembros activos de una cadena SHALL poder leer las máquinas de esa cadena y sus ejercicios solo mientras la cadena tenga el módulo de máquinas encendido. El superadministrador SHALL poder leerlas siempre. Nadie de otra cadena MUST poder verlas. Apagar el módulo MUST NOT borrar las máquinas: al encenderlo de nuevo vuelven con los mismos códigos.

#### Scenario: Socio de otra cadena
- **WHEN** un socio de "Cadena Sur" consulta las máquinas
- **THEN** no ve las de "Cadena Norte"

#### Scenario: Módulo apagado con máquinas cargadas
- **GIVEN** "Cadena Norte" con la máquina "Banco plano 1"
- **WHEN** la plataforma apaga el módulo y un socio de "Cadena Norte" consulta las máquinas
- **THEN** no ve ninguna, y el superadministrador sigue viendo "Banco plano 1"

#### Scenario: Volver a encender el módulo
- **GIVEN** "Cadena Norte" con el módulo apagado y la máquina "Banco plano 1"
- **WHEN** la plataforma lo enciende
- **THEN** los socios vuelven a ver "Banco plano 1" con el mismo código QR
