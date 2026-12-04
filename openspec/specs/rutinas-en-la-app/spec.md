# rutinas-en-la-app Specification

## Purpose

Define cómo el socio usa sus rutinas en la app: verlas en Entrenamiento junto con las asignadas por su entrenador, ordenarlas en carpetas, abrir el detalle, crearlas y editarlas con objetivos y superseries, explorar y copiar plantillas, y qué pasa sin conexión o con la cadena suspendida.

## Requirements

### Requirement: Mis rutinas en la pestaña Entrenamiento
La pestaña Entrenamiento SHALL mostrar las rutinas del socio en la cadena activa: primero "De tu entrenador" con las rutinas asignadas y el nombre del entrenador, después las carpetas plegables con su cantidad de rutinas y al final las rutinas sin carpeta. Cada rutina MUST mostrar su nombre y un resumen de sus ejercicios.

#### Scenario: Socio con rutinas y una asignada
- **GIVEN** un socio con la carpeta "Lunes y jueves" y una rutina asignada por Elena
- **WHEN** abre Entrenamiento
- **THEN** ve "De tu entrenador" con la rutina y la etiqueta "De Elena", y la carpeta "Lunes y jueves" con 1 rutina

#### Scenario: Socio sin rutinas
- **GIVEN** un socio sin rutinas ni asignaciones
- **WHEN** abre Entrenamiento
- **THEN** ve el estado vacío con "Nueva rutina" y "Explorar"

### Requirement: Detalle de la rutina
Al tocar una rutina, la app SHALL mostrar su nombre, notas y ejercicios en orden con sus objetivos, el peso en la unidad del socio y las superseries marcadas. Un ejercicio borrado de la biblioteca MUST verse marcado. "Empezar rutina" SHALL empezar una sesión con los ejercicios y las series objetivo de la rutina.

#### Scenario: Rutina con superserie
- **WHEN** el socio abre "Cuerpo completo para principiantes"
- **THEN** ve "Curl de bíceps con mancuernas" y "Plancha" unidos como superserie

#### Scenario: Peso en libras
- **GIVEN** un socio que eligió libras
- **WHEN** abre una rutina con un objetivo de 60 kg
- **THEN** ve 132,3 lb

#### Scenario: Empezar la rutina
- **GIVEN** la rutina "Torso" con "Press de banca" (3 series objetivo)
- **WHEN** el socio toca "Empezar rutina"
- **THEN** se abre la sesión con "Press de banca" y 3 series

### Requirement: Rutina asignada de solo lectura
Una rutina asignada SHALL mostrar "Asignada por" y el nombre del entrenador, sin acciones de edición, con la opción "Copiar para editarla". La copia MUST abrirse como rutina propia del socio.

#### Scenario: Copiar la rutina asignada
- **GIVEN** "Plan de Santiago · Semana 1" asignada por Elena
- **WHEN** el socio toca "Copiar para editarla"
- **THEN** se abre una rutina propia con los mismos ejercicios, que puede editar

### Requirement: Crear y editar una rutina
El socio SHALL poder crear y editar sus rutinas: nombre obligatorio, notas, ejercicios elegidos de la biblioteca (varios a la vez) y objetivos por ejercicio según su tipo. Los cambios MUST guardarse todos juntos al tocar "Guardar", y salir con cambios sin guardar MUST pedir confirmación.

#### Scenario: Crear una rutina
- **WHEN** el socio crea "Torso", agrega "Press de banca" y "Jalón al pecho en polea" y guarda
- **THEN** "Torso" aparece en Mis rutinas con esos dos ejercicios

#### Scenario: Objetivos según el tipo
- **WHEN** el socio edita los objetivos de "Plancha"
- **THEN** ve series, duración y descanso, sin peso ni repeticiones

#### Scenario: Rango inválido
- **WHEN** el socio carga de 12 a 8 repeticiones
- **THEN** ve el error bajo el campo y no puede guardar

#### Scenario: Salir sin guardar
- **GIVEN** una rutina con cambios sin guardar
- **WHEN** el socio toca "Cancelar"
- **THEN** la app pregunta "¿Descartar los cambios?"

### Requirement: Reordenar y agrupar en superseries
En el editor, el socio SHALL poder reordenar los ejercicios manteniendo presionado y arrastrando, o con las acciones "Subir" y "Bajar". SHALL poder agrupar un ejercicio con el siguiente en una superserie o circuito y quitarlo del grupo. Un grupo de un solo ejercicio MUST desaparecer.

#### Scenario: Agrupar en superserie
- **WHEN** el socio agrupa "Curl de bíceps con mancuernas" con el siguiente, "Fondos con lastre"
- **THEN** los dos quedan unidos como superserie

#### Scenario: Quitar de una superserie de dos
- **GIVEN** una superserie de dos ejercicios
- **WHEN** el socio quita uno del grupo
- **THEN** ninguno de los dos queda en superserie

#### Scenario: Bajar un ejercicio
- **WHEN** el socio toca "Bajar" en el primer ejercicio
- **THEN** pasa al segundo lugar

### Requirement: Carpetas y orden de Mis rutinas
El socio SHALL poder crear, renombrar y borrar carpetas, mover una rutina a una carpeta o sacarla, y reordenar rutinas y carpetas manteniendo presionado. Borrar una carpeta MUST avisar que sus rutinas quedan sin carpeta y no borrar ninguna rutina.

#### Scenario: Mover a una carpeta
- **WHEN** el socio mueve "Torso" a "Lunes y jueves"
- **THEN** "Torso" aparece dentro de esa carpeta

#### Scenario: Borrar una carpeta
- **WHEN** el socio borra "Lunes y jueves" y confirma
- **THEN** la carpeta desaparece y sus rutinas quedan sin carpeta

### Requirement: Duplicar y borrar una rutina propia
En una rutina propia, el socio SHALL poder duplicarla y borrarla. Duplicar MUST abrir la copia. Borrar MUST pedir confirmación, y la rutina deja de aparecer en Mis rutinas.

#### Scenario: Borrar una rutina
- **WHEN** el socio borra "Torso" y confirma
- **THEN** "Torso" ya no aparece en Mis rutinas

### Requirement: Explorar y copiar plantillas
"Explorar" SHALL mostrar las plantillas generales, las del gimnasio y las de los entrenadores de la cadena activa, separadas por origen. Desde una plantilla, el socio SHALL poder copiarla a Mis rutinas. La copia MUST abrirse y editarla MUST NOT cambiar la plantilla.

#### Scenario: Copiar una plantilla general
- **WHEN** el socio copia "Torso/Pierna · Torso" desde Explorar
- **THEN** ve "Copiada a Mis rutinas" y se abre su copia

#### Scenario: Plantillas de entrenadores
- **WHEN** el socio elige "De entrenadores"
- **THEN** ve "Fuerza base 3 días" con la etiqueta "De Elena"

### Requirement: Sin conexión y cadena suspendida en rutinas
Si no hay conexión, las pantallas de rutinas SHALL mostrar "Sin conexión" con "Reintentar". Si la cadena activa está suspendida, la app MUST seguir mostrando rutinas, detalles y plantillas, y deshabilitar crear, editar, copiar, duplicar, mover, borrar y las carpetas, con un aviso.

#### Scenario: Cadena suspendida
- **GIVEN** "Cadena Norte" suspendida
- **WHEN** el socio abre una plantilla
- **THEN** la ve, pero "Copiar a Mis rutinas" está deshabilitado con el aviso de servicio suspendido

### Requirement: Detalle de la rutina sin conexión
Sin conexión, el detalle SHALL mostrarse con la rutina guardada en el teléfono, con un aviso de que es la última versión guardada, y "Empezar rutina" SHALL funcionar igual. Si la rutina no está guardada en el teléfono, la app SHALL decir que hace falta conexión para abrirla la primera vez.

#### Scenario: Empezar una rutina sin conexión
- **GIVEN** un socio que abrió "Piernas" con conexión
- **WHEN** sin conexión abre "Piernas" y toca "Empezar rutina"
- **THEN** ve el detalle guardado y la sesión arranca con sus ejercicios y series objetivo

#### Scenario: Rutina nunca abierta, sin conexión
- **GIVEN** un socio sin conexión con una rutina que nunca abrió en ese teléfono
- **WHEN** la toca
- **THEN** la app dice que hace falta conexión para abrirla la primera vez
