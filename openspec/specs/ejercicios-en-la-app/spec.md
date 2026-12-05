# ejercicios-en-la-app Specification

## Purpose

Define cómo el socio usa la biblioteca de ejercicios en la app: buscar y filtrar, abrir la ficha, crear ejercicios personales con foto opcional, duplicar, editar y borrar, y qué pasa sin conexión o con la cadena suspendida.

## Requirements

### Requirement: Acceso a la biblioteca
La pestaña Entrenamiento SHALL ofrecer una entrada "Ejercicios" que abre la biblioteca de ejercicios de la cadena activa.

#### Scenario: Abrir la biblioteca
- **GIVEN** un socio con sesión en "Cadena Norte"
- **WHEN** toca "Ejercicios" en la pestaña Entrenamiento
- **THEN** ve la biblioteca con los ejercicios globales, los del gimnasio de "Cadena Norte" y sus personales de esa cadena

### Requirement: Buscar ejercicios
La biblioteca SHALL buscar por nombre sin distinguir mayúsculas ni acentos mientras el socio escribe, y MUST mostrar primero los nombres que empiezan con el texto. Los resultados se cargan por páginas al llegar al final de la lista.

#### Scenario: Búsqueda sin acentos
- **WHEN** el socio escribe "biceps"
- **THEN** ve "Curl de bíceps" entre los resultados

#### Scenario: Sin resultados
- **WHEN** el socio busca un texto que no coincide con ningún ejercicio
- **THEN** ve un estado vacío con la opción "Crear ejercicio" con ese nombre ya escrito

#### Scenario: Más resultados
- **GIVEN** una búsqueda con más resultados que los de la primera página
- **WHEN** el socio llega al final de la lista
- **THEN** se cargan los siguientes sin repetir ninguno

### Requirement: Filtrar por equipamiento y músculo
La biblioteca SHALL permitir filtrar por uno o más equipamientos y uno o más músculos, combinables con el texto. El filtro de músculo MUST incluir los ejercicios donde el músculo es primario o secundario. Los filtros activos se ven en la pantalla y se pueden limpiar.

#### Scenario: Filtro combinado
- **WHEN** el socio filtra por "Mancuerna" y "Hombros"
- **THEN** ve solo ejercicios con mancuerna que trabajan hombros, como primario o secundario

#### Scenario: Limpiar filtros
- **GIVEN** filtros activos
- **WHEN** el socio toca "Limpiar"
- **THEN** vuelve a ver la biblioteca completa

### Requirement: Recientes y lista completa
Sin texto ni filtros, la biblioteca SHALL mostrar una sección "Recientes" y debajo todos los ejercicios ordenados por nombre. Mientras no haya entrenamientos registrados, "Recientes" MUST mostrar un mensaje de que ahí van a aparecer los últimos ejercicios usados.

#### Scenario: Socio nuevo
- **GIVEN** un socio que nunca entrenó
- **WHEN** abre la biblioteca
- **THEN** ve "Recientes" con el mensaje vacío y la lista completa de la A a la Z

### Requirement: Ficha del ejercicio
Al tocar un ejercicio, la app SHALL mostrar su ficha con:
- la foto, o un marcador si no tiene;
- equipamiento, músculo primario y secundarios;
- el tipo con los datos que se registran en cada serie;
- instrucciones y errores comunes, si los tiene;
- la sección "Tu historial".

Mientras no haya entrenamientos registrados, "Tu historial" MUST mostrar un estado vacío.

#### Scenario: Ficha de un global
- **WHEN** el socio abre "Press de banca"
- **THEN** ve "Barra", "Pecho", los secundarios, "Peso y repeticiones", las instrucciones y "Tu historial" vacío

#### Scenario: Ficha sin instrucciones
- **GIVEN** un ejercicio personal sin instrucciones ni errores comunes
- **WHEN** el socio abre su ficha
- **THEN** esas secciones no aparecen

### Requirement: Crear un ejercicio personal
El socio SHALL poder crear un ejercicio personal en la cadena activa. Nombre, equipamiento, músculo primario y tipo son obligatorios. Músculos secundarios, instrucciones, errores comunes y una foto son opcionales.

La app MUST:
- impedir guardar mientras falte un obligatorio;
- impedir elegir el músculo primario como secundario;
- avisar, bajo el nombre, si ya tiene un ejercicio con ese nombre.

#### Scenario: Crear con los obligatorios
- **WHEN** el socio completa "Remo con toalla", "Otro", "Dorsales" y "Peso y repeticiones" y guarda
- **THEN** el ejercicio aparece en la biblioteca marcado como "Personal"

#### Scenario: Falta un obligatorio
- **GIVEN** el formulario sin músculo primario
- **THEN** el botón "Guardar" está deshabilitado

#### Scenario: Nombre repetido
- **GIVEN** un socio que ya tiene "Remo con toalla"
- **WHEN** crea otro "remo con TOALLA"
- **THEN** ve el aviso "Ya tenés un ejercicio con ese nombre" y no se crea

### Requirement: Duplicar y editar la copia
Desde la ficha de cualquier ejercicio, el socio SHALL poder duplicarlo. La app MUST abrir la copia para editarla, y la copia recuerda de qué ejercicio vino.

#### Scenario: Duplicar un global
- **WHEN** el socio duplica "Press de banca" y cambia el nombre de la copia a "Mi press de banca"
- **THEN** "Mi press de banca" aparece como personal y "Press de banca" no cambia

### Requirement: Editar y borrar un ejercicio personal
En sus ejercicios personales, el socio SHALL poder editar todos los datos y borrar el ejercicio. Borrar MUST pedir confirmación y el ejercicio deja de aparecer en la biblioteca. Los ejercicios globales y del gimnasio MUST NO ofrecer editar ni borrar.

#### Scenario: Borrar un personal
- **WHEN** el socio borra "Remo con toalla" y confirma
- **THEN** ya no aparece en la biblioteca

#### Scenario: Ejercicio del gimnasio
- **WHEN** el socio abre un ejercicio del gimnasio
- **THEN** solo ve la acción "Duplicar"

### Requirement: Sin conexión y cadena suspendida
Si no hay conexión, la biblioteca SHALL mostrar un aviso con "Reintentar".

Si la cadena activa está suspendida, la app MUST:
- seguir mostrando la biblioteca y las fichas;
- deshabilitar crear, editar, duplicar y borrar, con un aviso.

#### Scenario: Sin conexión
- **GIVEN** el teléfono sin conexión
- **WHEN** el socio abre la biblioteca
- **THEN** ve "Sin conexión" y el botón "Reintentar"

#### Scenario: Cadena suspendida
- **GIVEN** "Cadena Norte" suspendida
- **WHEN** el socio abre la ficha de un ejercicio
- **THEN** la ve, pero "Duplicar" está deshabilitado con el aviso de servicio suspendido

### Requirement: Tu historial con progreso
Cuando el socio tiene sesiones de un ejercicio en la cadena activa, la sección "Tu historial" de la ficha SHALL mostrar su progreso en ese ejercicio según `progreso-y-estadisticas`, en lugar del estado vacío.

#### Scenario: Ficha con historial
- **GIVEN** un socio que entrenó press de banca en 4 sesiones
- **WHEN** abre la ficha de "Press de banca"
- **THEN** "Tu historial" muestra sus mejores valores, el gráfico de evolución, los récords con fecha y las últimas sesiones

#### Scenario: Ficha sin historial
- **GIVEN** un socio que nunca entrenó remo con barra
- **WHEN** abre su ficha
- **THEN** "Tu historial" muestra el estado vacío
