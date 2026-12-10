## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Navegación por rol
El panel SHALL mostrar en su navegación solo las secciones de los roles de la persona en la cadena activa (matriz RBAC): el Jefe ve todas; el administrador de sede, todas salvo Marca; el entrenador, Inicio, Socios, Rutinas y Avisos. Con varios roles MUST ver la unión. Una sección no construida SHALL mostrarse con la marca "Pronto" y sin enlace. Inicio, Socios, Equipo, Sedes, Biblioteca y Marca están disponibles.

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
- **THEN** Rutinas aparece con la marca "Pronto" y no se puede abrir, mientras Socios, Equipo, Sedes y Biblioteca sí
