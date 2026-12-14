# fotos-de-comida-con-ia Specification

## Purpose

TBD - created by archiving change c-27-db-ia-analisis-fotos-bucket. Update Purpose after archive.

## Requirements

### Requirement: Fotos de comida privadas del titular
Las fotos de comida SHALL guardarse en el bucket privado `fotos-comida`, en la ruta `<usuario_id>/<gimnasio_id>/<foto_id>.jpg` que se deduce de su registro en `foto_comida`. Solo el titular MUST poder ver sus fotos y sus análisis. Ningún entrenador, admin de sede, Jefe de Administradores, superadministrador ni usuario anónimo MUST leer filas de `foto_comida` o `analisis_ia` ni archivos del bucket, de su cadena o de otra.

#### Scenario: El titular ve su foto
- **GIVEN** un socio de "Cadena Norte" con `registro_nutricional` vigente y una foto de comida guardada
- **WHEN** pide su foto y el análisis de esa foto
- **THEN** obtiene la fila, el análisis y una URL firmada de la imagen

#### Scenario: El personal no ve fotos de comida
- **GIVEN** una foto de comida de un socio de "Cadena Norte"
- **WHEN** el Jefe de Administradores, un admin de sede o un entrenador de "Cadena Norte", o el superadministrador, consulta `foto_comida`, `analisis_ia` o el bucket
- **THEN** no obtiene ninguna fila ni ningún archivo

#### Scenario: Otro socio u otra cadena
- **WHEN** otro socio de "Cadena Norte" o cualquier rol de "Cadena Sur" intenta leer, cambiar o borrar la foto o su análisis
- **THEN** no lee nada y ninguna operación afecta la foto

### Requirement: Subir una foto para analizar
El titular SHALL poder registrar una foto de comida y subir su archivo solo si es socio activo de la cadena, la cadena está activa, la cadena tiene el análisis con IA encendido y tiene vigentes los consentimientos `registro_nutricional` y `fotos_ia`. El archivo MUST subirse en la ruta de una foto ya registrada por él, MUST ser JPEG de hasta 2 MB y MUST NO poder reemplazarse.

#### Scenario: Subida permitida
- **GIVEN** un socio con IA encendida en su cadena y los dos consentimientos vigentes
- **WHEN** registra una foto y sube el archivo a su ruta
- **THEN** la foto queda guardada

#### Scenario: Sin consentimiento fotos_ia
- **GIVEN** un socio sin `fotos_ia` vigente
- **WHEN** intenta registrar o subir una foto
- **THEN** se rechaza

#### Scenario: Cadena sin IA
- **GIVEN** una cadena con el análisis con IA apagado
- **WHEN** un socio intenta registrar o subir una foto
- **THEN** se rechaza

#### Scenario: Archivo sin registro
- **WHEN** el socio sube un archivo a su carpeta en una ruta que no corresponde a ninguna foto suya registrada
- **THEN** se rechaza

#### Scenario: Reemplazar una foto
- **WHEN** el socio intenta sobrescribir el archivo de una foto ya subida
- **THEN** se rechaza

### Requirement: URLs firmadas cortas
Las imágenes de `fotos-comida` SHALL servirse solo con URLs firmadas que venzan en 10 minutos como máximo. La app y las funciones del servidor MUST usar la constante compartida de 600 segundos. Una URL vencida MUST dejar de servir la imagen.

#### Scenario: URL vencida
- **GIVEN** una URL firmada de una foto de comida
- **WHEN** se usa después de su vencimiento
- **THEN** no devuelve la imagen

#### Scenario: Exportación
- **WHEN** el socio exporta sus datos
- **THEN** las fotos de comida del archivo vienen con URLs firmadas de 10 minutos

### Requirement: Retiro de consentimiento e IA apagada
Retirar `registro_nutricional` MUST cortar en la consulta siguiente el acceso a las fotos y análisis, sin borrarlos. Retirar `fotos_ia` o que la cadena apague la IA MUST impedir fotos y análisis nuevos, pero las fotos ya guardadas MUST seguir visibles para el titular mientras tenga `registro_nutricional` vigente.

#### Scenario: Retira registro_nutricional
- **GIVEN** un socio con fotos de comida
- **WHEN** retira `registro_nutricional`
- **THEN** ya no puede leer sus fotos ni pedir URLs firmadas, y las fotos siguen en la base

#### Scenario: Retira fotos_ia
- **GIVEN** un socio con fotos de comida
- **WHEN** retira `fotos_ia`
- **THEN** sigue viendo sus fotos, pero no puede subir otra ni pedir un análisis

#### Scenario: Vuelve a otorgar
- **WHEN** el socio vuelve a otorgar el consentimiento retirado
- **THEN** recupera el acceso a las fotos que tenía

### Requirement: Borrar mis fotos
El titular SHALL poder borrar sus fotos de comida (registro y archivo) mientras tenga `registro_nutricional` vigente, aunque haya retirado `fotos_ia` o la cadena tenga la IA apagada. Sin `registro_nutricional` vigente MUST valer lo de todos los datos de nutrición: no accede a ninguna fila ni archivo hasta volver a otorgarlo, y puede borrarlo todo con "Borrar mi cuenta". Borrar una foto MUST borrar sus análisis.

#### Scenario: Borra con la IA apagada
- **GIVEN** un socio con `registro_nutricional` vigente, sin `fotos_ia` y en una cadena con la IA apagada
- **WHEN** borra una foto suya
- **THEN** desaparecen la fila, sus análisis y el archivo

#### Scenario: Sin registro_nutricional
- **GIVEN** un socio que retiró `registro_nutricional`
- **WHEN** intenta borrar una foto suya
- **THEN** no se borra nada (no la ve), hasta que vuelva a otorgar el consentimiento

### Requirement: Vincular la foto a una comida
Una foto SHALL poder vincularse a una sola comida del titular, de la misma cadena y no borrada. La persona, la cadena y la ruta de una foto MUST NO poder cambiarse.

#### Scenario: Comida ajena
- **WHEN** el socio intenta vincular su foto a una comida de otra persona o de otra cadena
- **THEN** se rechaza

#### Scenario: Dos fotos para una comida
- **GIVEN** una comida que ya tiene foto
- **WHEN** el socio vincula otra foto a esa comida
- **THEN** se rechaza

### Requirement: Cuota diaria de análisis
Cada socio SHALL poder pedir hasta 3 análisis por día en cada cadena con IA encendida. El día MUST ser el de la zona horaria de la cadena, calculado por el servidor. La reserva MUST ser atómica: pedidos simultáneos no pueden superar el tope. Un análisis que terminó en `error` MUST NO contar; los reintentos de un mismo análisis MUST NO consumir cuota; pedir de nuevo el análisis de una foto que ya tiene uno vigente MUST devolver ese mismo análisis. Un lugar consumido MUST seguir contando aunque después se borre la foto o su análisis, sea por el titular o por la limpieza diaria.

#### Scenario: Cuarto análisis del día
- **GIVEN** un socio con 3 análisis reservados hoy en su cadena
- **WHEN** pide un cuarto
- **THEN** se rechaza con `CUOTA_AGOTADA`

#### Scenario: Pedidos simultáneos
- **GIVEN** un socio con 2 análisis hoy
- **WHEN** llegan dos pedidos al mismo tiempo
- **THEN** se reserva uno solo y el otro recibe `CUOTA_AGOTADA`

#### Scenario: Un error devuelve el lugar
- **GIVEN** un socio con 3 análisis hoy, uno de ellos terminado en `error`
- **WHEN** pide otro
- **THEN** se reserva

#### Scenario: Cambio de día de la cadena
- **GIVEN** una cadena en `America/Argentina/Buenos_Aires` y un socio que agotó la cuota a las 23:50 de ese huso
- **WHEN** pide un análisis a las 00:10 del día siguiente en ese huso
- **THEN** se reserva

#### Scenario: Otra cadena
- **GIVEN** una persona socia de dos cadenas con IA que agotó la cuota en una
- **WHEN** pide un análisis en la otra
- **THEN** se reserva

#### Scenario: Cuota visible
- **WHEN** el socio consulta su cuota del día
- **THEN** ve el tope, cuántos usó y cuántos le quedan; con la IA apagada o sin consentimiento ve que no tiene análisis disponibles

#### Scenario: Borrar una foto no devuelve el lugar
- **GIVEN** un socio con 3 análisis hoy
- **WHEN** borra una de esas fotos y pide analizar otra
- **THEN** sigue viendo 3 usados y se rechaza con `CUOTA_AGOTADA`

#### Scenario: La limpieza diaria no devuelve el lugar
- **GIVEN** un análisis hecho hoy sobre una foto que nunca se confirmó
- **WHEN** la limpieza diaria borra la foto
- **THEN** ese análisis sigue contando para la cuota de hoy

### Requirement: Registro de cada análisis y su costo
Cada análisis SHALL registrar su estado (`pendiente`, `reintentando`, `ok`, `error`), el modelo, la respuesta JSON, los intentos (como máximo 3), los tokens de entrada y salida y el costo estimado en USD acumulados de todos los intentos, y su fecha de creación. Solo el servidor MUST poder crear y actualizar análisis. Los estados `ok` y `error` MUST ser finales. El socio MUST NO ver el modelo, los tokens ni el costo.

#### Scenario: El socio intenta escribir un análisis
- **WHEN** un socio intenta insertar o cambiar una fila de `analisis_ia`
- **THEN** se rechaza

#### Scenario: Cuarto intento
- **GIVEN** un análisis con 3 intentos
- **WHEN** el servidor registra otro intento
- **THEN** se rechaza

#### Scenario: Costo acumulado
- **GIVEN** un análisis que falló una vez y salió bien al segundo intento
- **WHEN** se registra el resultado
- **THEN** guarda los tokens y el costo de los dos intentos sumados

#### Scenario: Columnas del negocio
- **WHEN** el socio lee su análisis
- **THEN** no obtiene el modelo, los tokens ni el costo

### Requirement: Fotos sin confirmar
Una foto que a las 24 horas no quedó vinculada a ninguna comida SHALL borrarse, con su archivo y sus análisis, en la limpieza diaria.

#### Scenario: Foto sin confirmar
- **GIVEN** una foto analizada hace 25 horas que el socio nunca confirmó
- **WHEN** corre la limpieza diaria
- **THEN** la foto, su archivo y su análisis ya no existen

#### Scenario: Foto confirmada
- **GIVEN** una foto vinculada a una comida
- **WHEN** corre la limpieza diaria
- **THEN** la foto queda

### Requirement: El gasto de IA no depende de las fotos

La plataforma SHALL conservar, por cadena, día y modelo, los tokens y el costo estimado de todos los intentos de análisis. Borrar una foto, por cualquier vía, MUST NOT reducir ese gasto. El gasto conservado MUST NOT identificar a la persona, la foto ni el análisis, ni contener datos de la comida. Solo el servidor SHALL acceder.

#### Scenario: Borrado de una foto analizada

- **WHEN** el titular o la limpieza diaria borran una foto con un análisis hecho
- **THEN** el gasto de la cadena no cambia y el análisis y su respuesta se borran

#### Scenario: Borrado de la cuenta

- **WHEN** se borran los datos de una persona en una cadena
- **THEN** el gasto de la cadena no cambia y no queda nada que la identifique

#### Scenario: Reintentos

- **WHEN** un análisis suma varios intentos
- **THEN** el gasto registrado es la suma de todos, sin contar ninguno dos veces

#### Scenario: Foto borrada durante el análisis

- **WHEN** la foto se borra mientras el modelo está respondiendo
- **THEN** el gasto de ese intento queda registrado igual

#### Scenario: Acceso desde el teléfono

- **WHEN** un usuario autenticado o anónimo intenta leer o escribir el gasto
- **THEN** la base lo rechaza

### Requirement: Fotos de comidas borradas

Una foto vinculada a una comida borrada SHALL eliminarse, con su archivo y sus análisis, en la limpieza diaria, una vez pasadas 24 horas desde el borrado de la comida. Las fotos de comidas no borradas MUST NOT eliminarse. Esta limpieza MUST NOT reducir la cuota consumida ni el gasto de IA.

#### Scenario: Comida que se queda sin ítems

- **GIVEN** una comida con foto cuyo último ítem el socio borró hace 25 horas
- **WHEN** corre la limpieza diaria
- **THEN** la foto, su archivo y su análisis ya no existen

#### Scenario: Comida marcada como borrada

- **GIVEN** una comida con foto marcada como borrada hace 25 horas
- **WHEN** corre la limpieza diaria
- **THEN** la foto, su archivo y su análisis ya no existen

#### Scenario: Comida recién borrada

- **GIVEN** una comida con foto borrada hace menos de 24 horas
- **WHEN** corre la limpieza diaria
- **THEN** la foto queda

#### Scenario: Comida vigente

- **GIVEN** una comida no borrada, con foto, a la que se le borró uno de varios ítems
- **WHEN** corre la limpieza diaria
- **THEN** la foto queda

#### Scenario: Foto que ya estaba retenida

- **GIVEN** una comida con foto borrada antes de este cambio, hace más de 24 horas
- **WHEN** corre la limpieza diaria
- **THEN** la foto, su archivo y su análisis ya no existen

#### Scenario: Cuota y gasto

- **GIVEN** una foto analizada hoy cuya comida se borró hace más de 24 horas
- **WHEN** corre la limpieza diaria
- **THEN** la cuota consumida y el gasto de la cadena no cambian
