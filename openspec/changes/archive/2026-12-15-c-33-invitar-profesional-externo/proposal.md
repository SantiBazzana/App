# Proposal

## Why

El enlace de C-31 sirve para mirar, pero no para trabajar: el nutricionista no puede ajustar las metas ni ver el diario sin que el socio mande un enlace nuevo cada vez. C-33 le da al socio una forma de invitar a su profesional por email, con permisos explícitos, vencimiento y corte inmediato, sin obligar al profesional a crearse una cuenta (US-062, RN-CO-06, IN-01). También destraba que un menor pueda elegir "bajar grasa" con el aval de un profesional de la salud (RN-NU-08).

## What Changes

- El socio invita a un profesional por email desde la app: elige secciones (comidas, fotos de platos, peso, entrenamientos, medidas, fotos de progreso), desde cuándo ve el historial, si puede editar metas y por cuánto tiempo (30, 90 o 180 días).
- El profesional recibe un mail con la marca de la cadena. Entra a la web con un **código de 6 dígitos que le llega al mismo email**: sin contraseña ni formulario de registro. La invitación es de un solo uso, vence a los 7 días y solo la acepta el email invitado.
- Sección web `/profesional`: lista de socios que le compartieron y el diario de cada uno, en vivo mientras el acceso esté vigente.
- Si el socio lo permitió, el profesional edita las metas nutricionales (quedan con origen "profesional" y su autoría) y, en un menor, habilita el objetivo "bajar grasa". El socio recibe un aviso cada vez.
- El socio ve sus profesionales, renueva o revoca cada acceso. Se corta al revocar, vencer, retirar `compartir_profesional`, darse de baja o revocar el tutor.
- Máximo 3 accesos vigentes por socio y cadena. Un menor necesita la autorización del tutor y la fecha de nacimiento cargada.
- **Cambia una regla de C-34:** las medidas corporales y las fotos de progreso pueden compartirse con un profesional invitado (RN-CO-06), cada una por separado y con su consentimiento vigente. El entrenador, el admin y los enlaces de C-31 siguen sin verlas.
- Versión nueva de la política de privacidad (describe el acceso del profesional).

## Capabilities

### New Capabilities
- `acceso-profesional`: invitación, aceptación, alcance, vigencia, límites, renovación y cortes del acceso de un profesional a los datos de un socio.
- `diario-del-profesional`: qué ve el profesional en la web (lista de socios y diario) y cómo entra con el código por email.
- `acceso-profesional-en-la-app`: pantallas del socio para invitar, ver, renovar y revocar accesos, y ver los avisos de cambios hechos por un profesional.

### Modified Capabilities
- `metas-nutricionales`: un profesional con permiso de edición puede guardar metas con origen "profesional"; habilitar "bajar grasa" en menores.
- `consentimientos`: retirar `compartir_profesional` corta también los accesos de profesionales; retirar `medidas_corporales` vacía esa sección.
- `datos-del-titular`: la exportación y el borrado de cuenta incluyen invitaciones y accesos de profesionales.
- `mails-transaccionales`: mail de invitación al profesional.

## Impact

- **Base**: migración nueva (`invitacion_profesional`, `acceso_profesional`, RPC de invitar, aceptar, renovar, revocar, leer diario y guardar meta como profesional; cambio en el trigger de metas de menores; job diario de vencidos), pgTAP de aislamiento entre cadenas, socios y roles.
- **Edge Function**: `invitar-profesional` (crea la invitación y manda el mail; la identidad del profesional se crea con service role, nunca en el cliente).
- **Web**: `/profesional` (entrada con código, lista, diario, metas), reglas de ruta en el proxy.
- **Móvil**: pantallas en Perfil → Privacidad; aviso de cambio de metas.
- **Shared**: esquemas Zod del alcance y de las respuestas, texto legal, textos del mail.
- **KB**: modelo de datos (`acceso_profesional` con columnas, `invitacion_profesional`), RN-CO-06 y RN-PR-06 (nota de C-34), Flujo 5.
- **Legal**: texto provisorio de privacidad, a validar antes del lanzamiento (C-49).

Fuera de alcance: nutricionista que trabaja para la cadena con rol de staff (PA-21, otro change), carga de comidas por el profesional, chat o comentarios del profesional, cobro por profesional.
