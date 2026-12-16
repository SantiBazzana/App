# notificaciones-push Specification

## Purpose

Notificaciones del socio en la app y su entrega por push: avisos del gimnasio, comentarios, resumen semanal y aviso de análisis de comida terminado, con preferencias por tipo y sin datos sensibles en el texto (C-43, C-28).

## Requirements

### Requirement: Registro del dispositivo
La app de una cadena SHALL registrar su token de Expo para el socio y esa cadena cuando el socio tiene sesión, membresía activa y el permiso del sistema concedido, y MUST darlo de baja al cerrar sesión. Un token es de una sola persona y una sola cadena: si otra persona lo registra, MUST pasar a ser de ella. La app MUST NO pedir el permiso del sistema al abrirse, sino cuando el socio activa algo que lo necesita o al terminar la bienvenida.

#### Scenario: Ingreso con permiso concedido
- **GIVEN** un socio de "Cadena Norte" con el permiso de notificaciones concedido
- **WHEN** abre la app con sesión
- **THEN** su token queda registrado para él y "Cadena Norte"

#### Scenario: Otra cuenta en el mismo teléfono
- **GIVEN** un token registrado para el socio A
- **WHEN** el socio B ingresa en el mismo teléfono
- **THEN** el token pasa a ser de B y A deja de recibir push en ese teléfono

#### Scenario: Cierre de sesión
- **WHEN** el socio cierra sesión
- **THEN** su token se borra y no recibe más push en ese teléfono

### Requirement: Preferencias de notificaciones
Cada socio SHALL elegir, por cadena, si recibe como push los avisos del gimnasio, los comentarios del entrenador y el resumen semanal. Las tres MUST estar encendidas por defecto. Solo el propio socio MUST poder leerlas y cambiarlas; el staff de la cadena y el superadmin MUST NO leerlas.

#### Scenario: Apagar los avisos
- **GIVEN** un socio que apagó "Avisos del gimnasio"
- **WHEN** el gimnasio manda un aviso a toda la cadena
- **THEN** no recibe la push, y el aviso aparece igual en su pantalla Notificaciones

#### Scenario: Admin intenta leer preferencias
- **WHEN** el Jefe de la cadena consulta `preferencia_notificacion`
- **THEN** no obtiene ninguna fila

### Requirement: Entrega de push
Toda push SHALL salir de la Edge Function `enviar-push`, que entrega las notificaciones pendientes respetando las preferencias del socio (RN-GI-05) y solo a los dispositivos de la misma cadena. MUST reintentar hasta 3 veces un envío que falla, y MUST borrar un token que Expo informa como no registrado. La service role y el token de Expo MUST quedar solo en el servidor.

#### Scenario: Socio en dos cadenas
- **GIVEN** un socio con la app de "Cadena Norte" y la de "Cadena Sur"
- **WHEN** "Cadena Norte" manda un aviso
- **THEN** la push llega solo a la app de "Cadena Norte"

#### Scenario: Token muerto
- **WHEN** Expo responde `DeviceNotRegistered` para un token
- **THEN** el token se borra y la notificación queda como fallida, sin reintentos

#### Scenario: Expo no responde
- **WHEN** el envío falla por un error temporal
- **THEN** la notificación sigue pendiente y se reintenta en la corrida siguiente, hasta 3 intentos

### Requirement: Contenido de las push
Una push MUST NO llevar datos de alimentación, medidas ni contenido de entrenamientos. La de un aviso SHALL llevar su título y su texto; la de un comentario, "Tu entrenador te comentó" y el nombre del entrenador, sin el texto; la del resumen, solo que la semana está lista. Los datos de la push MUST limitarse al tipo y al identificador para abrir la pantalla.

#### Scenario: Push del resumen
- **WHEN** se entrega el resumen semanal
- **THEN** la push no contiene números de entrenamientos, volumen, kcal ni proteínas

#### Scenario: Push de comentario
- **WHEN** el entrenador comenta un entrenamiento del socio que tiene los comentarios encendidos
- **THEN** el socio recibe "Tu entrenador te comentó" con el nombre del entrenador y sin el texto del comentario

### Requirement: Pantalla Notificaciones
La app SHALL mostrar en Notificaciones los avisos, comentarios y resúmenes recibidos en la cadena en los últimos 60 días, del más nuevo al más viejo y de a 20, con las no leídas distinguidas y un contador en Inicio. Tocar una MUST marcarla leída y abrir su contenido. Las notificaciones MUST aparecer aunque la push esté apagada o el permiso denegado. Solo su dueño MUST poder leerlas.

#### Scenario: Abrir desde la push
- **WHEN** el socio toca la push de un aviso
- **THEN** la app abre el aviso y la notificación queda leída

#### Scenario: Notificación ajena
- **WHEN** un socio pide las notificaciones de otro socio de su cadena
- **THEN** no obtiene ninguna

#### Scenario: Comentario editado
- **GIVEN** un comentario que llegó como notificación
- **WHEN** el entrenador lo edita
- **THEN** la pantalla Notificaciones muestra el texto nuevo

### Requirement: Aviso de análisis de comida terminado
Cuando un análisis de comida que pasó por la cola de reintentos termina, el socio SHALL recibir una notificación con push: "Tu análisis de comida está listo" si terminó bien, o "No pudimos analizar tu foto. Podés cargar la comida a mano." si terminó en error. La push MUST NO llevar alimentos, gramos, kcal ni macros; sus datos MUST limitarse al tipo y al identificador del análisis. Un análisis que terminó en el primer intento, mientras el socio esperaba la respuesta, MUST NO generar notificación.

#### Scenario: Listo después de un reintento
- **GIVEN** un análisis que falló una vez y salió bien en el reintento
- **WHEN** termina
- **THEN** el socio recibe "Tu análisis de comida está listo", sin datos de la comida

#### Scenario: Error después de los reintentos
- **WHEN** un análisis termina en `error` con `REINTENTOS_AGOTADOS`
- **THEN** el socio recibe "No pudimos analizar tu foto. Podés cargar la comida a mano."

#### Scenario: Análisis inmediato
- **WHEN** un análisis termina `ok` en el primer intento
- **THEN** no se crea ninguna notificación

### Requirement: Análisis de comida en la bandeja
La pantalla Notificaciones SHALL incluir los avisos de análisis de comida terminado, sin alimentos ni valores, contarlos como no leídos y, al tocarlos, abrir el resultado. Tocar la push MUST abrir el mismo lugar.

#### Scenario: Abrir desde la bandeja
- **GIVEN** un análisis listo después de un reintento
- **WHEN** el socio toca "Tu análisis de comida está listo"
- **THEN** se abre el resultado y la notificación queda leída

#### Scenario: La foto ya no está
- **GIVEN** una foto ya confirmada, descartada o vencida
- **WHEN** toca la notificación
- **THEN** la app lo lleva al diario

### Requirement: Aviso de fin del servicio
Al dar de baja una cadena, cada socio con membresía activa SHALL recibir una notificación `fin_de_servicio` en la bandeja y por push, con el nombre de la cadena y la fecha hasta la que puede descargar sus datos. Es un aviso del servicio: MUST entregarse aunque el socio tenga apagados los avisos del gimnasio. MUST NOT llevar datos personales. Reactivar la cadena MUST NOT mandar nada.

#### Scenario: Baja de la cadena
- **GIVEN** un socio de "Cadena Oeste" con los avisos del gimnasio apagados
- **WHEN** la superadministradora da de baja "Cadena Oeste" el 16 de diciembre
- **THEN** recibe «Cadena Oeste deja de usar la app» / «Descargá tus datos antes del 15 de enero.»

#### Scenario: Personal
- **WHEN** se da de baja la cadena
- **THEN** quien solo es personal (sin membresía de socio) no recibe el aviso
