# Proposal

## Why

Desde C-07 los socios reales se pueden sumar al gimnasio, pero todavía no aceptaron términos ni privacidad, y no hay forma de que decidan qué datos comparten. La app va a guardar datos de salud y alimentación, que son datos sensibles (Ley 25.326, RN-PV-01): antes de C-20 (nutrición) y del acceso del entrenador hace falta un registro de consentimientos explícitos, separados, con historial y que se puedan retirar (RN-CO-01 a 03). Hoy `tiene_consentimiento` es un stub que siempre responde "no" (C-02).

Decisiones del usuario (2026-12-01):

- **Consentimientos por gimnasio**: lo que se acepta en la app de un gimnasio no vale en otro (DD-13).
- **PA-03**: "compartir con el entrenador" cubre solo los entrenamientos; las medidas y las fotos de progreso son para el profesional de la salud que el socio invite (RN-CO-06).
- **División**: este change no incluye la autorización del tutor de menores (por email o en el gimnasio, PA-09), que pasa a un change nuevo, **C-52**. Acá solo se bloquea la nutrición para menores hasta que exista esa autorización.

## What Changes

- **Base (CRÍTICO)**:
  - tabla `consentimiento` por persona y cadena, con historial inmutable: versión del texto, fecha, IP, dispositivo y fecha de retiro. Solo se agrega o se retira, nunca se edita ni se borra;
  - tipos `terminos`, `privacidad`, `registro_nutricional`, `fotos_ia`, `compartir_entrenador`, `compartir_profesional` y `autorizacion_tutor` (este último lo usa C-52);
  - RPC para otorgar y retirar, con la IP y el dispositivo tomados del pedido;
  - `tiene_consentimiento` real, por cadena: el entrenador ve a un socio solo si este dio "compartir con el entrenador" en esa cadena, y deja de verlo en la consulta siguiente al retiro;
  - lectura de auditoría para el superadmin.
- **Textos legales**: términos y privacidad **provisorios** (marcados como tales, a revisar por un abogado antes del lanzamiento), con número de versión, en `packages/shared` para que la app y la web muestren lo mismo.
- **App**:
  - onboarding después de sumarse al gimnasio: aceptar términos y privacidad (obligatorio) y elegir por separado los consentimientos opcionales, todos apagados por defecto, con el aviso de que la app no reemplaza la consulta con un profesional (RN-PV-06);
  - si cambia la versión de los términos o la privacidad, se vuelven a pedir;
  - Perfil → Privacidad: ver, otorgar y retirar cada consentimiento;
  - Nutrición: sin el consentimiento de registro nutricional, invita a darlo; si la persona es menor, la nutrición queda bloqueada con el aviso de que hace falta la autorización del tutor (llega en C-52).
- **Panel web**: páginas públicas `/terminos` y `/privacidad` con los mismos textos.

## Capabilities

### New Capabilities
- `consentimientos`: registro, historial inmutable, otorgar y retirar, versión de los textos legales, efecto inmediato en los accesos y bloqueo de la nutrición para menores sin autorización.

### Modified Capabilities
- `roles-y-alcance-por-sede`: "Socios visibles para un entrenador" pasa a usar el consentimiento real, por cadena, con corte inmediato al retirarlo.

## Impact

- **Base**: migración nueva, `tiene_consentimiento(usuario, cadena, tipo)` con la nueva firma (se recrean las funciones que la usan), tests pgTAP.
- **App**: pantallas de onboarding, Privacidad y lectura de textos legales; guarda de navegación nueva (pestañas solo con términos y privacidad vigentes).
- **Panel web**: `/terminos` y `/privacidad`.
- **Governance CRÍTICO** (consentimientos, privacidad): no se escribe código hasta que el usuario apruebe este plan. Es **visual**: después del plan va el mockup.
- **CHANGES.md**: se agrega C-52 `autorizacion-tutor` (depende de C-06; usa Resend como servicio de mails, decisión del usuario) y se ajusta el alcance de C-06.
- **Fuera del código**: los textos legales definitivos los escribe o revisa un abogado antes del lanzamiento.
