# analisis-de-comida-con-ia Specification

## Purpose

Análisis de una foto de comida con un modelo de visión: validación de la imagen y de la respuesta, valores de la base propia, preguntas por lo que no se ve, cola de reintentos y proveedor configurable (C-28).

## Requirements

### Requirement: Pedir el análisis de una foto
El socio SHALL poder pedir con su sesión el análisis de una foto de comida suya. El pedido MUST pasar por la reserva de la cuota diaria y, si se rechaza, MUST devolver ese código sin llamar al modelo. Pedir de nuevo una foto ya analizada MUST devolver el mismo resultado sin llamar al modelo ni consumir cuota. Sin la IA configurada en el servidor, MUST rechazarse sin consumir cuota.

#### Scenario: Análisis exitoso
- **GIVEN** un socio de "Cadena Norte" con IA encendida, los dos consentimientos y cuota disponible
- **WHEN** pide el análisis de su foto de un plato de milanesa con puré
- **THEN** recibe el estado `ok` y una lista de alimentos con gramos, kcal, proteínas, carbohidratos, grasas y confianza

#### Scenario: Cuota agotada
- **GIVEN** un socio que ya usó sus 3 análisis del día en la cadena
- **WHEN** pide otro análisis
- **THEN** se rechaza con `CUOTA_AGOTADA` y el modelo no se llama

#### Scenario: Sin sesión o foto ajena
- **WHEN** se pide el análisis sin sesión, o de la foto de otro socio
- **THEN** se rechaza con `SIN_SESION` o `FOTO_AJENA` y el modelo no se llama

#### Scenario: Pedido repetido
- **GIVEN** una foto con análisis `ok`
- **WHEN** el socio vuelve a pedir su análisis
- **THEN** recibe el mismo resultado, el modelo no se llama y la cuota no cambia

#### Scenario: IA sin configurar
- **GIVEN** un servidor sin proveedor ni modelo de visión configurados
- **WHEN** un socio pide un análisis
- **THEN** se rechaza con `IA_NO_CONFIGURADA` y no se reserva cuota

### Requirement: Imagen apta para el análisis
El servidor SHALL analizar solo imágenes JPEG cuyo lado mayor sea de 1024 px o menos. Otra imagen MUST terminar el análisis en `error` con `IMAGEN_INVALIDA`, sin llamar al modelo, y ese análisis MUST NO contar para la cuota. El servidor MUST leer la foto del bucket privado sin crear ninguna URL que salga del servidor.

#### Scenario: Imagen comprimida
- **WHEN** se analiza una foto JPEG de 1024 × 768 px
- **THEN** se envía al modelo

#### Scenario: Imagen demasiado grande
- **WHEN** se analiza una foto JPEG de 2048 × 1536 px
- **THEN** el análisis termina en `error` con `IMAGEN_INVALIDA`, el modelo no se llama y el socio recupera el lugar en la cuota

### Requirement: Respuesta del modelo validada
La respuesta del modelo SHALL validarse contra un esquema con nombre, gramos, kcal, proteínas, carbohidratos, grasas y confianza (0 a 1) por alimento. Si no lo cumple, el servidor MUST pedirla una sola vez más con un prompt de corrección; si tampoco cumple, el análisis MUST terminar en `error` con `JSON_INVALIDO`, sin pasar a la cola. Los dos pedidos MUST contar como un solo intento, con sus tokens y costo sumados.

#### Scenario: Corregido al segundo pedido
- **GIVEN** un modelo que primero devuelve texto que no es JSON y después un JSON válido
- **WHEN** se analiza la foto
- **THEN** el análisis termina `ok` con un intento y los tokens de los dos pedidos

#### Scenario: Inválido dos veces
- **GIVEN** un modelo que devuelve dos veces un JSON sin el campo de gramos
- **WHEN** se analiza la foto
- **THEN** el análisis termina en `error` con `JSON_INVALIDO`, no se reintenta y no cuenta para la cuota

### Requirement: Valores de la base propia
Cada alimento detectado SHALL buscarse entre los alimentos globales y los alimentos personales del socio en esa cadena. Con coincidencia, sus kcal y macros MUST calcularse con los valores por 100 g de la base y los gramos estimados, e indicar que vienen de la base y qué alimento es. Sin coincidencia MUST quedar con los valores del modelo, marcados como estimación del modelo. Los alimentos personales de otros socios y los alimentos borrados MUST NO usarse.

#### Scenario: Coincidencia con la base
- **GIVEN** el alimento global "Milanesa de carne" con 230 kcal cada 100 g
- **WHEN** el modelo detecta "milanesa de carne" de 180 g con 390 kcal
- **THEN** el resultado trae 414 kcal, marcado como de la base y con el id de "Milanesa de carne"

#### Scenario: Sin coincidencia
- **WHEN** el modelo detecta un alimento que no está en la base
- **THEN** el resultado trae los valores del modelo marcados como estimación

#### Scenario: Alimento personal ajeno
- **GIVEN** un alimento personal de otro socio con el mismo nombre que el detectado
- **WHEN** se cruza el resultado
- **THEN** no se usa ese alimento

### Requirement: Preguntas por lo que no se ve
Todo resultado con alimentos SHALL incluir las preguntas por aceite o manteca, salsas o aderezos y azúcar en bebidas. El modelo MAY marcar cuáles son más probables para destacarlas, pero MUST NO poder sacar ninguna.

#### Scenario: Plato sin aceite visible
- **WHEN** el modelo no marca ningún ingrediente oculto probable
- **THEN** el resultado igual trae las tres preguntas

### Requirement: Foto sin comida
Si el modelo no detecta alimentos, el análisis SHALL terminar `ok` con la indicación de que no hay alimentos y una lista vacía, para que la app ofrezca la carga manual.

#### Scenario: Foto de un paisaje
- **WHEN** se analiza una foto sin comida
- **THEN** el análisis termina `ok`, indica que no hay alimentos y no trae ítems

### Requirement: Cola de reintentos
Si el modelo no responde en 30 segundos, responde con límite de uso o error del servidor, o falla la red, el análisis SHALL quedar `reintentando` y el pedido MUST responder que se está reintentando. El servidor MUST retomarlo solo: el 2.º intento al minuto del 1.º y el 3.º a los 5 minutos del 2.º. Si el 3.er intento falla, MUST terminar en `error` con `REINTENTOS_AGOTADOS`. Los reintentos MUST NO consumir cuota, y dos procesos MUST NO tomar el mismo análisis a la vez.

#### Scenario: Timeout y éxito en el reintento
- **GIVEN** un modelo que no responde en 30 s en el primer intento y responde bien en el segundo
- **WHEN** el socio pide el análisis y pasa un minuto
- **THEN** el pedido responde `reintentando`, después el análisis queda `ok` con 2 intentos y los tokens de ambos

#### Scenario: Tres fallos
- **GIVEN** un modelo que falla con error del servidor tres veces
- **WHEN** se agotan los intentos
- **THEN** el análisis termina en `error` con `REINTENTOS_AGOTADOS` y el socio recupera el lugar en la cuota

### Requirement: Revalidar antes de reintentar
Antes de cada reintento el servidor SHALL volver a verificar foto, cadena activa, IA encendida y consentimientos. Si ya no se cumplen, el análisis MUST terminar en `error` con el código de rechazo, sin llamar al modelo.

#### Scenario: Consentimiento retirado durante la espera
- **GIVEN** un análisis `reintentando`
- **WHEN** el socio retira `fotos_ia` antes del reintento
- **THEN** el reintento no llama al modelo y el análisis termina en `error` con `SIN_CONSENTIMIENTO`

### Requirement: Proveedor de visión configurable
El proveedor y el modelo de visión SHALL elegirse con variables de entorno del servidor, sin cambiar código. Las claves de los proveedores MUST existir solo en el servidor. El costo de cada pedido MUST calcularse con los tokens que informa el proveedor y el precio vigente del modelo, y un modelo sin precio conocido MUST NO poder usarse. Un proveedor simulado MUST poder usarse solo en entornos locales y de prueba.

#### Scenario: Cambio de modelo
- **WHEN** se cambian las variables de proveedor y modelo y se reinicia la función
- **THEN** los análisis nuevos guardan el modelo nuevo y su costo

#### Scenario: Modelo sin precio
- **WHEN** se configura un modelo que no está en la tabla de precios
- **THEN** la función no analiza y responde `IA_NO_CONFIGURADA`
