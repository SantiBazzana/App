# foto-del-plato-en-la-app Specification

## Purpose

Que el socio saque o elija la foto de su plato, revise y corrija lo que estimó la IA y lo guarde en su diario solo después de confirmarlo.

## Requirements

### Requirement: Acceso a la foto del plato
La pantalla "Agregar" de un momento SHALL ofrecer "Foto del plato" solo si la cadena tiene el análisis con IA encendido, e indicar cuántos análisis quedan hoy. Sin conexión MUST estar deshabilitado.

#### Scenario: Cadena con IA
- **GIVEN** un socio de una cadena con IA encendida y 1 análisis usado hoy
- **WHEN** abre "Agregar" en Almuerzo
- **THEN** ve "Foto del plato" y "Te quedan 2 análisis hoy"

#### Scenario: Cadena sin IA
- **WHEN** un socio de una cadena con la IA apagada abre "Agregar"
- **THEN** no ve ningún acceso a la foto del plato

#### Scenario: Cuota agotada
- **GIVEN** un socio que ya usó sus 3 análisis
- **WHEN** toca "Foto del plato"
- **THEN** ve que llegó al límite de hoy, no se abre la cámara y puede buscar el alimento o hacer una carga rápida

### Requirement: Consentimiento antes del primer análisis
Sin `fotos_ia` vigente, la app MUST pedirlo antes de abrir la cámara o las fotos. Si el socio no acepta, MUST NO sacar, elegir ni subir ninguna foto.

#### Scenario: Primera vez
- **GIVEN** un socio sin `fotos_ia`
- **WHEN** toca "Foto del plato" y acepta
- **THEN** queda registrado el consentimiento y sigue a elegir la foto

#### Scenario: No acepta
- **WHEN** toca "Ahora no"
- **THEN** vuelve a "Agregar" y no se subió nada

### Requirement: Vista previa antes de analizar
Después de sacar o elegir la foto, el socio SHALL verla y elegir "Usar esta foto" o "Sacar otra". La foto MUST registrarse, subirse y analizarse solo al elegir usarla, comprimida a un lado mayor de 1024 px o menos en JPEG.

#### Scenario: Descarta la foto
- **WHEN** elige "Sacar otra" o cierra la vista previa
- **THEN** no se sube nada y la cuota no cambia

#### Scenario: Usa la foto
- **WHEN** elige "Usar esta foto"
- **THEN** la app la comprime, la sube, pide el análisis y muestra que está analizando

#### Scenario: Permiso denegado
- **WHEN** el socio niega el permiso de cámara o de fotos
- **THEN** la app explica cómo habilitarlo y ofrece la otra opción

### Requirement: Resultado editable
El resultado SHALL mostrar cada alimento con sus gramos, kcal y macros, los totales y un aviso de que es una estimación. Los alimentos que no salen de la base MUST indicarse como estimados. El socio MUST poder cambiar los gramos (kcal y macros se recalculan en proporción), quitar un alimento, sumar otro desde el buscador y elegir el momento.

#### Scenario: Cambia los gramos
- **GIVEN** un alimento de 200 g y 300 kcal en el resultado
- **WHEN** el socio pone 100 g
- **THEN** muestra 150 kcal, macros a la mitad y los totales actualizados

#### Scenario: Suma uno que faltaba
- **WHEN** toca "Agregar alimento" y elige "Pan" de 60 g
- **THEN** aparece en la lista y en los totales

#### Scenario: Quita todos
- **WHEN** no queda ningún alimento
- **THEN** no puede guardar

### Requirement: Preguntas por lo que no se ve
El resultado SHALL preguntar por aceite o manteca, salsas o aderezos y azúcar en bebidas, destacando las que marcó el análisis. El socio MUST responder las tres antes de guardar. "Sí" MUST abrir el buscador de alimentos para sumar cuánto.

#### Scenario: Sin responder
- **GIVEN** un resultado con una pregunta sin responder
- **THEN** "Guardar" está deshabilitado y se indica cuántas faltan

#### Scenario: Le puso aceite
- **WHEN** responde "Sí" en aceite y elige "Aceite de girasol" de 10 g
- **THEN** ese alimento queda en la lista

### Requirement: Guardar solo tras confirmar
Nada SHALL guardarse en el diario sin que el socio toque "Guardar". Al confirmar, los alimentos del análisis MUST guardarse con origen `ia` y su confianza, los sumados a mano con origen `manual`, y la foto MUST quedar vinculada a la comida, todo junto o nada. Solo el titular de una foto analizada con éxito y sin vincular MUST poder confirmarla.

#### Scenario: Confirma
- **WHEN** guarda 3 alimentos en el almuerzo de hoy
- **THEN** aparecen en el diario y la foto queda vinculada al almuerzo

#### Scenario: Sale sin guardar
- **WHEN** vuelve atrás sin confirmar
- **THEN** el diario no cambia y la foto queda en "Fotos por revisar"

#### Scenario: Descarta
- **WHEN** toca "Descartar" y confirma
- **THEN** se borra el archivo y la foto deja de estar para revisar; la limpieza diaria borra el resto y la cuota usada no se devuelve

#### Scenario: Confirmar dos veces
- **WHEN** se vuelve a confirmar una foto ya vinculada
- **THEN** se rechaza y no se duplican ítems

#### Scenario: Foto ajena
- **WHEN** alguien intenta confirmar la foto de otro socio o de otra cadena
- **THEN** se rechaza

#### Scenario: Momento que ya tiene foto
- **GIVEN** un almuerzo que ya tiene una foto vinculada
- **WHEN** confirma otra para ese almuerzo
- **THEN** los alimentos se suman y la comida conserva la primera foto

### Requirement: Estados del análisis
La app SHALL distinguir reintentando, sin alimentos, cuota agotada y error, y en todos MUST ofrecer la carga manual.

#### Scenario: Reintentando
- **WHEN** el análisis queda en la cola
- **THEN** avisa que se le va a notificar y puede salir

#### Scenario: Sin alimentos
- **WHEN** el análisis no encuentra comida
- **THEN** muestra "No detectamos alimentos" con "Sacar otra" y "Cargar a mano"

#### Scenario: Error
- **WHEN** el análisis termina en error
- **THEN** lo dice sin detalles técnicos, ofrece cargar a mano y el error no contó para la cuota

### Requirement: Fotos por revisar
El diario SHALL listar las fotos del socio sin confirmar de las últimas 24 horas que estén analizando o listas, y abrirlas en su estado actual.

#### Scenario: Retoma un análisis
- **GIVEN** un análisis que terminó mientras la app estaba cerrada
- **WHEN** abre el diario
- **THEN** ve la foto en "Fotos por revisar" y al tocarla ve el resultado en el momento elegido originalmente
