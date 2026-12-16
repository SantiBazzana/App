# medidas-corporales

## ADDED Requirements

### Requirement: Origen del peso
Cada peso SHALL guardar su origen: manual, Apple Salud o Health Connect. La app SHALL mostrar el origen de los importados en el historial y al abrir la medición. Si el socio cambia un peso importado, MUST pasar a ser manual; si solo agrega otras medidas, MUST conservar su origen.

#### Scenario: Agregar la cintura
- **GIVEN** una medición de hoy con peso 79,2 kg importado de Apple Salud
- **WHEN** el socio le agrega cintura 78 cm sin tocar el peso
- **THEN** el peso sigue figurando como de Apple Salud

#### Scenario: Corregir el peso
- **GIVEN** la misma medición
- **WHEN** el socio cambia el peso a 79,0 kg
- **THEN** el peso queda como manual y las próximas importaciones no lo cambian

### Requirement: Importación de pesos sin duplicados
Importar MUST dejar como máximo un peso por fecha: el último tomado ese día. Repetir una importación con las mismas lecturas MUST NOT crear ni cambiar nada. Cada lectura se reconoce por el identificador que le dio Apple Salud o Health Connect.

#### Scenario: Repetir la importación
- **GIVEN** un socio que ya importó 12 pesos
- **WHEN** se vuelven a importar los mismos 12
- **THEN** sigue teniendo 12 mediciones sin cambios

#### Scenario: Dos pesos el mismo día
- **GIVEN** lecturas de hoy a las 7:30 con 79,2 kg y a las 21:00 con 80,1 kg
- **WHEN** se importan
- **THEN** la medición de hoy queda con 80,1 kg

#### Scenario: Día con otras medidas
- **GIVEN** una medición de ayer con cintura 78 cm y sin peso
- **WHEN** se importa un peso de ayer
- **THEN** esa medición suma el peso y conserva la cintura

### Requirement: Lo cargado a mano tiene prioridad
Una importación MUST NOT cambiar un peso manual.

#### Scenario: Peso manual ese día
- **GIVEN** un socio que hoy cargó 79,0 kg a mano
- **WHEN** se importa un peso de hoy de 79,6 kg
- **THEN** la medición de hoy sigue en 79,0 kg

### Requirement: Un peso importado que se borró no vuelve
Si el socio borra una medición con peso importado, o le saca el peso, las lecturas de esa fecha tomadas hasta ese momento MUST NOT volver a importarse. Una lectura posterior del mismo día SHALL importarse.

#### Scenario: Borrar y sincronizar
- **GIVEN** un peso importado de ayer que el socio borró
- **WHEN** se vuelve a sincronizar
- **THEN** ayer sigue sin peso

### Requirement: Validación de la importación
La importación MUST exigir membresía de socio, cadena activa y los consentimientos `salud_telefono` y `medidas_corporales` vigentes del propio socio. SHALL aceptar hasta 31 pesos por pedido. Un peso fuera de 20–400 kg, futuro o de más de 31 días MUST omitirse sin frenar los demás.

#### Scenario: Un valor imposible
- **GIVEN** una importación con 79,2 kg y 5 kg en fechas distintas
- **WHEN** se procesa
- **THEN** se guarda 79,2 kg, se omite 5 kg y la respuesta informa uno importado y uno omitido

#### Scenario: Consentimiento retirado
- **GIVEN** un socio que retiró `salud_telefono`
- **WHEN** llega una importación desde un teléfono que no se enteró
- **THEN** se rechaza con `SIN_CONSENTIMIENTO` y no se guarda nada

#### Scenario: Cadena suspendida
- **WHEN** un socio de una cadena suspendida sincroniza
- **THEN** se rechaza con `CADENA_SUSPENDIDA` y sus mediciones anteriores siguen visibles
