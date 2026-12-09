# despliegue-y-entornos Specification

## Purpose

Cómo se construye y se despliega la plataforma en dos entornos iguales, staging y producción: la base, las Edge Functions y el panel con un workflow manual de GitHub que valida sus secretos, y la app de cada cadena con los perfiles de EAS. Los pasos que necesitan cuentas están en `docs/lanzamiento/` (C-26).

## Requirements

### Requirement: Entornos separados de staging y producción
El sistema SHALL tener dos entornos, staging y producción, cada uno con su propia base, sus funciones y su panel. Los datos y las cuentas de un entorno MUST NOT ser accesibles desde el otro.

#### Scenario: Build de staging
- **WHEN** se compila la app con el perfil de staging
- **THEN** apunta a la base de staging y no a la de producción

### Requirement: Secretos solo en los proveedores
Los secretos (service role, claves de mail, de Sentry y de terceros) SHALL vivir solo en los secretos de Supabase, Vercel, EAS o los entornos de GitHub. MUST NOT estar en el repositorio ni en el bundle de la app o del panel; la app solo lleva la URL y la clave pública.

#### Scenario: Bundle de la app sin service role
- **WHEN** se inspecciona el bundle de un build de la app o el código cliente del panel
- **THEN** no contiene la service role key ni ningún otro secreto

#### Scenario: Despliegue sin secretos cargados
- **WHEN** se dispara un despliegue a un entorno que no tiene sus secretos cargados
- **THEN** el despliegue falla antes de cambiar nada e indica qué secreto falta

### Requirement: Despliegue versionado
Los cambios de base y de funciones SHALL llegar a staging y producción solo desde las migraciones y funciones versionadas del repositorio, con un despliegue disparado a mano por entorno. El despliegue a producción MUST requerir una aprobación.

#### Scenario: Producción con aprobación
- **WHEN** alguien dispara el despliegue a producción
- **THEN** no avanza hasta que una persona autorizada lo aprueba

### Requirement: Build de la app por cliente
Cada cadena cliente SHALL tener su build de la app (DD-13) con perfiles de desarrollo, staging y producción, a partir del mismo código.

#### Scenario: Build de producción de una cadena
- **WHEN** se compila el perfil de producción para una cadena
- **THEN** el build lleva el nombre, los identificadores y los colores de esa cadena y apunta a producción

### Requirement: Checklist de lanzamiento
Antes de publicar, SHALL existir un checklist de lanzamiento con la revisión de seguridad, las decisiones pendientes, la suite en verde y la verificación visual, y MUST estar firmado por una persona.

#### Scenario: Lanzamiento sin firma
- **GIVEN** un checklist con un ítem sin cumplir o sin firma
- **WHEN** se quiere publicar en producción
- **THEN** el lanzamiento no está aprobado
