## MODIFIED Requirements

### Requirement: Navegación por rol
El panel SHALL mostrar en su navegación solo las secciones de los roles de la persona en la cadena activa (matriz RBAC): el Jefe ve todas; el administrador de sede, todas salvo Marca; el entrenador, Inicio, Socios, Rutinas y Avisos. Con varios roles MUST ver la unión. Una sección no construida SHALL mostrarse con la marca "Pronto" y sin enlace. Inicio, Socios, Equipo, Sedes, Rutinas, Biblioteca, Desafíos, Métricas y Marca están disponibles.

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
- **THEN** Avisos aparece con la marca "Pronto" y no se puede abrir, mientras Socios, Equipo, Sedes, Rutinas, Biblioteca, Desafíos y Métricas sí
