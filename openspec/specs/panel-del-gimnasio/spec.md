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
El panel SHALL mostrar en su navegación solo las secciones de los roles de la persona en la cadena activa (matriz RBAC): el Jefe ve todas; el administrador de sede, todas salvo Marca; el entrenador, Inicio, Socios, Rutinas y Avisos. Con varios roles MUST ver la unión. Una sección no construida SHALL mostrarse con la marca "Pronto" y sin enlace. Inicio, Socios, Equipo, Sedes y Marca están disponibles.

#### Scenario: Entrenador
- **WHEN** la entrenadora de la sede Centro abre el panel
- **THEN** su navegación tiene Inicio, Socios, Rutinas y Avisos, y no tiene Equipo, Sedes, Biblioteca, Desafíos, Métricas ni Marca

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
- **THEN** Biblioteca aparece con la marca "Pronto" y no se puede abrir, mientras Socios, Equipo y Sedes sí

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
