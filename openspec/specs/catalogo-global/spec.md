# catalogo-global Specification

## Purpose

TBD - created by archiving change c-44-superadmin-plataforma-ui. Update Purpose after archive.

## Requirements

### Requirement: Ejercicios globales
El superadministrador SHALL poder listar, buscar (sin distinguir acentos ni mayúsculas), crear, editar y borrar los ejercicios globales. El borrado MUST ser lógico: el ejercicio deja de ofrecerse en las bibliotecas, pero las rutinas, plantillas y entrenamientos que lo usan MUST seguir mostrándolo. Los datos MUST cumplir las mismas reglas que al crearlos por cualquier otro camino (nombre de hasta 80 caracteres sin repetirse, músculo primario fuera de los secundarios, tipo de registro válido). Nadie más que el superadministrador MUST poder escribir un ejercicio global.

#### Scenario: Crear un ejercicio global
- **WHEN** la superadministradora crea "Remo con barra T" con equipamiento barra, músculo primario dorsales y tipo peso y repeticiones
- **THEN** el ejercicio aparece en la biblioteca de todas las cadenas

#### Scenario: Nombre repetido
- **WHEN** crea un ejercicio global con el nombre de otro, sin distinguir acentos ni mayúsculas
- **THEN** se rechaza y se informa que el nombre ya existe

#### Scenario: Borrar uno en uso
- **GIVEN** un ejercicio global que está en rutinas y en entrenamientos de socios
- **WHEN** la superadministradora lo borra
- **THEN** ya no se ofrece al armar rutinas nuevas, y las rutinas y el historial lo siguen mostrando

#### Scenario: Jefe intenta editar un global
- **WHEN** el Jefe de Administradores llama a la operación de guardar un ejercicio global
- **THEN** la base la rechaza con `SIN_PERMISO`

### Requirement: Alimentos globales
El superadministrador SHALL poder listar, buscar, crear, editar y borrar los alimentos globales con sus macros por 100 g y sus porciones, y marcarlos o desmarcarlos como verificados. Un alimento creado desde la plataforma MUST tener la fuente `plataforma`. El borrado MUST ser lógico: los registros de comida que lo usan MUST seguir mostrándolo. Los valores MUST estar dentro de los rangos de la base (por ejemplo, hasta 900 kcal por 100 g). Nadie más que el superadministrador MUST poder escribir un alimento global.

#### Scenario: Corregir macros
- **WHEN** la superadministradora cambia las proteínas de "Milanesa de ternera" de 18 a 22 g por 100 g
- **THEN** los socios ven el valor nuevo al elegir ese alimento, y sus registros anteriores conservan lo que registraron

#### Scenario: Valor fuera de rango
- **WHEN** carga un alimento con 1200 kcal por 100 g
- **THEN** se rechaza con un mensaje que indica el rango permitido

#### Scenario: Verificar
- **WHEN** marca un alimento de fuente `usda` como verificado
- **THEN** la biblioteca de los socios lo muestra como verificado

### Requirement: Lo editado en la plataforma no lo pisa el importador
Un ejercicio o un alimento global creado o editado desde la plataforma MUST quedar marcado, y los importadores de catálogo MUST dejarlo como está e informarlo entre los omitidos, igual que a los borrados.

#### Scenario: Reimportar con un ejercicio editado
- **GIVEN** el ejercicio global "press-banca" editado en la plataforma
- **WHEN** se vuelve a correr la importación de ejercicios con esa clave y otros datos
- **THEN** "press-banca" conserva lo editado y aparece en los omitidos

#### Scenario: Reimportar sin ediciones
- **GIVEN** un alimento global que nadie editó en la plataforma
- **WHEN** se vuelve a correr la importación de alimentos con valores corregidos
- **THEN** el alimento se actualiza como hasta ahora

### Requirement: Código de barras en alimentos globales
El superadministrador SHALL poder cargar, cambiar o quitar el código de barras de un alimento global, en forma canónica. Los alimentos con fuente `open_food_facts` SHALL poder editarse, verificarse y borrarse como cualquier global, y lo editado MUST NOT pisarse al volver a escanear ese código.

#### Scenario: Corregir un producto de Open Food Facts
- **GIVEN** un producto guardado desde Open Food Facts con las proteínas mal
- **WHEN** la superadministradora las corrige
- **THEN** los socios que lo escanean reciben el valor corregido

#### Scenario: Borrar un producto
- **WHEN** la superadministradora borra un producto de Open Food Facts
- **THEN** escanearlo ya no lo devuelve y los registros anteriores lo siguen mostrando
