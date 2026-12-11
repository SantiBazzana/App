# comentarios-en-la-app Specification

## Purpose

Define cómo el socio se entera en la app de los comentarios que sus entrenadores dejan en sus entrenamientos, cómo los lee y cuándo quedan leídos.

## Requirements

### Requirement: Aviso de comentarios nuevos en Inicio
Cuando el socio tiene comentarios no leídos en la cadena activa, Inicio SHALL mostrar una tarjeta "Tu entrenador te comentó" con la cantidad de no leídos y el comienzo del más reciente. Sin comentarios no leídos, la tarjeta MUST NO mostrarse. Tocarla SHALL abrir la pantalla de comentarios.

#### Scenario: Dos comentarios nuevos
- **GIVEN** un socio con 2 comentarios no leídos
- **WHEN** abre Inicio con conexión
- **THEN** ve la tarjeta con "2 comentarios nuevos" y el comienzo del último

#### Scenario: Todo leído
- **GIVEN** un socio sin comentarios no leídos
- **WHEN** abre Inicio
- **THEN** no ve la tarjeta

### Requirement: Pantalla de comentarios de tu entrenador
La pantalla SHALL listar, del más nuevo al más viejo y de a 20, los comentarios sobre los entrenamientos del socio en la cadena activa, con el nombre del entrenador, la fecha, la marca "editado" si cambió, y el título y la fecha del entrenamiento. Los no leídos SHALL distinguirse. MUST NO mostrar el email del entrenador.

#### Scenario: Lista con un no leído
- **GIVEN** un comentario no leído de la entrenadora Elena sobre "Piernas del lunes"
- **WHEN** el socio abre la pantalla
- **THEN** ve el comentario marcado como nuevo, con "Elena" y "Piernas del lunes"

#### Scenario: Sin comentarios
- **GIVEN** un socio sin comentarios
- **WHEN** abre la pantalla desde Perfil
- **THEN** ve un mensaje que explica que acá aparecen los comentarios de su entrenador cuando comparte sus entrenamientos

### Requirement: Comentarios leídos
Al abrir la pantalla de comentarios con conexión, los comentarios mostrados SHALL quedar leídos para ese socio, en el servidor, y el aviso de Inicio SHALL actualizarse. Un comentario editado después de leído MUST volver a contar como no leído.

#### Scenario: Abrir la pantalla
- **GIVEN** un socio con 2 comentarios no leídos
- **WHEN** abre la pantalla y vuelve a Inicio
- **THEN** la tarjeta ya no aparece

#### Scenario: Comentario editado
- **GIVEN** un comentario leído
- **WHEN** la entrenadora lo edita
- **THEN** el socio vuelve a verlo como no leído

#### Scenario: Leído en otro dispositivo
- **GIVEN** un socio que leyó sus comentarios en su teléfono
- **WHEN** abre la app en su tablet
- **THEN** no ve la tarjeta de comentarios nuevos

### Requirement: Comentarios sin conexión
Sin conexión, la pantalla SHALL mostrar los últimos comentarios descargados con un aviso de que puede haber más nuevos, y MUST NO marcar nada como leído hasta volver a tener conexión.

#### Scenario: Sin conexión
- **GIVEN** un socio que ya abrió la pantalla antes
- **WHEN** la abre sin conexión
- **THEN** ve los comentarios que había descargado y el aviso de que no está conectado

### Requirement: Acceso desde Perfil
Perfil SHALL tener una entrada "Comentarios de tu entrenador" que abre la pantalla, con la cantidad de no leídos si hay.

#### Scenario: Entrada en Perfil
- **GIVEN** un socio con 1 comentario no leído
- **WHEN** abre Perfil
- **THEN** ve "Comentarios de tu entrenador" con un indicador de 1
