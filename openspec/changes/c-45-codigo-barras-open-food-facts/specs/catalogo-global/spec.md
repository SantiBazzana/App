# catalogo-global

## ADDED Requirements

### Requirement: Código de barras en alimentos globales
El superadministrador SHALL poder cargar, cambiar o quitar el código de barras de un alimento global, en forma canónica. Los alimentos con fuente `open_food_facts` SHALL poder editarse, verificarse y borrarse como cualquier global, y lo editado MUST NOT pisarse al volver a escanear ese código.

#### Scenario: Corregir un producto de Open Food Facts
- **GIVEN** un producto guardado desde Open Food Facts con las proteínas mal
- **WHEN** la superadministradora las corrige
- **THEN** los socios que lo escanean reciben el valor corregido

#### Scenario: Borrar un producto
- **WHEN** la superadministradora borra un producto de Open Food Facts
- **THEN** escanearlo ya no lo devuelve y los registros anteriores lo siguen mostrando
