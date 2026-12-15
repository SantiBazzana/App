# Design

## Context

Ver proposal.md (Why). Lo que ya existe y se reutiliza:

- `alimento` ya tiene `codigo_barras` (8–14 dígitos, no único, indexado) y la fuente `open_food_facts` en el enum desde C-20, pero nada los escribe todavía salvo el importador.
- `guardar_alimento_personal` (C-24) crea el alimento propio con una porción de referencia; no recibe código.
- `admin_plataforma_guardar_alimento` (C-44) crea y edita globales con fuente `plataforma`; no recibe código.
- `EscanerQr` (C-07/C-38) envuelve `expo-camera`, que ya lee códigos de barras y funciona en Expo Go.
- `buscar_alimentos` define quién ve qué: globales para cualquiera con sesión, propios solo del dueño en su cadena.
- La API de producto de Open Food Facts (`/api/v2/product/{código}`) responde sin cuenta; la búsqueda ya pide cuenta, así que solo se usa la consulta por código.

## Goals / Non-Goals

**Goals**: escanear y registrar en un toque cuando el producto está; dejarlo cargado para la próxima vez cuando no está; medir cuánto sirve sin datos de los socios.

**Non-Goals**: leer la tabla con IA (change aparte, después de C-28b); aportar a Open Food Facts; refrescar productos ya guardados; escaneo sin conexión.

## Decisions

### D1. Botón en Agregar y escáner a pantalla completa
«Escanear código» va en *Agregar a [momento]*, junto a la entrada de foto. Abre `/nutricion/escanear` con `EscanerQr` en variante pantalla, ampliado con `tipos` (por defecto `["qr"]`; acá `ean13`, `ean8`, `upc_a`, `upc_e`), linterna y «Escribir el código».
*Alternativa*: un botón dentro del buscador. Se descarta porque el buscador ya tiene limpiar y en pantallas chicas queda apretado.

### D2. Normalización y validación en `packages/shared`
`normalizarCodigoBarras(texto)` acepta 8, 12 o 13 dígitos (UPC-E de 8 se expande a UPC-A), valida el dígito verificador GS1 y devuelve la forma canónica: EAN-8 o EAN-13 (UPC-A con un 0 adelante). Lo usan la app, la Edge Function y los tests de paridad de la base (la RPC valida solo el formato `^[0-9]{8}$|^[0-9]{13}$`). Código inválido → «Ese código no parece válido» sin consultar nada.

### D3. Dos pasos: RPC primero, Edge Function solo si hace falta
1. La app llama `buscar_por_codigo_barras(p_gimnasio, p_codigo)` (security invoker, mismas condiciones que `buscar_alimentos`). Devuelve primero el alimento propio del socio con ese código en esa cadena y, si no hay, el global no borrado (verificado antes que no verificado, después el más reciente).
2. Si no hay nada, la app llama la Edge Function `buscar-codigo-barras`.

Así el segundo escaneo y los productos ya guardados no pagan el arranque de la función ni consultan afuera.
*Alternativa*: todo por la Edge Function. Más simple del lado de la app, pero más lenta y gasta tope en productos que ya tenemos.

### D4. Edge Function `buscar-codigo-barras`
- Autentica al socio con su JWT y repite la consulta de D3 (otro socio pudo haberlo guardado recién).
- Exige el tope (D6) antes de salir a internet.
- `GET https://world.openfoodfacts.org/api/v2/product/{código}?fields=product_name,product_name_es,generic_name_es,brands,categories_tags,nutriments,serving_quantity,serving_quantity_unit` con `User-Agent` de `OFF_USER_AGENT` (variable de entorno, sin datos de personas) y timeout de 6 s.
- Mapea con `mapearProductoOpenFoodFacts` de `packages/shared` (D5).
- **Completo**: lo guarda como global con `guardar_alimento_open_food_facts` (solo service role, idempotente por `(fuente, fuente_ref = código)`) y devuelve el alimento.
- **Incompleto**: no guarda nada en la base global; devuelve lo que haya para precargar el formulario.
- **No encontrado** o error de Open Food Facts: devuelve `no_encontrado` o `no_disponible` (este último no cuenta como no encontrado en las métricas).
- Registra la métrica (D7).

### D5. Qué es «completo» y cómo se mapea
Completo = nombre y kcal, proteínas, carbohidratos y grasas por 100 g dentro de los rangos de la base. Nombre: `product_name_es`, si no `product_name`, si no `generic_name_es` (hasta 120 caracteres). Marca: la primera de `brands` (hasta 80). kcal: `energy-kcal_100g` o, si falta, `energy-kj_100g / 4.184`. Sodio: `sodium_100g × 1000` mg. Fibra y azúcares si vienen. Porción: si `serving_quantity` es un número de 1 a 2000 en gramos (o mililitros, que se toman como gramos), se crea la porción «porción». Categoría: reglas simples sobre `categories_tags` (lácteos, bebidas, snacks, galletitas → snacks, dulces → azúcares y dulces, cereales, carnes, aceites, etc.); si no matchea, `otros`.

### D6. Tope de 30 consultas cada 10 minutos por socio
Tabla `consulta_codigo_barras (usuario_id, creado_en)` sin código ni producto. La Edge Function inserta y cuenta con la service role (`registrar_consulta_codigo_barras`, que lanza `DEMASIADAS_CONSULTAS` al pasar el tope). Un job de pg_cron borra las filas de más de un día. RLS forzada y sin políticas para usuarios. Solo cuentan las consultas que salen a Open Food Facts (D3 paso 2).
*Por qué*: Open Food Facts pide no pasar de 100 consultas de producto por minuto en total; el tope evita que un socio o un error de la app lo agoten.

### D7. Métricas anónimas
Tabla `metrica_codigo_barras (fecha, origen, resultado, cantidad)` con `origen ∈ {propio, base, open_food_facts}` y `resultado ∈ {completo, incompleto, no_encontrado}`; única por `(fecha, origen, resultado)` con suma. No guarda usuario, cadena ni código. La RPC de D3 suma `propio`/`base` cuando encuentra; la Edge Function suma `open_food_facts`. Solo la lee la superadministradora vía RPC.

### D8. Códigos que cargaron los socios (lista anónima con k ≥ 3)
`admin_plataforma_codigos_pendientes()` (security definer, solo superadmin) agrupa los alimentos propios no borrados con código que no tienen global con ese código, y devuelve solo los que cargaron **al menos 3 socios distintos**: código, nombre más repetido, marca más repetida, mediana de kcal y macros por 100 g, cantidad de socios. Nunca devuelve quiénes ni de qué cadena. La superadministradora abre «Crear alimento global» precargado y lo revisa; al guardarlo con el código, sale de la lista.
*Por qué k ≥ 3*: con uno solo, el nombre que tipeó un socio podría identificarlo o contener algo personal; con tres, el dato es del producto.
*Alternativa*: promover automático al llegar a 3. Se descarta: un error de carga contaminaría la base de todos.

### D9. Atribución
El detalle del alimento muestra «Datos de Open Food Facts (ODbL)» con enlace a la ficha del producto cuando la fuente es `open_food_facts`. La revisión de la licencia (atribución y uso de la base guardada) queda para C-49.

### D10. «Crear alimento» precargado
`/nutricion/alimento-propio` acepta `codigo` y un borrador (nombre, marca, valores por 100 g, porción) en un store efímero (Zustand), no en la URL. Muestra el código como dato fijo y un aviso: «No encontramos este producto» o «Faltan datos de este producto: completalos con la etiqueta». Los valores precargados llegan por 100 g; la porción de referencia queda en 100 g salvo que haya porción. `guardar_alimento_personal` acepta `codigoBarras` (canónico, D2); un mismo socio puede tener solo un alimento propio activo por código y cadena (si ya existe, se edita ese).

### D11. Sin conexión
Sin red, el botón muestra el aviso de sin conexión existente y no abre la cámara.

## Risks / Trade-offs

- [Cobertura baja en marcas chicas] → D10 deja el producto cargado para el socio; D7 mide; D8 lleva lo más cargado a la base global.
- [Datos de Open Food Facts con errores] → se guardan sin verificar; la superadministradora corrige o borra desde la plataforma (C-44) y lo editado no se pisa (catalogo-global).
- [Open Food Facts caído o lento] → timeout de 6 s y `no_disponible` con «Escribí el nombre» para seguir con el buscador.
- [Licencia ODbL] → atribución desde el día uno y revisión legal en C-49 antes del lanzamiento.
- [Reidentificación por la lista de pendientes] → k ≥ 3, sin cadena ni usuarios, mediana en lugar de valores individuales.

## Migration Plan

Migración aditiva: dos tablas nuevas, un job de pg_cron, RPC nuevas, `codigo_barras` en dos RPC existentes y un índice único parcial `(usuario_id, gimnasio_id, codigo_barras)` para propios no borrados. Variable nueva `OFF_USER_AGENT` en `.env.example` y en los secretos de las Edge Functions. Vuelta atrás: quitar la función, las tablas y las RPC nuevas, y restaurar las dos RPC.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-15)
- Mockups: `mockups/`
- Approval: approved (2026-12-15, by user)
- Preview: rendered (2026-12-15, `mockups/previews/`)
- Visual verify: passed con diferencias menores (2026-12-15, `mockups/verify/`)
