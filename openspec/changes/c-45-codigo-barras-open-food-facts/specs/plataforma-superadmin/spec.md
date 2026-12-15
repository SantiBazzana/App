# plataforma-superadmin

## ADDED Requirements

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
