# Proposal

## Why

El 2026-11-30 el usuario decidió que **cada cadena cliente tenga su propia app** en las tiendas (por ejemplo, "LEVEL GYM TRAINING"), generada desde el mismo código, para que cada dueño sienta la app como exclusiva. Hasta ahora el modelo era el opuesto: una sola app con "Cambiar de gimnasio" y los datos personales acompañando a la persona entre cadenas (DD-05, DD-11). Conviene cambiarlo ahora, antes de C-05 (login real), porque todavía hay poco construido encima.

Decisiones del usuario (2026-11-30):

- Una app por cadena, publicada con la **cuenta de empresa de cada gimnasio** en Apple y Google, con el usuario como administrador.
- **Una sola base** por ahora. Con nuevos clientes se decide si van a la misma base o a un proyecto nuevo.
- **Opción A de cuentas**: un mismo email es un mismo usuario (misma contraseña, Google o Apple), pero **todo lo demás es de cada gimnasio**: perfil, preferencias, entrenamientos, comidas y medidas. Los datos no viajan entre apps.
- Un **interruptor de servicio por cadena**, para cortar la app si el gimnasio deja de contratar.

## What Changes

- **Base (migración nueva, CRÍTICO)**:
  - **BREAKING**: el `perfil` global queda solo como identidad de la cuenta (superadmin, borrado). Nombre, apellido, fecha de nacimiento, sexo, altura, preferencias y autorización del tutor pasan a un **perfil por cadena** (persona × cadena), con RLS y tests de que una cadena nunca ve el perfil de otra, aunque sea la misma persona.
  - El perfil de la cadena se crea solo al darse de alta la primera membresía de la persona en esa cadena, con los valores por defecto.
  - Lo que el staff ve de cada persona (nombre y apellido) sale del perfil de **esa** cadena.
  - Una consulta pública mínima del **estado del servicio** de una cadena (activo, suspendido o baja), sin sesión, que no devuelve ningún otro dato.
  - Regla para los changes que vienen: toda tabla de datos personales (entrenamientos, comidas, medidas, fotos) lleva la cadena y se aísla por ella.
- **App móvil**:
  - **Una configuración por cliente** (nombre de la app, identificadores de tienda, ícono, splash, color, cadena y conexión a la base) y un build por cliente. Hay un cliente de desarrollo apuntando a las cadenas del seed.
  - **BREAKING**: la app queda **fija a su cadena**. Se quitan la elección de cadena activa y la hoja "Cambiar de gimnasio".
  - La bienvenida muestra la **marca del gimnasio**, no la de la plataforma.
  - Si la persona inicia sesión pero no es parte de esa cadena, ve "Todavía no sos parte de <gimnasio>" y puede cerrar sesión.
  - Interruptor de servicio: con la cadena de baja, la app muestra que el servicio finalizó. Con la cadena suspendida, muestra un aviso y deja solo leer.
  - Preferencias leídas y guardadas en el perfil de la cadena de la app.
- **Documentación**:
  - Nueva DD-13 ("Una app por cadena"). DD-05 y DD-11 quedan reemplazadas en lo que se contradice. PA-17 baja de relevancia: el nombre de la plataforma ya no se ve en las apps.
  - `CHANGES.md`: alcance de C-05, C-07, C-08, C-25, C-37 y C-49 ajustado (login dentro de la app de una cadena, borrado de cuenta por cadena, publicación por cliente).

## Capabilities

### New Capabilities
- `app-de-la-cadena`: cada build representa a una sola cadena; su marca, el acceso solo para personas de esa cadena y el estado del servicio (activo, suspendido o baja).

### Modified Capabilities
- `identidad-y-perfil`: el perfil pasa a ser por cadena; la cuenta global solo guarda la identidad.
- `cadena-activa`: se quitan la elección de cadena y "Cambiar de gimnasio"; las sedes habituales quedan como las de la cadena de la app.
- `apariencia-y-preferencias`: el color sale de la cadena de la app; las preferencias se guardan en el perfil de esa cadena.
- `aislamiento-entre-cadenas`: excepción acotada para consultar sin sesión el estado del servicio de una cadena.

## Impact

- **Base**: migración nueva sobre la de C-02; funciones de alcance y hook de claims revisados; tests pgTAP nuevos y ajustados; tipos regenerados. Governance **CRÍTICO**: no se escribe código hasta que el usuario apruebe este plan.
- **App móvil**: `app.json` pasa a una configuración por cliente; se quita la elección de cadena; cambia la bienvenida y se suman dos pantallas. Es un cambio visual, así que requiere un mockup aprobado antes de `apply` (política `system-and-mockups`).
- **Tiendas y contratos (fuera del código)**: cada gimnasio necesita su cuenta de empresa en Apple (USD 99 por año) y en Google Play (USD 25 una vez), con D-U-N-S. El contrato debe cubrir licencia, baja y entrega y borrado de los datos de los socios (Ley 25.326).
- **Dependencias**: C-05 pasa a depender de este change.
