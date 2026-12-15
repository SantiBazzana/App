# codigo-de-barras-en-la-app Specification

## Purpose

TBD - created by archiving change c-45-codigo-barras-open-food-facts. Update Purpose after archive.

## Requirements

### Requirement: Escanear desde Agregar
La pantalla *Agregar a [momento]* SHALL ofrecer «Escanear código», que abre la cámara a pantalla completa para leer códigos de barras de productos, con linterna y la opción de escribir el código. Sin permiso de cámara MUST explicar cómo darlo y ofrecer escribir el código. Sin conexión MUST mostrar el aviso de sin conexión y no abrir la cámara.

#### Scenario: Leer un código
- **WHEN** el socio apunta a un código de barras
- **THEN** la app lo lee una sola vez y busca el producto

#### Scenario: Escribir el código
- **WHEN** el código está gastado y el socio elige escribirlo
- **THEN** carga los dígitos y la app busca igual

### Requirement: Producto encontrado
Si el producto está completo, la app SHALL abrir el detalle del alimento para elegir cantidad o porción y agregarlo al momento, igual que desde el buscador.

#### Scenario: Agregar un producto escaneado
- **WHEN** el socio escanea un yogur que está en la base
- **THEN** ve el detalle con su porción y lo agrega al desayuno

### Requirement: Producto incompleto o no encontrado
Si el producto no está o le faltan datos, la app SHALL abrir «Crear alimento» con el código y lo que haya precargado, explicando qué pasó, y al guardarlo SHALL agregarlo al momento como cualquier alimento propio. Desde ahí el socio MUST poder volver a escanear o buscar por nombre.

#### Scenario: No encontrado
- **WHEN** el socio escanea un producto que no está en ningún lado
- **THEN** ve «No encontramos este producto» y el formulario con el código, listo para cargar la etiqueta

#### Scenario: Incompleto
- **WHEN** Open Food Facts tiene el producto sin las grasas
- **THEN** ve el formulario con nombre, marca y los valores que haya, y un aviso de que complete lo que falta

#### Scenario: Segundo escaneo
- **GIVEN** el socio cargó un producto que no estaba
- **WHEN** lo vuelve a escanear otro día
- **THEN** la app lo encuentra al instante, sin pedir nada

### Requirement: Errores del escaneo
La app SHALL explicar en español y sin perder el momento elegido cuando el código no es válido, cuando se pasó el tope de consultas, y cuando Open Food Facts no responde, ofreciendo volver a escanear o buscar por nombre.

#### Scenario: Tope
- **WHEN** la consulta se rechaza por el tope
- **THEN** el socio ve que espere unos minutos o busque por nombre
