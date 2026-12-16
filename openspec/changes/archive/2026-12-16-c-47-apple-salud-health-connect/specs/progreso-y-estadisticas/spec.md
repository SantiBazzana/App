# progreso-y-estadisticas

## ADDED Requirements

### Requirement: Tarjeta Pasos
Con la salud del teléfono conectada, Progreso SHALL mostrar una tarjeta «Pasos» con el total de hoy, un gráfico de los últimos 7 días y el promedio de los días completos. SHALL funcionar sin conexión a internet y decir de dónde salen los datos.

#### Scenario: Semana con datos
- **GIVEN** un socio conectado con 6.240 pasos hoy y un promedio de 8.050 en los 6 días anteriores
- **WHEN** abre Progreso sin internet
- **THEN** ve 6.240 pasos hoy, las 7 barras y el promedio de 8.050

### Requirement: Invitación a conectar
Sin conexión con la salud del teléfono, Progreso SHALL mostrar una sola invitación a conectarla, que el socio puede ocultar. Una vez oculta, MUST NOT volver a aparecer en ese teléfono, y la opción sigue en Perfil.

#### Scenario: Ocultar la invitación
- **WHEN** el socio toca «Ahora no» en la invitación
- **THEN** la tarjeta desaparece y no vuelve al abrir Progreso otra vez
