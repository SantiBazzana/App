# Proposal

## Why

El gimnasio paga por la app para retener socios, pero hoy no puede ver si la usan ni quién dejó de venir. C-42 le da las métricas de uso (US-077, RN-GI-02) y la lista de socios en riesgo de abandono (RN-GI-01), siempre sin datos de alimentación (RN-GI-04). Los entrenamientos ya están en el servidor (C-14) y el panel ya tiene la sección Métricas marcada como "Pronto" (C-35). C-43 va a usar la misma lista para mandar avisos.

## What Changes

- **Panel, Métricas → Uso** (Jefe y admin de sede): socios activos y entrenamientos por semana de las últimas 12 semanas, horarios pico por día y franja de 2 horas, y retención a 30, 60 y 90 días desde el alta. Son números agregados. Con menos de 5 socios activos en el alcance no se muestran, porque dejarían ver la actividad de una persona.
- **Panel, Métricas → Socios en riesgo**: socios activos que llevan N días o más sin registrar entrenamientos, con nombre, email, sedes, alta y fecha del último entrenamiento. Se filtra por sede y por tiempo sin entrenar. No muestra qué entrenaron ni nada de alimentación.
- **Umbral configurable**: cada cadena define N (de 5 a 60 días, 10 por defecto). Lo cambia el Jefe y vale para toda la cadena.
- **Alcance por sede**: el Jefe ve toda la cadena y puede filtrar; el admin de sede ve solo a los socios de sus sedes.
- **Cálculo en el momento, sin pg_cron**: cambia el scope de `CHANGES.md` y el Flujo 6. La lista queda siempre al día y no hace falta una tabla nueva con datos de personas (ver `design.md` D2).
- **Política de privacidad, versión nueva**: hoy dice que el gimnasio "solo recibe números de uso de la app, sin datos de cada persona". Con la lista de riesgo eso deja de ser cierto. El texto nuevo aclara que el gimnasio ve la fecha del último entrenamiento. La app pide aceptar la versión nueva con el mecanismo que ya existe.
- **Corrección**: un socio dado de baja que vuelve con una invitación renueva su fecha de alta. Hoy conserva la vieja y quedaría en riesgo el mismo día que vuelve.
- Fuera de alcance: avisar a los socios en riesgo (C-43), ingresos reales del control de acceso (C-50), métricas de toda la plataforma (C-44), exportar la lista, y métricas para el entrenador.

## Capabilities

### New Capabilities
- `metricas-del-gimnasio`: métricas agregadas de uso, su alcance por rol y sede, y sus límites de privacidad.
- `socios-en-riesgo`: quién está en riesgo, el umbral de la cadena y la lista del panel.

### Modified Capabilities
- `panel-del-gimnasio`: la sección Métricas pasa a estar disponible ("Navegación por rol").
- `consentimientos`: la política de privacidad dice qué ve el gimnasio de cada socio.
- `socios-del-gimnasio`: la fecha de alta se renueva al volver después de una baja (requisito nuevo "Fecha de alta al volver").

## Impact

- **Base**: una migración. Suma una columna en `gimnasio`, un índice en `entrenamiento`, dos RPC de lectura, una para el umbral y un cambio de una línea en `privado.aplicar_invitacion`. Sin tablas nuevas. Tests pgTAP de cruce entre cadenas, roles y sedes.
- **Panel** (`apps/web`): rutas `metricas` y `metricas/riesgo`, i18n y gráficos en SVG de servidor (sin librería nueva, como en C-40).
- **`packages/shared`**: esquemas Zod de las respuestas, cálculos de presentación y el texto de privacidad.
- **App**: sin código nuevo; vuelve a pedir la aceptación de la política de privacidad.
- **Governance**: ALTO. El texto de privacidad es CRÍTICO y necesita aprobación explícita. Visual: requiere mockups aprobados antes de `apply`.
- Dependencias cumplidas: C-14 y C-35. Desbloquea C-43 y C-50.
