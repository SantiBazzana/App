# social-en-la-app Specification

## Purpose

Pantallas de Social en la app del socio y compartir desde logros y el resumen del entrenamiento.

## Requirements

### Requirement: Entrada a Social desde Perfil
La barra inferior SHALL tener una pestaña «Social», visible para todos los socios con sesión. Sin perfil social activo, MUST mostrar la activación; con perfil activo, MUST mostrar el feed con accesos a buscar, seguidores, siguiendo y ajustes. Perfil MUST NOT tener una fila «Social». Las pantallas internas de Social MUST abrirse encima de las pestañas y su acción de volver MUST llevar a la pestaña Social. Sin conexión, Social MUST mostrar el aviso de sin conexión y no permitir acciones.

#### Scenario: Sin activar
- **WHEN** un socio sin perfil social toca la pestaña «Social»
- **THEN** ve la explicación de qué es, qué ven los demás y qué nunca se comparte, con el botón para activarlo

#### Scenario: Perfil ya no tiene la fila
- **WHEN** el socio abre la pestaña Perfil
- **THEN** no ve una fila «Social»

#### Scenario: Volver desde una pantalla interna
- **GIVEN** el socio abrió «Buscar» desde la pestaña Social
- **WHEN** toca volver
- **THEN** vuelve a la pestaña Social con la barra visible

#### Scenario: Sin conexión
- **GIVEN** el teléfono está sin red
- **WHEN** el socio abre la pestaña Social
- **THEN** ve el aviso de sin conexión y ningún botón de acción

### Requirement: Activación con consentimiento y alias
La activación SHALL pedir el consentimiento `perfil_social` con su texto, una casilla sin marcar y el alias. Junto al campo del alias MUST decir que lo ven los socios del gimnasio, que no puede ser ofensivo y que no conviene usar el nombre completo. Un socio menor sin autorización vigente del tutor MUST ver que necesita esa autorización y el camino para pedirla, sin poder activar.

#### Scenario: Aviso del alias
- **WHEN** el socio llega al campo del alias
- **THEN** lee que el alias lo ven los socios de su gimnasio, que no puede ser ofensivo y que mejor no use su nombre completo

#### Scenario: Alias en uso
- **WHEN** el socio elige un alias que ya existe en la cadena
- **THEN** ve «Ese alias ya lo usa otro socio» y el formulario queda como estaba

#### Scenario: Menor sin autorización
- **GIVEN** un socio de 16 años sin autorización del tutor
- **WHEN** abre la activación
- **THEN** ve que necesita la autorización de su tutor y el botón para pedirla, y no puede activar

### Requirement: Buscar, perfil de otro socio, seguidores y bloqueados
Social SHALL tener: búsqueda por alias (desde 3 letras); el perfil de otro socio con alias, cantidad de seguidores y seguidos, «Seguir» o «Siguiendo» y «Bloquear» con confirmación; las listas de seguidores (con «Quitar») y de seguidos (con «Dejar de seguir»); y en ajustes, cambiar alias, bloqueados (con «Desbloquear») y desactivar Social.

#### Scenario: Seguir desde la búsqueda
- **WHEN** el socio busca «tor», abre «Toro.83» y toca «Seguir»
- **THEN** el botón pasa a «Siguiendo» y las publicaciones de «Toro.83» aparecen en su feed

#### Scenario: Bloquear con confirmación
- **WHEN** el socio toca «Bloquear» en el perfil de otro
- **THEN** la app explica qué pasa y bloquea solo si confirma

### Requirement: Compartir con vista previa
Cada logro ganado en la pantalla de logros y el resumen de un entrenamiento terminado SHALL ofrecer «Compartir»; con el entrenamiento sin sincronizar, MUST avisar que se puede compartir cuando se sincronice. Antes de publicar, la app MUST mostrar la publicación tal como la van a ver los seguidores y publicar solo si el socio confirma. Si ya está compartido, MUST ofrecer verlo o borrarlo. Sin perfil social activo, MUST llevar a la activación.

#### Scenario: Compartir un entrenamiento
- **WHEN** el socio toca «Compartir» en un entrenamiento terminado
- **THEN** ve la tarjeta con fecha, duración, ejercicios, series, volumen y récords, y se publica solo al confirmar

#### Scenario: Sin perfil social
- **GIVEN** un socio sin perfil social
- **WHEN** toca «Compartir» en un logro
- **THEN** la app le ofrece activar Social primero

### Requirement: Desactivar Social
Ajustes SHALL ofrecer «Desactivar Social», que retira el consentimiento `perfil_social` después de una confirmación que dice qué se borra (publicaciones, seguidores, seguidos, bloqueos y alias).

#### Scenario: Desactivar
- **WHEN** el socio confirma «Desactivar Social»
- **THEN** se borra todo lo social de esa cadena y Social vuelve a mostrar la activación
