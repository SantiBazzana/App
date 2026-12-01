# Preguntas Abiertas

## Inconsistencias detectadas

### IN-01 — ¿El profesional externo es de solo lectura o puede editar metas?
**Roles de usuario dice**: "Profesional externo: acceso de solo lectura a la información que el socio decida compartir".
**Sección 2.7 dice**: el profesional invitado puede "ajustar las metas de macros", y la 2.1 dice que el nutricionista puede editar las metas.
**Impacto**: definición del rol y de las políticas RLS sobre `meta_nutricional`.
**Resolución propuesta**: dos niveles. El enlace compartido es siempre de solo lectura; el profesional invitado como usuario puede editar metas solo si el socio activa `puede_editar_metas`.

### IN-02 — Visibilidad para el entrenador: ¿global o por entrenamiento?
**Roles dice**: el entrenador ve el progreso "solo si el socio lo autorizó".
**Sección 1.4 dice**: al terminar, el socio elige "si es visible para su entrenador".
**Impacto**: RLS del entrenador.
**Resolución propuesta**: hacen falta las dos cosas. Consentimiento global `compartir_entrenador` y, además, `visible_entrenador` por entrenamiento (con la opción "visible por defecto" en preferencias).

### IN-03 — Alta por invitación en Fase 1 sin panel de gimnasio
**Fase 1 dice**: "alta por invitación al gimnasio".
**Fase 3 dice**: el panel web del gimnasio (donde se generan invitaciones) llega recién en la Fase 3.
**Impacto**: en la Fase 1 nadie puede generar invitaciones sin acceso técnico.
**Resolución propuesta**: en la Fase 1, una pantalla web mínima de superadmin para crear gimnasios y códigos de invitación, o un script. El panel completo queda para la Fase 3.

### IN-04 — Consentimientos de datos sensibles y Fase 1
**Privacidad dice**: consentimiento explícito y separado para el registro nutricional (Ley 25.326).
**Plan de fases**: los consentimientos no figuran explícitamente en la Fase 1, pero la Fase 1 ya incluye registro de comidas.
**Resolución propuesta**: los consentimientos, términos, privacidad, exportar y borrar cuenta entran en la Fase 1.

### IN-05 — Entrenador asigna rutinas en Fase 1 vs. entrenadores en Fase 3
**Sección 1.3**: el entrenador asigna rutinas y el socio las ve con su etiqueta.
**Fase 3**: "entrenadores".
**Resolución propuesta**: en la Fase 1 el socio puede ver rutinas asignadas (cargadas por seed) para dejar listo el modelo; la asignación desde el panel llega en la Fase 3.

### IN-06 — Navegación con "tres o cuatro" pestañas
**Diseño dice**: "tres o cuatro pestañas: Inicio, Entrenamiento, Nutrición y Perfil" (enumera cuatro).
**Resolución propuesta**: cuatro pestañas.

## Preguntas abiertas (priorizadas)

| ID | Prioridad | Pregunta | Bloquea | Decisor |
|---|---|---|---|---|
| PA-01 | ~~Alta~~ Resuelta | ¿Un socio puede pertenecer a más de un gimnasio a la vez? ¿Cómo elige cuál ve (marca, rutinas)? **Resuelta el 2026-11-30: el cliente es la cadena con sedes (DD-10); una persona, un login (DD-11, reemplazada el mismo día por DD-13: una app por cadena y datos por cadena); roles Jefe de Administradores, admin de sede y entrenador por sedes (DD-12).** | — | Producto (usuario) |
| PA-02 | Alta | ¿Puede alguien usar la app sin gimnasio (B2C), aunque sea en el futuro? | Onboarding F1 | Producto |
| PA-03 | Alta | ¿El consentimiento "compartir con el entrenador" incluye medidas corporales y fotos de entrenamiento, o solo entrenamientos? | RLS F1/F3 | Producto + legal |
| PA-04 | Alta | Imágenes de los 300 ejercicios: ¿se producen, se licencian (proveedor) o se lanza sin imágenes? | Contenido F1 | Producto |
| PA-05 | Media | ¿Qué modelo de visión se usa (Claude, Gemini o GPT)? Propuesta: benchmark con 50 platos argentinos pesados, midiendo error de kcal y costo por análisis, antes de decidir. | F2 | Equipo técnico |
| PA-06 | Media | ¿Hace falta registrar comidas offline o solo entrenamientos? | Arquitectura offline | Producto |
| PA-07 | Media | Validar con un nutricionista los ajustes por objetivo y el reparto de macros (SU-10, SU-11). | F1 nutrición | Profesional |
| PA-08 | ~~Media~~ Resuelta | Sexo para Mifflin-St Jeor: ¿cómo se trata "otro / prefiero no decir"? **Resuelta el 2026-11-30: promedio de ambas fórmulas (constante −78), RN-NU-01.** | — | Producto |
| PA-09 | Alta | Flujo de autorización del tutor para menores: ¿cómo se verifica (email del tutor, firma en el gimnasio)? *Resuelto en parte (2026-11-30): el tutor solo autoriza el uso del módulo de nutrición; el déficit calórico lo habilita únicamente un profesional de la salud (RN-NU-08). Sigue abierto cómo se verifica al tutor.* | F1 legal | Legal |
| PA-10 | Media | ¿Alcanza el cifrado en reposo de disco de Supabase o se requiere cifrado a nivel de columna para datos de salud? | Seguridad | Legal + técnico |
| PA-11 | ~~Baja~~ Resuelta | Volumen en ejercicios asistidos y con peso corporal: ¿usar el peso corporal registrado? **Resuelta el 2026-11-30: sí (peso, peso + lastre, peso − asistencia); sin peso registrado no suma, RN-EN-07.** | — | Producto |
| PA-12 | Baja | Pasarela de cobro a gimnasios: ¿Mercado Pago, Stripe o factura manual? ¿Facturación electrónica AFIP/ARCA? | F4 | Negocio |
| PA-13 | Media | ¿Qué pasa con los socios si el gimnasio da de baja la suscripción? (supuesto SU-05: solo lectura + exportación) | Términos | Negocio |
| PA-14 | Baja | ¿El entrenador puede generar invitaciones y mandar avisos o solo el admin? *Invitaciones resuelto (2026-11-30): no puede invitar (PA-20). Sigue abierto si puede mandar avisos.* | F3 | Producto |
| PA-15 | Media | Al borrar la cuenta, ¿se conservan entrenamientos anonimizados para las métricas del gimnasio? | F1 privacidad | Legal |
| PA-16 | Media | ¿Licencia de uso de ARGENFOODS para un producto comercial? | Datos F1 | Legal |
| PA-17 | Baja | Nombre de la plataforma (marca propia) y dominio. Desde DD-13 las apps llevan la marca de cada gimnasio, así que el nombre de la plataforma solo se ve en el panel, la web comercial y los contratos. | Design system | Usuario |
| PA-18 | Baja | Planes y precios: límites por plan (socios, análisis IA por día). | F2/F4 | Negocio |
| PA-19 | Media | Control de acceso de cada cadena (por ejemplo, el reconocimiento facial de LEVEL): ¿qué proveedor usan, tiene API o webhooks y con qué dato identifica al socio (DNI, número de socio, email)? Solo se reciben eventos de ingreso (quién, sede, hora), **nunca datos biométricos**, y con consentimiento del socio. | Integración de acceso (C-50) | Negocio + cada cadena |
| PA-20 | ~~Baja~~ Resuelta | ¿Quién invita a los socios a la cadena? **Resuelta el 2026-11-30: el Jefe de Administradores y los admins de sede (de sus sedes); los entrenadores no (resuelve también PA-14). Carga inicial con invitaciones individuales por email (RN-AU-05 a RN-AU-08).** | — | Producto |
