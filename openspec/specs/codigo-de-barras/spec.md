# codigo-de-barras Specification

## Purpose

TBD - created by archiving change c-45-codigo-barras-open-food-facts. Update Purpose after archive.

## Requirements

### Requirement: Códigos válidos y forma canónica
El sistema SHALL aceptar códigos EAN-13, EAN-8, UPC-A y UPC-E, validar su dígito verificador y guardarlos y buscarlos en forma canónica: EAN-8 o EAN-13 (un UPC-A se guarda con un 0 adelante y un UPC-E se expande antes). Un código inválido MUST rechazarse sin consultar ninguna fuente.

#### Scenario: UPC-A y EAN-13 del mismo producto
- **GIVEN** un alimento guardado con el código 0012345678905
- **WHEN** el socio escanea el UPC-A 012345678905
- **THEN** encuentra ese alimento

#### Scenario: Dígito verificador incorrecto
- **WHEN** el socio escribe 7790580143702
- **THEN** ve que el código no es válido y no se consulta Open Food Facts

### Requirement: Orden de búsqueda
Al buscar un código, el sistema SHALL devolver primero el alimento propio activo del socio con ese código en la cadena de su app; si no hay, el alimento global activo con ese código (verificado antes que no verificado); y solo si no hay ninguno, MUST consultar Open Food Facts. Un socio MUST NOT ver los alimentos propios de otro socio al buscar un código.

#### Scenario: El propio gana sobre el global
- **GIVEN** un global y un alimento propio del socio con el mismo código
- **WHEN** el socio lo escanea
- **THEN** recibe su alimento propio

#### Scenario: Propio de otro socio
- **GIVEN** un alimento propio de otro socio con el código 7790040000018
- **WHEN** el socio escanea ese código
- **THEN** no lo recibe y la búsqueda sigue por la base global y Open Food Facts

### Requirement: Producto de Open Food Facts
Un producto de Open Food Facts con nombre y kcal y macros por 100 g dentro de los rangos SHALL guardarse como alimento global con fuente `open_food_facts`, sin verificar, con el código y su porción en gramos si la informa. Cada código MUST guardarse una sola vez. Si le falta algún dato, MUST NOT guardarse y SHALL devolverse lo que tenga para que el socio lo complete.

#### Scenario: Producto completo
- **WHEN** el socio escanea un producto que Open Food Facts tiene con su tabla completa y porción de 30 g
- **THEN** queda un alimento global con fuente Open Food Facts, el código y la porción «porción» de 30 g, y el socio lo recibe

#### Scenario: Producto incompleto
- **WHEN** Open Food Facts devuelve el producto sin grasas por 100 g
- **THEN** no se guarda en la base global y el socio recibe nombre, marca y los valores que haya, marcado como incompleto

#### Scenario: Dos socios escanean el mismo producto nuevo
- **WHEN** dos socios escanean a la vez un código que no estaba guardado
- **THEN** queda un solo alimento global con ese código

#### Scenario: Open Food Facts no responde
- **WHEN** Open Food Facts tarda más de 6 segundos o responde con error
- **THEN** el socio ve que no se pudo consultar y puede buscar por nombre

### Requirement: Tope de consultas
El sistema MUST permitir hasta 30 consultas a Open Food Facts cada 10 minutos por socio y rechazar las siguientes con `DEMASIADAS_CONSULTAS`. Las búsquedas que se resuelven con la base propia MUST NOT contar. El registro del tope MUST NOT guardar el código ni el producto y MUST borrarse al día.

#### Scenario: Consulta 31
- **GIVEN** un socio con 30 consultas a Open Food Facts en los últimos 10 minutos
- **WHEN** escanea un código que no está en la base
- **THEN** ve que tiene que esperar unos minutos

#### Scenario: Productos ya guardados
- **GIVEN** un socio con 30 consultas en los últimos 10 minutos
- **WHEN** escanea un código que ya está en la base global
- **THEN** lo recibe normalmente

### Requirement: Atribución de la fuente
Un alimento con fuente `open_food_facts` SHALL mostrarse con la atribución «Datos de Open Food Facts (ODbL)» y un enlace a la ficha del producto.

#### Scenario: Detalle de un producto escaneado
- **WHEN** el socio abre un alimento que vino de Open Food Facts
- **THEN** ve la atribución con el enlace

### Requirement: Métricas anónimas de escaneo
El sistema SHALL contar por día cuántos escaneos terminan en producto completo, incompleto o no encontrado, y si se resolvieron con un alimento propio, con la base o con Open Food Facts. Las métricas MUST NOT guardar el socio, la cadena ni el código, y solo la superadministradora MUST poder leerlas.

#### Scenario: Un escaneo no encontrado
- **WHEN** un socio escanea un código que no está en ningún lado
- **THEN** la métrica del día suma un «no encontrado» en Open Food Facts sin ningún dato del socio

#### Scenario: Admin de un gimnasio
- **WHEN** un admin o un entrenador intenta leer las métricas de escaneo
- **THEN** la base lo rechaza
