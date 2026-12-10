## ADDED Requirements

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

## MODIFIED Requirements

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
