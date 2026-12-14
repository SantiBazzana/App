## MODIFIED Requirements

### Requirement: Alta y estado de cadenas
El superadministrador SHALL poder crear una cadena con nombre, identificador público (slug) único y si incluye el análisis de comidas con IA, y suspenderla o reactivarla. MUST rechazar un slug repetido o con formato inválido. El cambio de estado MUST aceptar solo pasar de activa a suspendida y de suspendida a activa; cualquier otro MUST rechazarse con `ESTADO_INVALIDO`.

#### Scenario: Nueva cadena
- **WHEN** la superadministradora crea "Cadena Oeste" con slug "cadena-oeste" y sin IA
- **THEN** la cadena queda activa, sin análisis con IA, y aparece en la lista

#### Scenario: Slug repetido
- **WHEN** crea una cadena con el slug de una existente
- **THEN** la operación se rechaza y se informa que el identificador ya está en uso

#### Scenario: Suspender
- **GIVEN** "Cadena Oeste" activa
- **WHEN** la superadministradora la suspende y confirma
- **THEN** la cadena queda suspendida y sus miembros solo pueden leer sus datos

#### Scenario: Estado fuera de las reglas
- **GIVEN** "Cadena Oeste" dada de baja
- **WHEN** se intenta cambiarla a suspendida con la operación de suspender
- **THEN** se rechaza con `ESTADO_INVALIDO`

### Requirement: Registro de acciones de la plataforma
Cada acción de un superadministrador sobre cadenas, sedes, Jefes, invitaciones, el análisis con IA, la baja y reactivación de cadenas, los ejercicios y alimentos globales y las consultas de consentimientos SHALL quedar registrada con quién, qué, cuándo y sobre qué cadena (si aplica), en la misma operación que la acción. El registro MUST ser de solo agregado, legible solo por superadministradores, y MUST NOT guardar emails, nombres ni el contenido de un CSV.

#### Scenario: Acción registrada
- **WHEN** la superadministradora suspende "Cadena Oeste"
- **THEN** el registro muestra la acción, su autora, la fecha y la cadena

#### Scenario: Acción fallida
- **WHEN** una acción de la plataforma se rechaza
- **THEN** no queda ningún registro de esa acción

#### Scenario: Nadie modifica el registro
- **WHEN** cualquier usuario, incluido un superadministrador, intenta modificar o borrar una entrada del registro
- **THEN** la operación se rechaza

#### Scenario: Jefe consulta el registro
- **WHEN** un Jefe de Administradores consulta el registro de acciones
- **THEN** no obtiene ninguna fila

#### Scenario: Editar un ejercicio global
- **WHEN** la superadministradora edita el ejercicio global "Press de banca"
- **THEN** el registro muestra la acción, su autora, la fecha y el identificador del ejercicio, sin cadena

## ADDED Requirements

### Requirement: Análisis de comidas con IA por cadena
El superadministrador SHALL poder encender y apagar el análisis de comidas con IA de cada cadena desde su detalle, y elegirlo al crearla. El cambio MUST quedar en el registro de acciones con el valor anterior y el nuevo. Encendido, cada socio de la cadena MUST poder analizar como máximo 3 fotos por día; el tope es el mismo para todas las cadenas y no se configura. Apagarlo MUST NOT borrar fotos ni análisis ya hechos. Nadie más MUST poder cambiarlo.

#### Scenario: Encender la IA
- **GIVEN** "Cadena Sur" sin IA
- **WHEN** el superadministrador la enciende
- **THEN** la cadena queda con IA y el registro guarda "cambiar_ia" con la cadena y el cambio de apagada a encendida

#### Scenario: Apagarla con análisis hechos
- **GIVEN** "Cadena Norte" con IA y socios con análisis guardados
- **WHEN** el superadministrador la apaga
- **THEN** ve el aviso de que los socios dejan de poder analizar fotos nuevas, y los análisis guardados siguen ahí

#### Scenario: Jefe intenta cambiarla
- **WHEN** el Jefe de Administradores de "Cadena Norte" intenta encender o apagar la IA
- **THEN** la base lo rechaza con `SIN_PERMISO`

### Requirement: Baja de una cadena
El superadministrador SHALL poder dar de baja una cadena activa o suspendida escribiendo su identificador (slug) para confirmar; un identificador distinto MUST rechazarse con `CONFIRMACION_INVALIDA`. La baja MUST dejar la cadena en solo lectura, igual que una suspendida, y MUST NOT borrar socios, personal, datos, archivos ni invitaciones. El superadministrador SHALL poder reactivar una cadena dada de baja. La lista de cadenas MUST ocultar las dadas de baja salvo que se pida verlas. Cada baja y cada reactivación MUST quedar en el registro de acciones.

#### Scenario: Dar de baja
- **GIVEN** "Cadena Oeste" activa con 120 socios
- **WHEN** la superadministradora escribe "cadena-oeste" y confirma la baja
- **THEN** la cadena queda en baja, sus socios solo pueden leer y exportar sus datos, no se borra nada, y el registro guarda "dar_de_baja_cadena"

#### Scenario: Confirmación equivocada
- **WHEN** escribe "oeste" para confirmar la baja de "cadena-oeste"
- **THEN** se rechaza con `CONFIRMACION_INVALIDA` y la cadena no cambia

#### Scenario: Reactivar una cadena en baja
- **GIVEN** "Cadena Oeste" en baja
- **WHEN** la superadministradora la reactiva
- **THEN** vuelve a estar activa con todos sus datos y el registro guarda "reactivar_cadena"

#### Scenario: Lista sin bajas
- **GIVEN** una cadena en baja y dos activas
- **WHEN** la superadministradora abre la lista de cadenas
- **THEN** ve solo las dos activas y un filtro "Mostrar bajas" que agrega la tercera

#### Scenario: Escritura en una cadena de baja
- **GIVEN** "Cadena Oeste" en baja
- **WHEN** su Jefe de Administradores intenta crear una sede
- **THEN** se rechaza con `CADENA_SUSPENDIDA`

### Requirement: Navegación de la plataforma
La sección de plataforma SHALL ofrecer en su navegación lateral Cadenas, Ejercicios, Alimentos, Consentimientos y Registro. Cada una MUST ser exclusiva del superadministrador, con las mismas respuestas 403 y de ingreso que el resto de la sección.

#### Scenario: Entrar a Ejercicios sin ser superadmin
- **GIVEN** el Jefe de Administradores de "Cadena Norte" con sesión iniciada
- **WHEN** abre `/plataforma/ejercicios`
- **THEN** recibe una página 403 y no ve ningún ejercicio
