# perfil-social Specification

## Purpose

Perfil social opcional por cadena: activación con consentimiento, alias propio y desactivación que borra todo lo social.

## Requirements

### Requirement: Perfil social opcional y apagado por defecto
Un socio SHALL existir en lo social de una cadena solo si tiene el consentimiento `perfil_social` vigente en esa cadena y un perfil social activo. Sin los dos, ningún otro socio MUST poder encontrarlo, seguirlo ni ver nada suyo, y él MUST NOT poder buscar, seguir ni publicar.

#### Scenario: Socio nuevo
- **WHEN** una socia entra por primera vez a la cadena
- **THEN** no tiene perfil social y nadie la encuentra en la búsqueda

#### Scenario: Activar
- **GIVEN** un socio sin perfil social
- **WHEN** otorga el consentimiento `perfil_social` y elige el alias «Toro.83»
- **THEN** queda con perfil social activo y otros socios de la cadena lo encuentran como «Toro.83»

#### Scenario: Intentar seguir sin perfil
- **GIVEN** un socio sin perfil social activo
- **WHEN** intenta seguir a otro por RPC
- **THEN** la base lo rechaza con `SIN_PERFIL_SOCIAL`

### Requirement: Alias del perfil social
El perfil social SHALL tener un único dato visible: un alias de 3 a 20 caracteres entre letras, números, espacio, punto y guiones (`aliasSchema`), único en la cadena sin distinguir mayúsculas ni acentos. El alias social MUST ser independiente del alias de cada desafío. El socio MUST poder cambiarlo; el cambio se ve en todas sus publicaciones. Nunca MUST mostrarse en lo social el nombre real, la foto, la edad, el sexo ni las medidas.

#### Scenario: Alias repetido
- **GIVEN** en la cadena ya existe el alias «Lucía»
- **WHEN** otro socio elige «lucia»
- **THEN** la base lo rechaza con `ALIAS_EN_USO`

#### Scenario: Mismo alias en otra cadena
- **GIVEN** en la cadena Norte existe «Toro.83»
- **WHEN** un socio de la cadena Sur elige «Toro.83»
- **THEN** lo puede usar

#### Scenario: Alias con caracteres no permitidos
- **WHEN** un socio elige «toro@83»
- **THEN** la base lo rechaza con `DATOS_INVALIDOS`

#### Scenario: Cambiar el alias
- **GIVEN** un socio con alias «Toro.83» y dos publicaciones
- **WHEN** cambia el alias a «ElToro»
- **THEN** sus seguidores ven las dos publicaciones firmadas por «ElToro»

### Requirement: Retiro del consentimiento social
Al retirar el consentimiento `perfil_social` de una cadena, la base SHALL borrar en esa misma operación el perfil social del socio en esa cadena, sus publicaciones, los seguimientos en los dos sentidos y los bloqueos que hizo o recibió, y MUST liberar el alias. Volver a otorgarlo MUST empezar de cero.

#### Scenario: Retirar
- **GIVEN** un socio con 3 publicaciones, 5 seguidores y 2 bloqueados
- **WHEN** retira el consentimiento `perfil_social`
- **THEN** no queda ninguna de esas filas y sus seguidores ya no ven sus publicaciones

#### Scenario: Volver a activar
- **GIVEN** un socio que retiró el consentimiento social
- **WHEN** lo vuelve a otorgar y elige alias
- **THEN** arranca sin seguidores, sin seguidos y sin publicaciones

### Requirement: Membresía que deja de estar activa
Un socio cuya membresía de socio en la cadena deja de estar activa SHALL dejar de verse en lo social de esa cadena mientras dure la baja, sin borrar sus datos sociales.

#### Scenario: Baja del socio
- **GIVEN** un socio con perfil social y publicaciones
- **WHEN** el gimnasio le da de baja la membresía
- **THEN** sus seguidores dejan de ver sus publicaciones y nadie lo encuentra en la búsqueda
