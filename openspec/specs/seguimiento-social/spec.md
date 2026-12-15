# seguimiento-social Specification

## Purpose

Buscar por alias, seguir, quitar seguidores y bloquear, siempre dentro de la misma cadena.

## Requirements

### Requirement: Búsqueda por alias dentro de la cadena
Un socio con perfil social activo SHALL poder buscar a otros socios por alias. La búsqueda MUST pedir al menos 3 caracteres, comparar desde el inicio del alias sin distinguir mayúsculas ni acentos, devolver como máximo 20 resultados y solo socios con perfil social activo y membresía activa en la misma cadena. MUST excluir al propio socio y a quienes tengan un bloqueo con él en cualquier sentido.

#### Scenario: Buscar
- **GIVEN** en la cadena existen los alias «Toro.83» y «Tomi»
- **WHEN** un socio busca «to»
- **THEN** la base rechaza la búsqueda con `DATOS_INVALIDOS`
- **WHEN** busca «tor»
- **THEN** recibe solo «Toro.83»

#### Scenario: Socio de otra cadena
- **GIVEN** «Toro.83» es socio de la cadena Sur
- **WHEN** un socio de la cadena Norte busca «toro»
- **THEN** no lo encuentra

#### Scenario: Socio sin perfil social
- **GIVEN** un socio de la cadena sin perfil social
- **WHEN** otro busca por cualquier texto
- **THEN** nunca aparece

### Requirement: Seguir sin aprobación
Un socio con perfil social activo SHALL poder seguir a otro socio con perfil social activo de la misma cadena con un toque, sin aprobación del seguido, y dejar de seguirlo cuando quiera. Seguirse a uno mismo, seguir dos veces o seguir a alguien con un bloqueo en cualquier sentido MUST NOT ser posible. El seguido MUST NOT recibir aviso.

#### Scenario: Seguir
- **WHEN** «Tomi» sigue a «Toro.83»
- **THEN** «Toro.83» suma un seguidor y las publicaciones de «Toro.83» aparecen en el feed de «Tomi»

#### Scenario: Seguir dos veces
- **GIVEN** «Tomi» ya sigue a «Toro.83»
- **WHEN** lo vuelve a seguir
- **THEN** no cambia nada y no da error

#### Scenario: Dejar de seguir
- **GIVEN** «Tomi» sigue a «Toro.83»
- **WHEN** deja de seguirlo
- **THEN** las publicaciones de «Toro.83» desaparecen del feed de «Tomi»

### Requirement: Seguidores y seguidos
Un socio SHALL ver la lista de alias que lo siguen y la de alias que sigue en la cadena activa, y MUST poder quitar a un seguidor. Las listas de otro socio MUST NOT poder consultarse; de otro socio solo se ven su alias y cuántos seguidores y seguidos tiene.

#### Scenario: Quitar un seguidor
- **GIVEN** «Tomi» sigue a «Toro.83»
- **WHEN** «Toro.83» lo quita de sus seguidores
- **THEN** «Tomi» deja de seguirlo y puede volver a seguirlo más tarde

#### Scenario: Lista ajena
- **WHEN** un socio pide por RPC los seguidores de otro
- **THEN** no hay forma de obtenerlos

### Requirement: Bloqueo
Un socio SHALL poder bloquear a otro socio de la cadena desde su perfil o desde sus listas. El bloqueo MUST cortar los seguimientos en los dos sentidos y, mientras dure, ninguno de los dos MUST encontrar, seguir ni ver publicaciones del otro. El bloqueado MUST NOT enterarse. El socio MUST poder ver su lista de bloqueados y desbloquear; desbloquear no restaura los seguimientos.

#### Scenario: Bloquear
- **GIVEN** «Tomi» y «Toro.83» se siguen entre sí
- **WHEN** «Toro.83» bloquea a «Tomi»
- **THEN** no queda ningún seguimiento entre ellos, ninguno encuentra al otro en la búsqueda y ninguno ve publicaciones del otro

#### Scenario: Bloqueado intenta seguir
- **GIVEN** «Toro.83» bloqueó a «Tomi»
- **WHEN** «Tomi» intenta seguirlo por RPC
- **THEN** la base responde `NO_DISPONIBLE`, el mismo error que si el alias no existiera

#### Scenario: Desbloquear
- **GIVEN** «Toro.83» bloqueó a «Tomi»
- **WHEN** lo desbloquea
- **THEN** se pueden volver a encontrar y seguir, pero nadie sigue a nadie hasta que lo haga de nuevo
