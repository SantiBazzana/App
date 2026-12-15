# alimentos-propios-en-la-app Specification

## Purpose

Alimentos y recetas propios del socio en la app: "Mis alimentos y recetas" desde Nutrición, alimentos cargados por porción como en la etiqueta (con aviso si kcal y macros no coinciden), recetas con ingredientes en gramos y porciones, y su uso en el diario desde Agregar, donde también se crean. Solo con conexión en esta versión (C-24).

## Requirements

### Requirement: Mis alimentos y recetas
La app SHALL tener la pantalla "Mis alimentos y recetas", a la que se entra desde Nutrición, con las recetas y los alimentos propios no dados de baja del socio en esa cadena y las acciones de crear, editar y dar de baja.

#### Scenario: Sin nada creado
- **WHEN** el socio entra sin alimentos ni recetas propios
- **THEN** ve las dos secciones vacías con la explicación y los botones para crear

#### Scenario: Dar de baja un alimento
- **WHEN** el socio da de baja un alimento propio
- **THEN** deja de aparecer en la lista y en la búsqueda de Agregar

### Requirement: Alimento propio por porción de referencia
La app SHALL pedir el nombre, una porción de referencia (nombre y gramos, 100 g por defecto) y las kcal, proteínas, carbohidratos y grasas de esa porción, con marca, fibra, azúcares y sodio opcionales. SHALL guardar los valores convertidos a 100 g y la porción, para cargarla después con un toque.

#### Scenario: Valores de la etiqueta
- **WHEN** el socio guarda "Alfajor de maicena" con porción "unidad" de 50 g y 230 kcal
- **THEN** el alimento queda con 460 kcal cada 100 g y la porción "unidad" de 50 g

#### Scenario: Fuera de los límites
- **WHEN** carga 100 kcal en una porción de 10 g
- **THEN** ve que supera las 900 kcal cada 100 g y no se guarda

### Requirement: Aviso de kcal y macros
La app SHALL avisar, sin impedir guardar, cuando las kcal cargadas se alejan más del 15 % de las que surgen de los macros (P·4 + C·4 + G·9).

#### Scenario: Diferencia grande
- **WHEN** carga 300 kcal con 10 g de proteínas, 20 g de carbohidratos y 5 g de grasas (165 kcal por macros)
- **THEN** ve el aviso y puede guardar igual

### Requirement: Receta con ingredientes y porciones
La app SHALL permitir armar una receta con nombre, cantidad de porciones (1 a 100) e ingredientes del catálogo o propios en gramos (hasta 50), mostrando los valores por porción mientras se edita.

#### Scenario: Valores por porción
- **WHEN** arma una receta de 4 porciones con 400 g de un alimento de 100 kcal cada 100 g y 200 g de otro de 50 kcal cada 100 g
- **THEN** ve 150 g y 125 kcal por porción antes de guardar

#### Scenario: Receta sin ingredientes
- **WHEN** intenta guardar una receta sin ingredientes
- **THEN** ve que falta al menos uno y no se guarda

### Requirement: Recetas en Agregar
Al buscar en Agregar, la app SHALL mostrar primero las recetas del socio que coinciden y después los alimentos. Una receta SHALL cargarse de a ½ porción con vista previa de kcal y macros.

#### Scenario: Agregar una receta
- **WHEN** el socio busca "tarta", elige "Tarta de verdura" (4 porciones, 250 kcal por porción) y agrega 1½ porción a la cena
- **THEN** ve 375 kcal en la vista previa y la cena suma ese ítem

### Requirement: Crear desde Agregar
Desde Agregar, la app SHALL permitir crear un alimento o una receta y, al guardarlo, abrir su detalle para sumarlo a la comida que se estaba cargando.

#### Scenario: Alimento que no está
- **WHEN** el socio crea un alimento desde Agregar en la merienda
- **THEN** al guardar ve su detalle con "Agregar a Merienda"

### Requirement: Sin conexión en alimentos y recetas
Sin conexión, los formularios SHALL avisarlo y deshabilitar guardar, conservando lo tipeado.

#### Scenario: Guardar sin conexión
- **WHEN** el socio toca "Guardar" en una receta sin conexión
- **THEN** ve el aviso y la receta conserva lo cargado

### Requirement: Crear alimento desde un escaneo
«Crear alimento» SHALL poder abrirse desde un escaneo con el código y un borrador de nombre, marca, valores por 100 g y porción. El código MUST mostrarse como dato fijo y los valores precargados MUST poder editarse antes de guardar. El aviso de kcal y macros SHALL aplicarse igual que en la carga a mano.

#### Scenario: Valores precargados
- **WHEN** el formulario llega desde un producto incompleto con 380 kcal y 6 g de proteínas por 100 g
- **THEN** muestra esos valores con porción de 100 g y pide los que faltan

#### Scenario: Editar el código
- **WHEN** el socio abre un alimento propio guardado desde un escaneo
- **THEN** ve el código y puede quitarlo
