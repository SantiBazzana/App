# publicaciones-sociales Specification

## Purpose

Compartir logros y entrenamientos como una vista fija armada por el servidor, visible solo para quienes siguen.

## Requirements

### Requirement: Compartir un logro o un entrenamiento
Un socio con perfil social activo SHALL poder compartir, de a uno y de forma explícita, un logro que ganó o un entrenamiento terminado suyo en la cadena activa. La app MUST mandar solo el identificador; la base MUST armar la publicación y rechazar lo que no sea del socio o de otra cadena. Cada logro y cada entrenamiento MUST poder compartirse una sola vez mientras la publicación exista.

#### Scenario: Compartir un logro
- **GIVEN** la socia ganó «10 entrenamientos» el 3 de diciembre
- **WHEN** lo comparte
- **THEN** sus seguidores ven «Toro.83 ganó 10 entrenamientos» con esa fecha

#### Scenario: Entrenamiento ajeno
- **WHEN** un socio intenta compartir por RPC un entrenamiento de otro
- **THEN** la base lo rechaza con `NO_ENCONTRADO`

#### Scenario: Compartir dos veces
- **GIVEN** el socio ya compartió un entrenamiento
- **WHEN** lo vuelve a compartir
- **THEN** no se crea otra publicación

### Requirement: Vista fija y sin texto libre
La publicación SHALL ser una vista fija armada por la base al publicar, con campos cerrados. De un logro: su clave y cuándo se ganó. De un entrenamiento: fecha, duración, ejercicios, series, volumen en kg y récords. MUST NOT incluir texto escrito por personas, fotos, sede, nutrición ni medidas, y editar o borrar el original MUST NOT cambiarla.

#### Scenario: Entrenamiento con notas y foto
- **GIVEN** un entrenamiento con título «Pierna con Juan», notas y foto
- **WHEN** el socio lo comparte
- **THEN** la publicación muestra solo fecha, duración, ejercicios, series, volumen y récords

#### Scenario: Editar después de publicar
- **GIVEN** el socio compartió un entrenamiento de 4320 kg
- **WHEN** después corrige una serie y el entrenamiento pasa a 4500 kg
- **THEN** la publicación sigue mostrando 4320 kg

### Requirement: Feed de los seguidores
Un socio con perfil social activo SHALL ver en su feed las publicaciones propias y las de quienes sigue en la cadena activa, de la más nueva a la más vieja, de a 20, con el alias actual del autor. MUST NOT ver publicaciones de quien no sigue, de quien tiene un bloqueo con él, de un autor sin perfil social activo o con la membresía dada de baja, ni de otra cadena.

#### Scenario: Feed
- **GIVEN** «Tomi» sigue a «Toro.83» y no sigue a «Lucía»
- **WHEN** abre el feed
- **THEN** ve las publicaciones propias y las de «Toro.83», y ninguna de «Lucía»

#### Scenario: Paginación
- **GIVEN** hay 45 publicaciones visibles
- **WHEN** el socio baja hasta el final dos veces
- **THEN** las recibe en tandas de 20, 20 y 5, sin repetir

### Requirement: Borrar una publicación
El autor SHALL poder borrar una publicación suya cuando quiera. El borrado MUST ser definitivo y la publicación MUST desaparecer del feed de todos. Nadie más MUST poder borrarla.

#### Scenario: Borrar
- **WHEN** el autor borra su publicación
- **THEN** desaparece del feed de sus seguidores y puede volver a compartir ese logro o entrenamiento

#### Scenario: Borrar una ajena
- **WHEN** un socio intenta borrar por RPC una publicación de otro
- **THEN** la base lo rechaza con `NO_ENCONTRADO`
