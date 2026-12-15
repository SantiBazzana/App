# informe-pdf Specification

## Purpose

Que el socio pueda llevarle a un profesional un PDF con su alimentación y sus entrenamientos de un rango de fechas, generado en el momento y sin dejar copia en el servidor.

## Requirements

### Requirement: Generación con alcance explícito
El socio SHALL poder generar un informe PDF eligiendo un rango de fechas y al menos una sección (comidas, peso, entrenamientos; fotos de platos solo junto con comidas). Generar MUST exigir membresía activa en la cadena activa, `compartir_profesional` vigente en esa cadena y fecha de nacimiento cargada. El rango MUST ser de hasta 92 días y no terminar en el futuro. La cadena suspendida no impide generarlo.

#### Scenario: Informe de cuatro semanas
- **GIVEN** un socio de «Cadena Norte» con `compartir_profesional` vigente y comidas y entrenamientos del 18/11 al 15/12
- **WHEN** genera un informe del 18/11 al 15/12 con comidas, fotos y entrenamientos
- **THEN** recibe un PDF con esas secciones y la hoja de compartir del teléfono se abre con el archivo

#### Scenario: Sin consentimiento
- **GIVEN** un socio sin `compartir_profesional` vigente
- **WHEN** pide un informe
- **THEN** se rechaza con `SIN_CONSENTIMIENTO` y no se genera ningún archivo

#### Scenario: Rango demasiado largo o futuro
- **WHEN** un socio pide un informe de 120 días, o que termina mañana
- **THEN** se rechaza con `RANGO_INVALIDO`

#### Scenario: Fotos sin comidas
- **WHEN** un socio pide fotos de platos sin la sección comidas
- **THEN** se rechaza con `SECCIONES_INVALIDAS`

#### Scenario: Cadena suspendida
- **GIVEN** un socio con `compartir_profesional` vigente en una cadena suspendida
- **WHEN** genera un informe
- **THEN** lo recibe

#### Scenario: Membresía dada de baja
- **GIVEN** una persona cuya membresía en «Cadena Norte» está dada de baja
- **WHEN** pide un informe de esa cadena
- **THEN** se rechaza y no se genera ningún archivo

### Requirement: Menores
Un socio menor de 18 años SHALL poder generar informes solo con la autorización de su tutor vigente. Sin fecha de nacimiento la generación MUST rechazarse con `FALTA_FECHA_NACIMIENTO`.

#### Scenario: Menor sin autorización
- **GIVEN** una socia de 16 años sin autorización del tutor vigente
- **WHEN** pide un informe
- **THEN** se rechaza con `REQUIERE_AUTORIZACION_TUTOR` y la app le ofrece pedir la autorización

#### Scenario: Menor con autorización
- **GIVEN** una socia de 16 años con autorización del tutor vigente
- **WHEN** pide un informe
- **THEN** lo recibe

### Requirement: Portada y pie
El informe SHALL empezar con una portada con el nombre del socio, la cadena, el rango, la fecha de generación, las secciones incluidas y un aviso de que contiene datos de salud. Cada página MUST llevar nombre, cadena, rango y número de página.

#### Scenario: Pie de página
- **WHEN** se genera un informe de 4 páginas
- **THEN** cada página dice nombre, cadena, rango y «página n de 4»

### Requirement: Contenido del informe
El informe SHALL incluir, según las secciones elegidas: promedios semanales de calorías y macronutrientes sobre los días con registro; por día, comidas con ítems, gramos, calorías y macros, total contra la meta del día, agua y fotos de platos; peso registrado en el rango; resumen de entrenamientos con totales y, por sesión, ejercicios, series y mejor serie.

#### Scenario: Promedios semanales
- **GIVEN** un rango de dos semanas con 5 días con comidas en la primera y 3 en la segunda
- **WHEN** se genera el informe con comidas
- **THEN** el resumen muestra un promedio por semana calculado sobre 5 y 3 días respectivamente, con los días registrados de cada semana

#### Scenario: Meta del día
- **GIVEN** un socio con metas distintas para días de entreno y de descanso
- **WHEN** el informe muestra un día en que entrenó
- **THEN** el total de ese día se compara con la meta de entreno vigente ese día

### Requirement: Solo lo concedido
El informe MUST contener solo datos del socio en esa cadena, dentro del rango y de las secciones elegidas. MUST NOT contener email, fecha de nacimiento, notas de comidas, comentarios, medidas corporales, fotos de progreso ni datos de otras cadenas. El informe y el enlace compartido MUST mostrar los mismos datos para el mismo rango y secciones.

#### Scenario: Datos fuera del rango
- **GIVEN** un socio con comidas el 10/11 y el 20/11
- **WHEN** genera un informe del 15/11 al 30/11
- **THEN** el informe incluye la comida del 20/11 y no la del 10/11

#### Scenario: Sección no elegida
- **WHEN** un socio genera un informe solo con entrenamientos
- **THEN** el informe no incluye comidas, agua, fotos ni peso

#### Scenario: Socio de dos cadenas
- **GIVEN** una persona socia de «Cadena Norte» y «Cadena Sur» con comidas en las dos
- **WHEN** genera el informe desde la app de «Cadena Norte»
- **THEN** el informe solo tiene sus datos de «Cadena Norte»

### Requirement: Nutrición sin consentimiento vigente
Si el socio no tiene vigente el registro nutricional, el informe MUST NOT incluir comidas, agua ni fotos de platos, aunque las haya elegido, y la portada SHALL decirlo.

#### Scenario: Registro nutricional retirado
- **GIVEN** un socio que retiró `registro_nutricional` y pide comidas y entrenamientos
- **WHEN** genera el informe
- **THEN** el informe trae solo entrenamientos y la portada avisa que las comidas no se incluyen

### Requirement: Tamaño y frecuencia acotados
El informe SHALL incluir como máximo 60 fotos de platos, las más recientes del rango, y sin pasar de 20 MB de fotos en total; la portada SHALL avisar cuántas se dejaron afuera. No SHALL generarse más de 5 informes por hora por persona y cadena; el pedido siguiente MUST rechazarse con `DEMASIADOS_PEDIDOS`. Si el rango no tiene ningún dato de las secciones elegidas, MUST rechazarse con `SIN_DATOS` en lugar de generar un PDF vacío.

#### Scenario: Fotos muy pesadas
- **GIVEN** un rango con 14 fotos de 2 MB
- **WHEN** genera el informe
- **THEN** lleva las 10 más recientes y la portada dice que quedaron afuera 4

#### Scenario: Más de 60 fotos
- **GIVEN** un rango con 75 fotos de platos
- **WHEN** se genera el informe con fotos
- **THEN** incluye las 60 más recientes y la portada dice que se dejaron afuera 15

#### Scenario: Sexto informe en una hora
- **GIVEN** un socio que generó 5 informes en los últimos 60 minutos en esa cadena
- **WHEN** pide otro
- **THEN** se rechaza con `DEMASIADOS_PEDIDOS`

#### Scenario: Rango vacío
- **WHEN** un socio pide un informe de una semana sin comidas ni entrenamientos
- **THEN** se rechaza con `SIN_DATOS`

### Requirement: Sin copia en el servidor
El servidor MUST NOT guardar el PDF ni sus datos: la respuesta SHALL llevar el archivo con `Cache-Control: no-store`. La app SHALL guardar el archivo solo en su caché para compartirlo y borrarlo al terminar. El nombre del archivo MUST NOT incluir el nombre del socio.

#### Scenario: Después de compartir
- **WHEN** el socio cierra la hoja de compartir
- **THEN** el archivo ya no está en la caché de la app y no hay ninguna copia en Storage
