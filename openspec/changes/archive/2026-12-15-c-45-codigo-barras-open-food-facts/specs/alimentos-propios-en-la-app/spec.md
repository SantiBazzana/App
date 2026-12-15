# alimentos-propios-en-la-app

## ADDED Requirements

### Requirement: Crear alimento desde un escaneo
«Crear alimento» SHALL poder abrirse desde un escaneo con el código y un borrador de nombre, marca, valores por 100 g y porción. El código MUST mostrarse como dato fijo y los valores precargados MUST poder editarse antes de guardar. El aviso de kcal y macros SHALL aplicarse igual que en la carga a mano.

#### Scenario: Valores precargados
- **WHEN** el formulario llega desde un producto incompleto con 380 kcal y 6 g de proteínas por 100 g
- **THEN** muestra esos valores con porción de 100 g y pide los que faltan

#### Scenario: Editar el código
- **WHEN** el socio abre un alimento propio guardado desde un escaneo
- **THEN** ve el código y puede quitarlo
