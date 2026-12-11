# rutinas-en-el-panel Specification

## Purpose

Define la sección Rutinas del panel del gimnasio: qué plantillas y rutinas ve y gestiona cada rol del staff, el editor de rutinas en la web, cómo el entrenador asigna rutinas a uno o varios socios y las desactiva, y qué ven los administradores de esas asignaciones.

## Requirements

### Requirement: Secciones de Rutinas según el rol
La sección Rutinas SHALL mostrar a todo el staff las plantillas generales y las del gimnasio de la cadena activa. Al entrenador MUST mostrarle además sus rutinas y las plantillas de los otros entrenadores; al Jefe y a los administradores de sede, "Asignaciones". Cada rutina SHALL mostrar nombre, cantidad de ejercicios, resumen y autor. MUST NO mostrar rutinas propias de socios.

#### Scenario: Entrenador abre Rutinas
- **WHEN** la entrenadora Elena abre Rutinas en "Cadena Norte"
- **THEN** ve "Plantillas del gimnasio", "Plantillas generales", sus plantillas y rutinas para asignar y las plantillas de los otros entrenadores, sin "Asignaciones" de la cadena

#### Scenario: Administradora abre Rutinas
- **WHEN** la administradora de la sede Centro abre Rutinas
- **THEN** ve las plantillas del gimnasio y generales y "Asignaciones", y no ve las rutinas para asignar de los entrenadores fuera de ese listado

#### Scenario: Rutinas propias de un socio
- **WHEN** cualquier persona del staff abre Rutinas
- **THEN** no ve ninguna rutina creada por un socio

### Requirement: Gestionar plantillas del gimnasio
El Jefe de Administradores y los administradores de sede SHALL poder crear, editar, duplicar y borrar las plantillas del gimnasio de la cadena activa. El entrenador SHALL poder verlas y asignarlas, y MUST NO ver acciones para editarlas o borrarlas. Borrar MUST pedir confirmación, marcar la plantilla como borrada sin eliminarla y no cambiar las copias que ya hicieron los socios.

#### Scenario: Administradora crea una plantilla
- **WHEN** la administradora crea "Rutina de la casa" con tres ejercicios
- **THEN** la plantilla aparece en "Plantillas del gimnasio" y los socios de la cadena la ven en "Explorar"

#### Scenario: Entrenador no edita una plantilla del gimnasio
- **WHEN** la entrenadora abre "Rutina de la casa"
- **THEN** ve su detalle y "Asignar", sin "Editar" ni "Borrar"

#### Scenario: Borrar una plantilla copiada
- **GIVEN** un socio que copió "Rutina de la casa"
- **WHEN** el Jefe borra la plantilla
- **THEN** la plantilla deja de aparecer y la copia del socio no cambia

### Requirement: Gestionar rutinas del entrenador
El entrenador SHALL poder crear, editar, duplicar y borrar sus plantillas y sus rutinas para asignar. Al crear, MUST elegir si es una plantilla (la ven los miembros de la cadena) o una rutina para asignar (la ven solo sus socios asignados), y ese tipo MUST NO cambiar después. Las rutinas de otro entrenador SHALL verse sin acciones de edición. Editar una rutina con asignaciones activas SHALL avisar que los socios verán los cambios.

#### Scenario: Crear una rutina para asignar
- **WHEN** la entrenadora crea "Fuerza base 3 días" como rutina para asignar
- **THEN** aparece en sus rutinas para asignar y ningún socio la ve hasta que la asigne

#### Scenario: Editar una rutina asignada
- **GIVEN** "Plan de Santiago · Semana 1" asignada a Santiago
- **WHEN** la entrenadora le cambia las series y guarda
- **THEN** el panel le avisó antes de guardar y Santiago ve la rutina con los cambios

#### Scenario: Rutina de otro entrenador
- **WHEN** la entrenadora abre una plantilla de otro entrenador de la cadena
- **THEN** la ve y puede asignarla, sin poder editarla ni borrarla

### Requirement: Editor de rutinas en el panel
El editor SHALL pedir el nombre (obligatorio, hasta 80 caracteres) y aceptar notas. SHALL permitir agregar varios ejercicios a la vez de la biblioteca de la cadena (globales y del gimnasio), fijar sus objetivos según el tipo, reordenarlos y agruparlos en superseries. El peso SHALL mostrarse y cargarse en la unidad de la persona.

#### Scenario: Agregar ejercicios del gimnasio
- **WHEN** la administradora busca "remo" en el editor
- **THEN** ve los ejercicios globales y los del gimnasio de su cadena que coinciden, y no ve ejercicios personales de socios

#### Scenario: Peso en libras
- **GIVEN** una entrenadora con unidad libras
- **WHEN** carga 135 lb de objetivo
- **THEN** la rutina guarda el peso equivalente en kg y el editor vuelve a mostrar 135 lb

### Requirement: Guardar y salir del editor
Los cambios del editor MUST guardarse todos juntos al tocar "Guardar", con los errores junto a cada campo y sin guardar nada si hay alguno. Salir con cambios sin guardar MUST pedir confirmación.

#### Scenario: Rango inválido
- **WHEN** la entrenadora pone de 12 a 8 repeticiones y guarda
- **THEN** el editor marca ese ejercicio con el error y no guarda nada

#### Scenario: Salir sin guardar
- **GIVEN** el editor con cambios sin guardar
- **WHEN** la administradora vuelve al listado
- **THEN** el panel le pide confirmar antes de descartar los cambios

### Requirement: Asignar a uno o varios socios
El entrenador SHALL poder asignar desde el panel una plantilla (general, del gimnasio o de un entrenador de la cadena) o una rutina para asignar suya a uno o varios socios a la vez, elegidos solo entre los socios activos de sus sedes que le comparten sus datos. Si algún socio no se puede asignar, MUST NO asignar a ninguno y SHALL decir cuál falló y por qué.

#### Scenario: Socio sin consentimiento
- **WHEN** la entrenadora intenta asignar a un socio de su sede que no le comparte sus datos
- **THEN** ese socio no aparece para elegir, y si la acción llega igual el sistema la rechaza

#### Scenario: Un socio ya la tiene asignada
- **GIVEN** "Plan de Santiago · Semana 1" asignada a Santiago
- **WHEN** la entrenadora asigna esa rutina a Santiago y a Lucía
- **THEN** el panel dice que Santiago ya la tiene asignada y no asigna a ninguno

### Requirement: Una rutina por socio al asignar una plantilla
Asignar una plantilla MUST crear, para cada socio, una rutina para asignar del entrenador llamada "<nombre de la plantilla> · <nombre del socio>", con sus ejercicios, y asignársela. Asignar una rutina para asignar MUST asignar esa misma rutina. Cambiar la rutina de un socio MUST NO cambiar la plantilla ni la de otro socio.

#### Scenario: Asignar una plantilla a dos socios
- **WHEN** la entrenadora asigna "Fuerza base 3 días" a Santiago y a Lucía
- **THEN** se crean "Fuerza base 3 días · Santiago" y "Fuerza base 3 días · Lucía", cada socio ve la suya en "De tu entrenador" y la plantilla no cambia

#### Scenario: Ajustar la rutina de un socio
- **GIVEN** la asignación anterior
- **WHEN** la entrenadora cambia los ejercicios de "Fuerza base 3 días · Santiago"
- **THEN** la rutina de Lucía y la plantilla no cambian

### Requirement: Asignaciones del entrenador
El entrenador SHALL ver sus asignaciones, activas e inactivas, con la rutina, el socio, la fecha de asignación y, si está inactiva, la de desactivación, y SHALL poder desactivar una activa después de confirmar. Al desactivarla, el socio MUST dejar de ver la rutina. Una asignación desactivada MUST NO poder reactivarse; para volver a asignar se crea una nueva.

#### Scenario: Desactivar una asignación
- **WHEN** la entrenadora desactiva la asignación de "Plan de Santiago · Semana 1"
- **THEN** la asignación pasa a inactiva con su fecha y Santiago deja de ver la rutina

#### Scenario: El socio retiró el consentimiento
- **GIVEN** Santiago retiró el consentimiento de compartir sus datos con el entrenador
- **WHEN** la entrenadora mira sus asignaciones
- **THEN** la asignación activa de Santiago sigue, pero Santiago no aparece para nuevas asignaciones

### Requirement: Asignaciones de la cadena para los administradores
El Jefe de Administradores SHALL ver en "Asignaciones" las asignaciones activas de toda la cadena, y cada administrador de sede las de los socios de sus sedes, con rutina, entrenador, socio y fecha, filtrables por entrenador y sede. Es solo lectura: MUST NO ofrecer asignar, desactivar ni editar, ni mostrar entrenamientos, medidas o alimentación del socio (RN-GI-04).

#### Scenario: Jefe revisa las asignaciones
- **WHEN** el Jefe de "Cadena Norte" abre "Asignaciones"
- **THEN** ve "Plan de Santiago · Semana 1", de Elena E., asignada a Santiago, sin acciones

#### Scenario: Administradora de otra sede
- **WHEN** la administradora de la sede Sur abre "Asignaciones"
- **THEN** no ve la asignación de Santiago, que es socio solo de Centro

### Requirement: Permisos de las acciones de Rutinas
Cada acción de Rutinas MUST verificar en el servidor el rol y la cadena de la persona antes de hacer cambios y devolver `SIN_PERMISO` sin cambiar nada si no corresponde: un entrenador que guarda una plantilla del gimnasio, un administrador que asigna, cualquiera que edita la rutina de otro entrenador o actúa sobre otra cadena. Con la cadena suspendida, la base MUST rechazar cualquier escritura.

#### Scenario: Administrador intenta asignar
- **WHEN** una acción de asignar llega de un administrador de sede que no es entrenador
- **THEN** el sistema devuelve `SIN_PERMISO` y no crea nada

#### Scenario: Otra cadena
- **WHEN** la entrenadora de "Cadena Norte" intenta guardar una rutina en "Cadena Sur"
- **THEN** el sistema devuelve `SIN_PERMISO` y no crea nada
