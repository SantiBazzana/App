## ADDED Requirements

### Requirement: Aviso de análisis de comida terminado
Cuando un análisis de comida que pasó por la cola de reintentos termina, el socio SHALL recibir una notificación con push: "Tu análisis de comida está listo" si terminó bien, o "No pudimos analizar tu foto. Podés cargar la comida a mano." si terminó en error. La push MUST NO llevar alimentos, gramos, kcal ni macros; sus datos MUST limitarse al tipo y al identificador del análisis. Un análisis que terminó en el primer intento, mientras el socio esperaba la respuesta, MUST NO generar notificación.

#### Scenario: Listo después de un reintento
- **GIVEN** un análisis que falló una vez y salió bien en el reintento
- **WHEN** termina
- **THEN** el socio recibe "Tu análisis de comida está listo", sin datos de la comida

#### Scenario: Error después de los reintentos
- **WHEN** un análisis termina en `error` con `REINTENTOS_AGOTADOS`
- **THEN** el socio recibe "No pudimos analizar tu foto. Podés cargar la comida a mano."

#### Scenario: Análisis inmediato
- **WHEN** un análisis termina `ok` en el primer intento
- **THEN** no se crea ninguna notificación
