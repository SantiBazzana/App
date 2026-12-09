## ADDED Requirements

### Requirement: Aviso de salud visible
La app SHALL mostrar el aviso de que no reemplaza la consulta con un profesional de la salud en el alta (antes de empezar), en el paso de datos de los objetivos de Nutrición y en la sección Documentos de Privacidad, con el mismo texto en los tres lugares.

#### Scenario: Antes de calcular las metas
- **WHEN** un socio abre la pantalla de objetivos de Nutrición
- **THEN** ve el aviso de salud antes de calcular sus metas

#### Scenario: Consultarlo después del alta
- **GIVEN** un socio que ya completó el alta
- **WHEN** abre Perfil → Privacidad
- **THEN** ve el aviso de salud
