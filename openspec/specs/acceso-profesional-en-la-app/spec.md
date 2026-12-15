# acceso-profesional-en-la-app Specification

## Purpose

TBD - created by archiving change c-33-invitar-profesional-externo. Update Purpose after archive.

## Requirements

### Requirement: Profesionales en Perfil
La app SHALL ofrecer en Perfil → Privacidad una pantalla «Mis profesionales» con las invitaciones pendientes y los accesos vigentes, vencidos y revocados: email, qué comparte, vencimiento, si puede editar metas, aperturas y último acceso.

#### Scenario: Sin profesionales
- **GIVEN** un socio sin invitaciones
- **WHEN** abre «Mis profesionales»
- **THEN** ve una explicación y el botón para invitar

### Requirement: Invitar desde la app
La app SHALL permitir invitar con email, secciones, historial desde una fecha, duración y permiso de edición de metas, y mostrar un resumen claro de lo que verá el profesional antes de confirmar. Si falta el consentimiento, la fecha de nacimiento o la autorización del tutor, MUST explicar qué falta y llevar a resolverlo. Los errores del servidor (límite de 3, mismo profesional, sin conexión) MUST mostrarse en español rioplatense.

#### Scenario: Resumen previo
- **WHEN** el socio completa el formulario
- **THEN** ve «Verá: comidas, peso… · Podrá editar tus metas · Hasta el 13/03» antes de enviar

#### Scenario: Sin conexión
- **WHEN** envía sin internet
- **THEN** ve que debe tener conexión y no se pierde lo que cargó

### Requirement: Pendientes, reenvío y revocación
El socio SHALL poder reenviar una invitación pendiente (genera un token nuevo e invalida el anterior), cancelarla, renovar un acceso y revocarlo con una confirmación que explique que el profesional pierde acceso en su próxima solicitud.

#### Scenario: Reenviar
- **GIVEN** una invitación pendiente
- **WHEN** el socio la reenvía
- **THEN** el link del mail anterior deja de funcionar

### Requirement: Aviso de cambios del profesional
La app SHALL avisar al socio, dentro de la app y con push, cuando un profesional cambie sus metas o habilite o quite «bajar grasa», indicando qué cambió, y mostrar en Nutrición que esas metas son «de tu profesional».

#### Scenario: Meta cambiada
- **GIVEN** un acceso con permiso de edición
- **WHEN** el profesional guarda una meta nueva
- **THEN** el socio ve el aviso con los valores nuevos y puede volver a editarlas él

### Requirement: Sin acceso del gimnasio
Esta pantalla MUST NOT mostrarse en el panel web del gimnasio ni dar al personal ninguna vista de los accesos.

#### Scenario: Panel del admin
- **WHEN** un admin abre el panel
- **THEN** no hay ninguna sección de profesionales de los socios
