# plataforma-superadmin Specification

## Purpose

Sección del panel web, exclusiva del superadministrador, para dar de alta y operar los clientes de la plataforma (cadenas, plan, marca, sedes, Jefe inicial e invitaciones) sin acceso técnico, con cada acción registrada.

## Requirements

### Requirement: Acceso exclusivo del superadministrador
Las páginas y acciones de la sección de plataforma SHALL estar disponibles solo para personas con la condición de superadministrador. Cualquier otra persona con sesión MUST recibir una respuesta 403 sin ningún dato, y sin sesión MUST ser enviada al ingreso. La base MUST rechazar igual con `SIN_PERMISO` cualquier operación de plataforma que no haga un superadministrador.

#### Scenario: Jefe de Administradores entra a la plataforma
- **GIVEN** el Jefe de Administradores de "Cadena Norte" con sesión iniciada
- **WHEN** abre `/plataforma`
- **THEN** recibe una página 403 y no ve ninguna cadena

#### Scenario: Socio llama a una acción de plataforma
- **GIVEN** un socio con sesión iniciada
- **WHEN** ejecuta la acción de crear una cadena
- **THEN** recibe un error 403 `SIN_PERMISO` y no se crea nada

#### Scenario: Llamada directa a la base
- **GIVEN** una administradora de sede con sesión iniciada
- **WHEN** llama directamente a la operación de cambiar el plan de una cadena
- **THEN** la base la rechaza con `SIN_PERMISO`

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión abre `/plataforma`
- **THEN** es enviado a `/login`

#### Scenario: Superadministrador
- **GIVEN** una superadministradora con sesión iniciada
- **WHEN** abre `/plataforma`
- **THEN** ve la lista de cadenas con su plan, estado y cantidad de sedes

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

### Requirement: Marca de la cadena
El superadministrador SHALL poder cargar el nombre de la app, el color de acento y el logo de una cadena, con una vista previa. El color MUST ser un hex de 6 dígitos. El logo MUST ser PNG, JPEG o WebP de hasta 1 MB. La vista previa SHALL avisar cuando el texto sobre el acento no llega a un contraste de 4.5:1.

#### Scenario: Cargar la marca
- **WHEN** la superadministradora carga "Oeste Fit", el color #ff7a1a y un logo PNG
- **THEN** la cadena guarda esa marca y la app de la cadena la muestra

#### Scenario: Logo SVG
- **WHEN** intenta subir un logo en SVG
- **THEN** se rechaza con un mensaje que indica los formatos admitidos

#### Scenario: Contraste insuficiente
- **WHEN** elige un acento con el que el texto sobre el botón no llega a 4.5:1
- **THEN** la vista previa muestra un aviso de contraste

### Requirement: Sedes de una cadena
El superadministrador SHALL poder crear sedes de cualquier cadena, cerrarlas y reabrirlas. Una sede cerrada MUST NO admitir invitaciones nuevas.

#### Scenario: Nueva sede
- **WHEN** la superadministradora crea la sede "Oeste Centro" en "Cadena Oeste"
- **THEN** la sede queda activa en esa cadena

#### Scenario: Invitación en sede cerrada
- **GIVEN** la sede "Oeste Centro" cerrada
- **WHEN** se intenta crear una invitación para esa sede
- **THEN** se rechaza con `SEDE_CERRADA`

### Requirement: Jefe de Administradores inicial
El superadministrador SHALL poder sumar a una persona como Jefe de Administradores de una cadena con su nombre, apellido y email. Si no tiene cuenta, MUST crearse sin contraseña. La persona MUST recibir un mail con la marca de la cadena para crearla o ingresar. Una cadena MUST NO quedarse sin Jefe al dar de baja al último.

#### Scenario: Jefe sin cuenta
- **WHEN** la superadministradora suma a "jefa.oeste@ejemplo.test" como Jefa de "Cadena Oeste"
- **THEN** se crea su cuenta sin contraseña, queda como Jefa de la cadena y recibe un mail para crear su contraseña

#### Scenario: Jefe con cuenta existente
- **GIVEN** "jefe.norte@ejemplo.test" ya tiene cuenta
- **WHEN** la superadministradora lo suma como Jefe de "Cadena Oeste"
- **THEN** no se crea otra cuenta y queda como Jefe de las dos cadenas

#### Scenario: Último Jefe
- **WHEN** la superadministradora intenta dar de baja al único Jefe de una cadena
- **THEN** se rechaza con `ULTIMO_JEFE_ADMIN`

### Requirement: Invitaciones con QR desde la plataforma
El superadministrador SHALL poder crear invitaciones para cualquier cadena (rol, sede, usos y vencimiento), verlas con su código y estado, revocarlas y descargar un QR en PNG. El QR MUST apuntar a la página pública `/invitacion/<código>`. Solo un superadministrador MUST poder descargarlo desde la plataforma.

#### Scenario: Invitación con QR
- **WHEN** la superadministradora crea una invitación de socio para "Oeste Centro" con 100 usos y 30 días
- **THEN** ve el código y su QR, y puede descargarlo en PNG

#### Scenario: El QR lleva a la landing
- **WHEN** alguien escanea el QR descargado
- **THEN** abre `/invitacion/<código>` con ese código

#### Scenario: Descarga sin permiso
- **WHEN** un Jefe de Administradores pide la descarga del QR de la plataforma
- **THEN** recibe 403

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

### Requirement: Alta de un cliente por línea de comandos
La plataforma SHALL ofrecer un comando documentado que cree una cadena con su plan, sus sedes, su Jefe inicial y una invitación de socios, con los mismos controles y el mismo registro que la pantalla. El comando MUST ingresar como un superadministrador.

#### Scenario: Alta por comando
- **WHEN** se corre el comando con el nombre, el slug, dos sedes y el email del Jefe, con credenciales de superadministrador
- **THEN** se crean la cadena, las sedes y el Jefe, se imprime el código de invitación con su URL y las acciones quedan registradas

#### Scenario: Credenciales sin permiso
- **WHEN** se corre el comando con las credenciales de un Jefe de Administradores
- **THEN** termina con el error `SIN_PERMISO` sin crear nada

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

### Requirement: Métricas de escaneo en la plataforma
La plataforma SHALL tener una página «Códigos de barras» con las métricas de escaneo de los últimos 30 días: completo, incompleto y no encontrado, por origen (alimento propio, base, Open Food Facts). Solo la superadministradora MUST poder verla.

#### Scenario: Sin acceso para el gimnasio
- **WHEN** un Jefe de Administradores intenta leer las métricas o la lista de códigos
- **THEN** la base lo rechaza

### Requirement: Códigos cargados por los socios
La página SHALL listar los códigos que cargaron al menos 3 socios distintos como alimento propio y no están en la base global, con nombre y marca más repetidos, mediana de kcal y macros por 100 g y cantidad de socios. MUST NOT mostrar quiénes ni de qué cadena. Desde un código SHALL poder crearse el alimento global precargado.

#### Scenario: Código cargado por dos socios
- **GIVEN** dos socios cargaron el mismo código como alimento propio
- **WHEN** la superadministradora abre la página
- **THEN** ese código no aparece

#### Scenario: Promover un código
- **GIVEN** cuatro socios de dos cadenas cargaron el código 7791234567898
- **WHEN** la superadministradora lo crea como alimento global y lo guarda
- **THEN** sale de la lista y los socios que lo escanean reciben el global si no tienen uno propio
