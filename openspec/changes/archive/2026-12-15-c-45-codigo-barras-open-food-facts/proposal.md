# Proposal

## Why

Registrar un producto envasado hoy obliga a buscarlo por nombre o a copiar la tabla nutricional a mano. Escanear el código de barras lo resuelve en un toque cuando el producto está en Open Food Facts (US-110, RN-AL-02). Open Food Facts tiene más de 10 000 productos con código argentino (prefijo 779), 8500 de ellos con la tabla completa (consulta del 2026-12-15), pero las marcas chicas y de supermercado fallan seguido: por eso el caso «no está» tiene que dejar el producto cargado para la próxima vez y medirse.

## What Changes

- Botón «Escanear código» en *Agregar a [momento]*: cámara a pantalla completa (EAN-13, EAN-8, UPC-A, UPC-E) con linterna y opción de escribir el código.
- Búsqueda en orden: alimentos propios del socio con ese código → base global → Open Food Facts. La consulta a Open Food Facts la hace una Edge Function nueva; el producto encontrado queda guardado como alimento global (`fuente = open_food_facts`, sin verificar) y sirve para todas las cadenas.
- Producto encontrado y completo: abre el detalle del alimento listo para elegir cantidad, con la atribución «Datos de Open Food Facts (ODbL)».
- Producto incompleto o no encontrado: abre «Crear alimento» con lo que haya precargado y el código; al guardarlo, el próximo escaneo del mismo socio lo encuentra al instante.
- Porción «porción» con los gramos que informa Open Food Facts, si los informa.
- Tope de 30 consultas a Open Food Facts cada 10 minutos por socio; hace falta conexión.
- Panel de la plataforma: página «Códigos de barras» con las métricas de escaneo (encontrado completo, incompleto, no encontrado) sin datos de socios, y una lista anónima de códigos que cargaron al menos 3 socios y no están en la base global, para que la superadministradora los cree como alimento global.
- El alimento global de la plataforma acepta código de barras.

## Capabilities

### New Capabilities
- `codigo-de-barras`: lectura y normalización del código, orden de búsqueda, consulta y guardado desde Open Food Facts, tope de consultas, atribución y métricas anónimas de escaneo.
- `codigo-de-barras-en-la-app`: escáner en Agregar, resultados encontrado, incompleto y no encontrado, y la carga del producto con el código.

### Modified Capabilities
- `alimentos-y-recetas`: el alimento personal guarda un código de barras opcional.
- `alimentos-propios-en-la-app`: «Crear alimento» puede venir precargado desde un escaneo y muestra el código.
- `catalogo-global`: el alimento global de la plataforma acepta código de barras; los productos de Open Food Facts se pueden editar y verificar como cualquier global.
- `plataforma-superadmin`: página «Códigos de barras» con métricas y códigos cargados por socios.

## Impact

- **Base**: migración nueva: `codigo_barras` en `guardar_alimento_personal` y `admin_plataforma_guardar_alimento`; RPC `buscar_por_codigo_barras`; guardado del producto de Open Food Facts solo para la service role; tabla de consultas por socio para el tope (se limpia sola) y tabla de métricas diarias sin usuario ni código; RPC de superadmin para métricas y códigos pendientes (k ≥ 3). pgTAP de aislamiento y del tope.
- **Edge Function**: `buscar-codigo-barras` (consulta a Open Food Facts con `User-Agent` propio, timeout, mapeo de nutrientes, guardado como global).
- **Shared**: validación y normalización de códigos (dígito verificador, UPC-E → UPC-A → EAN-13), mapeo de nutrientes de Open Food Facts, Zod de la respuesta, textos.
- **Móvil**: escáner reutilizando `EscanerQr` de C-38 con tipos de código de barras; pantallas de resultado; «Crear alimento» precargado.
- **Web**: página `/plataforma/codigos-de-barras`; campo de código en el alimento global.
- **KB**: modelo de datos (alimento, tablas nuevas), RN-AL-02 (atribución), integraciones, US-110.
- **Legal**: la licencia ODbL de Open Food Facts (atribución y uso de la base guardada) se revisa en C-49.

Fuera de alcance: leer la tabla nutricional con IA cuando el producto no está (change aparte, después de C-28b), aportar productos de vuelta a Open Food Facts, escaneo sin conexión.
