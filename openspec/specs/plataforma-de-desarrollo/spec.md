# plataforma-de-desarrollo Specification

## Purpose
Define cómo un desarrollador o un agente instala, compila, testea y verifica el proyecto, y qué controles automáticos protegen la rama principal.

## Requirements

### Requirement: Instalación y build con un solo comando
El repositorio SHALL instalarse con un único comando de instalación desde la raíz y compilar todas las apps y paquetes con un único comando de build, sin pasos manuales por paquete.

#### Scenario: Clon limpio compila
- **GIVEN** un clon limpio del repositorio con los requisitos documentados instalados
- **WHEN** se ejecuta la instalación y luego el build desde la raíz
- **THEN** ambos comandos terminan sin errores y generan los artefactos de la app web, de la app móvil y de los paquetes compartidos

### Requirement: Tests unificados
El repositorio SHALL ejecutar todos los tests unitarios de todos los paquetes con un único comando desde la raíz y MUST terminar con código de error si cualquier test falla.

#### Scenario: Test fallido corta la ejecución
- **WHEN** un test de cualquier paquete falla y se ejecuta el comando de tests desde la raíz
- **THEN** el comando termina con código distinto de cero e indica el paquete y el test que fallaron

#### Scenario: Suite verde
- **WHEN** todos los tests pasan
- **THEN** el comando termina con código cero

### Requirement: Tipado estricto obligatorio
Todo el código TypeScript del repositorio SHALL compilar en modo estricto y el chequeo de lint MUST rechazar el uso explícito de `any`.

#### Scenario: Uso de any rechazado
- **WHEN** un archivo introduce un tipo `any` explícito y se ejecuta el lint
- **THEN** el lint falla señalando el archivo y la línea

### Requirement: Base de datos local reproducible
El repositorio SHALL permitir levantar una base de datos local equivalente a la de producción, aplicando todas las migraciones versionadas desde cero, con un único comando.

#### Scenario: Reinicio desde cero
- **WHEN** se ejecuta el comando de reinicio de la base local
- **THEN** la base queda con exactamente el esquema que definen las migraciones del repositorio y el seed ficticio cargado

### Requirement: Tests de base de datos
El repositorio SHALL ejecutar tests de base de datos (pgTAP) contra la base local con un único comando y MUST terminar con código de error si alguno falla.

#### Scenario: Test de humo de base de datos
- **WHEN** se ejecuta el comando de tests de base de datos con la base local levantada
- **THEN** se ejecuta al menos el test de humo y el comando informa el resultado de cada test

### Requirement: Tipos de base de datos sincronizados
Los tipos TypeScript de la base de datos SHALL generarse desde el esquema local y el control automático MUST fallar si los tipos versionados no coinciden con el esquema actual.

#### Scenario: Tipos desactualizados
- **GIVEN** una migración nueva que cambia el esquema
- **WHEN** los tipos versionados no se regeneraron y corre el control automático
- **THEN** el control falla indicando que hay que regenerar los tipos

### Requirement: Variables de entorno sin secretos
El repositorio SHALL documentar todas las variables de entorno en un archivo de ejemplo sin valores reales, y los archivos de entorno reales MUST quedar excluidos del control de versiones.

#### Scenario: Archivo de entorno real ignorado
- **WHEN** un desarrollador crea un archivo `.env` o `.env.local` con valores reales
- **THEN** git no lo muestra como archivo para versionar

#### Scenario: Ejemplo completo
- **WHEN** se compara el archivo de ejemplo con la tabla de variables de la arquitectura
- **THEN** cada variable documentada aparece en el ejemplo con un valor de muestra no sensible

### Requirement: Control automático en cada cambio
Cada push y pull request SHALL ejecutar automáticamente lint, chequeo de tipos, tests unitarios, build, tests de base de datos y verificación de tipos generados, y MUST marcar el cambio como fallido si cualquiera falla.

#### Scenario: Pull request con lint roto
- **WHEN** se abre un pull request con un error de lint
- **THEN** el control automático termina en estado fallido y muestra el paso que falló

### Requirement: Apps arrancan en desarrollo
La app móvil y la app web SHALL arrancar en modo desarrollo con un comando desde la raíz y mostrar una pantalla inicial sin errores.

#### Scenario: Arranque web
- **WHEN** se ejecuta el comando de desarrollo de la app web
- **THEN** la app responde en localhost con una pantalla inicial y sin errores en consola

#### Scenario: Arranque móvil
- **WHEN** se ejecuta el comando de desarrollo de la app móvil
- **THEN** el servidor de desarrollo de Expo arranca y la pantalla inicial se renderiza en web o en un dispositivo sin errores
