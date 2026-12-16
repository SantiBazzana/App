# panel-del-gimnasio Specification

## Purpose

Marco del panel web del gimnasio: quién entra a cada cadena, qué secciones ve según su rol (jefe de administradores, admin de sede o entrenador), la cadena activa cuando trabaja en varias, la marca de la cadena y el Inicio de cada rol. Las secciones las suman los changes siguientes (C-36 en adelante).

## Requirements

### Requirement: Entrada al panel
Al abrir `/panel` con sesión, el panel SHALL llevar a la persona según sus membresías activas de staff (`jefe_admin`, `admin_sede` o `entrenador`): a su única cadena; a la última cadena que usó, si sigue siendo staff de ella; o al selector de cadenas, si es staff de varias. A quien no es staff de ninguna cadena MUST mostrarle que no tiene acceso al panel, y al superadministrador sin membresías de staff MUST llevarlo a `/plataforma`.

#### Scenario: Una sola cadena
- **GIVEN** la administradora de la sede Centro de "Cadena Norte", sin otras membresías de staff
- **WHEN** abre `/panel`
- **THEN** llega al Inicio del panel de "Cadena Norte" (`/panel/<slug de Cadena Norte>`)

#### Scenario: Varias cadenas sin cadena recordada
- **GIVEN** una persona que es entrenadora en "Cadena Norte" y administradora de sede en "Cadena Sur", que nunca eligió una cadena
- **WHEN** abre `/panel`
- **THEN** ve el selector con las dos cadenas y su rol en cada una

#### Scenario: Varias cadenas con cadena recordada
- **GIVEN** esa misma persona, que la última vez usó "Cadena Sur"
- **WHEN** abre `/panel`
- **THEN** llega al Inicio del panel de "Cadena Sur"

#### Scenario: Cadena recordada que ya no corresponde
- **GIVEN** una persona staff de dos cadenas cuya última cadena usada es una en la que ya fue dada de baja
- **WHEN** abre `/panel`
- **THEN** ve el selector con las cadenas donde sigue siendo staff

#### Scenario: Socio sin rol de staff
- **WHEN** un socio de "Cadena Norte" sin otras membresías abre `/panel`
- **THEN** ve "Sin acceso al panel", con el texto que le indica usar la app de su gimnasio y el botón para cerrar sesión

#### Scenario: Superadministrador
- **WHEN** el superadministrador, sin membresías de staff, abre `/panel`
- **THEN** es llevado a `/plataforma`

### Requirement: Acceso al panel de una cadena
El panel de una cadena (`/panel/<slug>` y todo lo que cuelga) SHALL abrirse solo a quien tiene en esa cadena una membresía activa de `jefe_admin`, `admin_sede` o `entrenador`. A cualquier otra persona con sesión MUST responderle con estado HTTP 403 y la pantalla "No tenés acceso", sin mostrar el nombre ni la marca de la cadena; una cadena inexistente MUST responder igual que una ajena. Sin sesión, MUST redirigir a `/login` y volver a la ruta pedida después de ingresar.

#### Scenario: Administradora de su cadena
- **WHEN** la administradora de la sede Centro abre el panel de "Cadena Norte"
- **THEN** ve el Inicio del panel de "Cadena Norte"

#### Scenario: Administradora de otra cadena
- **WHEN** la Jefa de Administradores de "Cadena Sur" abre `/panel/<slug de Cadena Norte>`
- **THEN** recibe estado 403 y la pantalla "No tenés acceso", sin datos de "Cadena Norte"

#### Scenario: Cadena inexistente
- **WHEN** una persona con sesión abre `/panel/cadena-que-no-existe`
- **THEN** recibe el mismo estado 403 y la misma pantalla que con una cadena ajena

#### Scenario: Socio de la cadena
- **WHEN** un socio de "Cadena Norte" sin rol de staff abre `/panel/<slug de Cadena Norte>`
- **THEN** recibe estado 403

#### Scenario: Membresía dada de baja
- **GIVEN** un entrenador de "Cadena Norte" cuya membresía de entrenador pasó a baja
- **WHEN** abre el panel de "Cadena Norte"
- **THEN** recibe estado 403

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión abre `/panel/<slug de Cadena Norte>`
- **THEN** es redirigido a `/login?siguiente=%2Fpanel%2F<slug>` y, al ingresar como staff de la cadena, vuelve a esa ruta

### Requirement: Cadena suspendida
Si la cadena no está activa (`suspendida` o `baja`), el panel SHALL mostrar a su staff la pantalla "Cadena suspendida", con la marca de la cadena y el texto para comunicarse con la plataforma, y MUST NO mostrar la navegación ni las secciones.

#### Scenario: Jefe de una cadena suspendida
- **GIVEN** "Cadena Norte" suspendida por el superadministrador
- **WHEN** su Jefe de Administradores abre el panel de "Cadena Norte"
- **THEN** ve "Cadena suspendida" sin navegación

### Requirement: Navegación por rol
El panel SHALL mostrar en su navegación solo las secciones de los roles de la persona en la cadena activa (matriz RBAC): el Jefe ve todas; el administrador de sede, todas salvo Marca; el entrenador, Inicio, Socios y Rutinas. Con varios roles MUST ver la unión. Una sección no construida SHALL mostrarse con la marca "Pronto" y sin enlace. Inicio, Socios, Equipo, Sedes, Rutinas, Biblioteca, Desafíos, Métricas, Avisos y Marca están disponibles.

#### Scenario: Entrenador
- **WHEN** la entrenadora de la sede Centro abre el panel
- **THEN** su navegación tiene Inicio, Socios y Rutinas, y no tiene Equipo, Sedes, Biblioteca, Desafíos, Métricas, Avisos ni Marca

#### Scenario: Administradora de sede
- **WHEN** la administradora de la sede Centro abre el panel
- **THEN** su navegación tiene todas las secciones salvo Marca

#### Scenario: Jefe de Administradores
- **WHEN** el Jefe de "Cadena Norte" abre el panel
- **THEN** su navegación tiene todas las secciones, incluida Marca, que se puede abrir

#### Scenario: Admin de sede que también es entrenador
- **GIVEN** una persona que es administradora de la sede Centro y entrenadora en la misma cadena
- **WHEN** abre el panel
- **THEN** ve la unión de las secciones de los dos roles, y su rol principal es "Admin de sede"

#### Scenario: Sección que todavía no existe
- **WHEN** la administradora de Centro mira la navegación
- **THEN** ninguna sección tiene la marca "Pronto", y Avisos se puede abrir igual que Socios, Equipo, Sedes, Rutinas, Biblioteca, Desafíos y Métricas

### Requirement: Guarda por sección
Cada página y cada Server Action del panel MUST verificar, antes de responder, que su sección corresponde a los roles de la persona en la cadena. Si no corresponde, la página SHALL responder 403 y la acción SHALL devolver `SIN_PERMISO` sin hacer cambios.

#### Scenario: Sección ajena a su rol
- **WHEN** la entrenadora de Centro pide una página o una acción de la sección Marca
- **THEN** la página responde 403 y la acción devuelve `SIN_PERMISO`

### Requirement: Cadena activa
Una persona staff de más de una cadena SHALL poder cambiar de cadena desde la barra superior del panel, que lista cada cadena con su rol en ella. El panel MUST recordar la última cadena usada para la entrada (`/panel`). Recordarla MUST NO dar acceso: cada pedido se valida contra las membresías vigentes. Con una sola cadena, el selector no aparece.

#### Scenario: Cambio de cadena
- **GIVEN** una persona entrenadora en "Cadena Norte" y administradora de sede en "Cadena Sur", en el panel de "Cadena Norte"
- **WHEN** elige "Cadena Sur" en el selector
- **THEN** pasa al Inicio del panel de "Cadena Sur", con la marca y la navegación de administradora de sede

#### Scenario: Una sola cadena
- **WHEN** la administradora de Centro, staff solo de "Cadena Norte", abre el panel
- **THEN** la barra muestra la cadena sin selector

### Requirement: Marca de la cadena en el panel
El panel de una cadena SHALL mostrar el nombre de la app (o, si no tiene, el nombre de la cadena), su logo y su color de acento en los botones, la navegación activa y el foco, calculando el color del texto sobre el acento para que tenga contraste suficiente. Sin logo, MUST mostrar la inicial de la cadena; sin color, el acento de la plataforma. El tema (oscuro o claro) SHALL ser el que la persona eligió en su perfil, oscuro por defecto.

#### Scenario: Cadena con color propio
- **GIVEN** "Cadena Norte" con color de acento `#ff7a3d`
- **WHEN** su administradora abre el panel
- **THEN** el botón primario y la sección activa usan `#ff7a3d`, con texto de contraste suficiente encima

#### Scenario: Cadena sin logo ni color
- **GIVEN** una cadena sin logo y sin color de acento
- **WHEN** su Jefe abre el panel
- **THEN** ve la inicial de la cadena en lugar del logo y el acento de la plataforma

### Requirement: Inicio según el rol
El Inicio del panel SHALL saludar a la persona por su nombre y mostrar su rol principal y sus sedes ("Toda la cadena" para el Jefe). Al Jefe y al administrador de sede MUST mostrarles cuántas sedes activas, socios activos y personas del staff tienen a su alcance; al entrenador, cuántos socios le comparten su progreso. El Inicio MUST NO mostrar datos de alimentación de nadie (RN-GI-04).

#### Scenario: Administradora de sede
- **WHEN** la administradora de la sede Centro abre el Inicio
- **THEN** ve "Admin de sede · Centro" y los números de sedes, socios y staff de la sede Centro, sin los de la sede Norte

#### Scenario: Entrenadora
- **GIVEN** dos socios de Centro, de los cuales uno dio el consentimiento de compartir con el entrenador
- **WHEN** la entrenadora de Centro abre el Inicio
- **THEN** ve 1 socio que le comparte su progreso

#### Scenario: Sin datos de alimentación
- **WHEN** cualquier persona del staff abre el Inicio
- **THEN** no ve calorías, comidas, macros ni metas nutricionales de ningún socio

### Requirement: Marca editable por el Jefe
El Jefe de Administradores SHALL poder cambiar, desde la sección Marca del panel de su cadena, el color de acento y el logo, y quitar el logo. El color MUST ser un hex de 6 dígitos. El logo MUST ser PNG, JPEG o WebP de hasta 1 MB. El nombre de la cadena y el de la app SHALL verse sin poder editarse. Al guardar, el panel MUST mostrar la marca nueva.

#### Scenario: Cambiar el color
- **GIVEN** "Cadena Norte" con acento `#ff7a3d`
- **WHEN** su Jefe guarda el acento `#2f80ed`
- **THEN** la cadena queda con `#2f80ed`, y el botón primario y la sección activa del panel lo usan

#### Scenario: Subir un logo
- **WHEN** el Jefe sube un logo PNG de 200 KB y guarda
- **THEN** el panel muestra ese logo en lugar de la inicial

#### Scenario: Logo SVG o demasiado grande
- **WHEN** el Jefe intenta subir un logo SVG o un PNG de 2 MB
- **THEN** no se guarda nada y ve "El logo tiene que ser PNG, JPEG o WebP de hasta 1 MB"

#### Scenario: Quitar el logo
- **GIVEN** "Cadena Norte" con logo
- **WHEN** el Jefe lo quita y guarda
- **THEN** el panel vuelve a mostrar la inicial de la cadena

#### Scenario: Color inválido
- **WHEN** el Jefe guarda el color "naranja"
- **THEN** no se guarda nada y ve que el color tiene que ser un hex de 6 dígitos

#### Scenario: Nombre de la app
- **WHEN** el Jefe abre Marca
- **THEN** ve el nombre de la cadena y el de la app sin poder editarlos, con el aviso de que los cambia la plataforma porque requieren publicar una versión nueva de la app

### Requirement: Vista previa y contraste de la marca
La sección Marca SHALL mostrar, mientras se edita y antes de guardar, una vista previa del panel y de la app en los temas oscuro y claro, con el contraste del texto sobre el acento y del acento como texto. El sistema MUST rechazar al guardar un acento con el que ni el texto negro ni el blanco llegan a 4,5:1.

#### Scenario: Vista previa en vivo
- **WHEN** el Jefe elige el acento `#1d3a8a` sin guardar
- **THEN** la vista previa muestra el botón con ese color y texto blanco, y el contraste de ese texto sobre el acento

#### Scenario: Acento ajustado como texto
- **WHEN** el Jefe elige un acento que, como texto sobre el fondo oscuro, no llega a 4,5:1
- **THEN** la vista previa avisa que en los textos se usa una variante más clara del acento para que se lea

### Requirement: Solo el Jefe cambia la marca desde el panel
Cambiar la marca desde el panel MUST quedar reservado al Jefe de Administradores de esa cadena (y al superadministrador). Un administrador de sede, un entrenador, un socio o el Jefe de otra cadena MUST recibir `SIN_PERMISO`, tanto al guardar como al subir o borrar el archivo del logo, sin que nada cambie.

#### Scenario: Administradora de sede
- **WHEN** la administradora de la sede Centro intenta guardar un color para "Cadena Norte"
- **THEN** recibe `SIN_PERMISO` y el color no cambia

#### Scenario: Jefe de otra cadena
- **WHEN** el Jefe de "Cadena Sur" intenta subir un logo en la carpeta de "Cadena Norte"
- **THEN** la subida se rechaza

### Requirement: Ejercicios del gimnasio en el panel
La sección Biblioteca SHALL permitir al Jefe de Administradores y a los administradores de sede listar, buscar, crear, editar y borrar los ejercicios del gimnasio de la cadena activa. El formulario MUST pedir nombre, equipamiento, músculo primario y tipo, y SHALL aceptar músculos secundarios, instrucciones y errores comunes. No admite imagen. Borrar MUST marcar el ejercicio como borrado sin eliminarlo. Los ejercicios globales y los personales de los socios MUST NOT aparecer para editar.

#### Scenario: Admin de sede crea un ejercicio
- **WHEN** la administradora de la sede Centro de "Cadena Norte" crea "Prensa 45° de la casa" con equipamiento máquina, músculo primario cuádriceps y tipo peso y reps
- **THEN** el ejercicio aparece en la Biblioteca del panel y los socios de "Cadena Norte" lo ven en la app

#### Scenario: Nombre repetido
- **GIVEN** el ejercicio del gimnasio "Hip thrust en máquina de la casa"
- **WHEN** el Jefe crea otro llamado "hip thrust en maquina de la casa"
- **THEN** el panel muestra "Ya hay un ejercicio con ese nombre" y no lo crea

#### Scenario: Secundario igual al primario
- **WHEN** el Jefe elige glúteos como primario y también como secundario
- **THEN** el formulario no deja guardarlo

#### Scenario: Borrar un ejercicio usado en entrenamientos
- **GIVEN** un ejercicio del gimnasio que un socio ya registró
- **WHEN** el Jefe lo borra
- **THEN** deja de aparecer en la Biblioteca y en la app, y el entrenamiento del socio lo conserva

#### Scenario: Personales de los socios
- **WHEN** el Jefe abre la Biblioteca
- **THEN** no ve los ejercicios personales de los socios

### Requirement: Máquinas y QR en el panel
Con el módulo de máquinas encendido, la sección Biblioteca SHALL mostrar la pestaña Máquinas, donde el Jefe gestiona las máquinas de todas las sedes y el administrador de sede solo las de sus sedes. Cada máquina tiene nombre, sede, ubicación, foto opcional (PNG, JPEG o WebP de hasta 2 MB) y hasta 20 ejercicios globales o del gimnasio. El panel SHALL ofrecer imprimir el QR de una máquina o de toda una sede. Con el módulo apagado, la pestaña MUST NOT existir.

#### Scenario: Jefe crea una máquina con ejercicios
- **WHEN** el Jefe de "Cadena Norte" crea "Prensa 45°" en la sede Centro con los ejercicios "Prensa de piernas" y "Prensa 45° de la casa"
- **THEN** la máquina aparece en Centro con 2 ejercicios y su código QR

#### Scenario: Admin de sede solo ve sus sedes
- **GIVEN** la administradora de la sede Centro
- **WHEN** abre Máquinas
- **THEN** ve solo las máquinas de Centro y solo puede elegir Centro al crear una

#### Scenario: Imprimir los QR de una sede
- **WHEN** el Jefe imprime los QR de la sede Centro
- **THEN** obtiene una hoja con una etiqueta por máquina de Centro, cada una con su QR, su nombre, su ubicación y su código

#### Scenario: Foto que no es imagen válida
- **WHEN** el Jefe sube un SVG como foto de la máquina
- **THEN** el panel lo rechaza con "La foto tiene que ser PNG, JPEG o WebP de hasta 2 MB"

#### Scenario: Módulo apagado
- **GIVEN** "Cadena Sur" con el módulo de máquinas apagado
- **WHEN** su Jefe abre la Biblioteca
- **THEN** ve solo los ejercicios, sin la pestaña Máquinas

#### Scenario: Borrar una máquina
- **WHEN** el Jefe borra "Banco plano 1"
- **THEN** deja de aparecer en el panel y escanear su QR responde que la máquina no existe

### Requirement: Página pública del QR
La dirección que lleva el QR (`/m/<código>`) SHALL mostrar a quien la abra fuera de la app una página que explica que el código se escanea desde la app del gimnasio. La página MUST NOT revelar si el código existe ni a qué cadena o máquina pertenece.

#### Scenario: Escanear con la cámara del teléfono
- **WHEN** alguien abre `/m/K7P2QX9MHT4W` en el navegador
- **THEN** ve "Escaneá este código desde la app de tu gimnasio", sin el nombre de la máquina ni de la cadena

### Requirement: Panel del nutricionista
Una persona con membresía activa de `nutricionista` SHALL entrar al panel de su cadena y ver Inicio y Nutrición. Nutrición MUST mostrarse solo a quien tiene ese rol: ni el Jefe, ni el administrador de sede ni el entrenador la ven si no son además nutricionistas. El nutricionista MUST NO ver Socios, Rutinas ni las demás secciones salvo que tenga otro rol. Su Inicio SHALL mostrar cuántos socios lo eligieron, cuántos no tienen dieta y los borradores sin publicar.

#### Scenario: Nutricionista
- **WHEN** la nutricionista de Centro abre el panel
- **THEN** su navegación tiene Inicio y Nutrición

#### Scenario: Jefe sin ese rol
- **WHEN** el Jefe de "Cadena Norte" pide `/panel/<cadena>/nutricion`
- **THEN** recibe 403

#### Scenario: Entrenadora y nutricionista
- **GIVEN** una persona con los dos roles
- **WHEN** abre el panel
- **THEN** ve Inicio, Socios, Rutinas y Nutrición
