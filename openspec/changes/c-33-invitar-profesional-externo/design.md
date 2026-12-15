# Design

## Context

- C-31 resolvió el enlace de solo lectura: `enlace_compartido`, RPC `leer_enlace_compartido` (solo `service_role`), cortes por consentimiento, tutor y baja. C-32 el PDF. C-34 dejó medidas y fotos de progreso solo para el titular.
- Hoy el rol `profesional` existe en el enum pero está bloqueado: `invitacion` lo rechaza (`check (rol <> 'profesional')`), `membresia_sede` lo rechaza (`ROL_SIN_SEDES`) y `meta_nutricional` no admite `origen = 'profesional'` desde el teléfono.
- Las tablas personales de nutrición, entrenamiento y cuerpo tienen RLS forzada de solo el titular. Nadie más lee: ni entrenador, ni admin, ni superadmin (RN-GI-04, RN-PR-06).
- Decisiones de producto confirmadas por el usuario el 2026-12-15 (ver D0).
- Governance **CRÍTICO** (identidad, RLS, consentimientos): nada de código hasta que el usuario apruebe D1–D14 y los mockups.

## Goals / Non-Goals

**Goals:** que un profesional vea y, con permiso, ajuste metas, sin crear contraseña; alcance mínimo; corte inmediato; que ninguna lectura dependa de la memoria del cliente.
**Non-Goals:** nutricionista staff de la cadena (PA-21), que el profesional cargue comidas o comente, panel para el gimnasio sobre profesionales, cobro.

## Decisions

### D0 Producto (aprobado por el usuario el 2026-12-15)

Profesional de afuera con rol `profesional`, sin contraseña ni registro: entra con un código de 6 dígitos que llega al email invitado. Vista web `/profesional`. Invitación de un uso, 7 días, solo la acepta ese email. Alcance por sección (comidas, fotos de platos, peso, entrenamientos, medidas, fotos de progreso). Diario en vivo mientras el acceso esté vigente, más historial desde una fecha que elige el socio. Acceso de 30, 90 o 180 días, renovable y revocable. Con `puede_editar_metas` edita metas y, en menores, habilita "bajar grasa". Hasta 3 accesos vigentes por socio y cadena. Menores con tutor y fecha de nacimiento.

### Decisiones técnicas (a aprobar)

- **D1 La lectura es por RPC `security definer`, no por políticas RLS nuevas.** `CHANGES.md` habla de "políticas RLS de lectura"; propongo cambiarlo. Las tablas personales siguen siendo de solo el titular, y el profesional lee por una RPC que arma una respuesta filtrada (sin notas, hora ni comentarios), como C-31. Ventajas: un solo lugar donde se verifica el alcance, columnas elegidas a mano, y ninguna política nueva que pueda abrir por accidente una tabla ajena. Alternativa: RLS con una política `profesional` en cada tabla; cada tabla nueva de datos personales hereda el riesgo y expone columnas que el profesional no debe ver.
- **D2 Identidad mínima con código por email.** El profesional es un usuario de Supabase Auth creado por el servidor (Edge Function con service role, `email_confirm = true`) la primera vez que alguien lo invita; no tiene contraseña. En la web entra con `signInWithOtp` (código de 6 dígitos al email, `shouldCreateUser = false`) y la sesión es la de siempre, con renovación y cookies de `@supabase/ssr`. Así cada cambio de metas queda atribuido a una persona y el corte es inmediato. Alternativa: token en el enlace con permisos de edición; no deja saber quién cambió qué y un reenvío por WhatsApp daría edición a un tercero. Los límites de envío del código son los de Supabase Auth; sumamos máximo 10 invitaciones por día por socio.
- **D3 Aceptar es una RPC que compara emails.** `aceptar_invitacion_profesional(token)` exige sesión, que el email verificado de la sesión sea el invitado, que no esté vencida, usada ni revocada. Crea (si no existe) la membresía `profesional` en esa cadena y el acceso. El token es de 32 bytes, se guarda su SHA-256, vive en el link del mail y se usa una vez. Un email que no coincide recibe el mismo mensaje que un token inexistente.
- **D4 Modelo.** `invitacion_profesional` (id, socio_id, gimnasio_id, email, token_hash, secciones, historial_desde, puede_editar_metas, dias, vence_en de 7 días, aceptada_en, revocada_en, creada_en) y `acceso_profesional` (id, socio_id, gimnasio_id, profesional_id, invitacion_id, secciones, historial_desde, puede_editar_metas, deficit_habilitado_en, vence_en, revocado_en, accesos, ultimo_acceso_en, creado_en). Columnas en lugar del `alcance` jsonb de la KB, como en C-31, para que la base valide con restricciones; la KB se actualiza. `secciones` ⊆ {comidas, fotos, peso, entrenamientos, medidas, fotos_progreso}; `fotos` solo con `comidas`. Un acceso vigente por (socio, cadena, profesional). RLS forzada: el socio lee sus invitaciones y accesos sin hashes, el profesional lee los suyos por RPC, sin insert, update ni delete directos.
- **D5 Vigencia y cambios.** 30, 90 o 180 días desde la aceptación. Renovar fija un `vence_en` nuevo desde hoy. El socio puede achicar o agrandar secciones y activar o quitar `puede_editar_metas` en cualquier momento (el cambio rige en la siguiente solicitud). Revocar vale siempre, aun con la cadena suspendida o sin consentimiento.
- **D6 Cada solicitud vuelve a verificar todo.** Para leer o escribir como profesional se exige: acceso no revocado ni vencido, `compartir_profesional` vigente, membresía de socio activa, cadena no dada de baja, autorización del tutor vigente si el socio es menor, y membresía `profesional` activa en la cadena. Retirar `compartir_profesional` o dar de baja al socio además marca `revocado_en` en sus accesos; volver a otorgar el consentimiento no los reactiva (hay que invitar de nuevo). Si se retira `registro_nutricional`, el acceso sigue pero sin comidas, agua ni fotos; si se retira `medidas_corporales`, sin medidas ni fotos de progreso. Cadena **suspendida**: se lee, no se edita (RN-TE-04).
- **D7 Metas por RPC propia.** `guardar_meta_profesional` exige acceso con `puede_editar_metas`, cadena activa y guarda con `origen = 'profesional'` y `editada_por` del profesional. La política de la tabla sigue prohibiendo ese origen al socio. Los cálculos (Mifflin, reparto) no se repiten: el formulario web usa `packages/shared`; la base solo valida rangos como hoy. El socio recibe un aviso cada vez que un profesional cambia sus metas.
- **D8 "Bajar grasa" en menores.** `deficit_habilitado_en` lo escribe solo la RPC `habilitar_deficit_menor` (profesional con `puede_editar_metas`; un tutor no puede, RN-NU-08). El trigger `validar_meta_nutricional` acepta "bajar grasa" de un menor solo si hay un acceso vigente con ese campo cargado. Se pierde al revocar, vencer, quitar el permiso o retirar el consentimiento. **Pregunta abierta Q1** (abajo): qué pasa con la meta ya guardada.
- **D9 Datos que ve y fotos.** La RPC `leer_diario_profesional(socio, desde, hasta)` devuelve, recortado a `[max(historial_desde, desde), hoy]`: comidas con ítems y agua, metas, peso (de los entrenamientos), entrenamientos, medidas corporales y rutas de fotos de platos y de progreso. Nunca notas, hora de comida, comentarios del entrenador, email ni fecha de nacimiento. Las fotos las firma el servidor web con la service role por 10 minutos solo si la RPC devolvió la ruta (patrón C-31). Fotos de progreso: nunca para un menor (C-34). El compartir con entrenador (C-40) sigue sin incluir medidas ni fotos.
- **D10 Límite de 3.** Entre accesos vigentes e invitaciones pendientes, con `pg_advisory_xact_lock` por socio y cadena, como C-31.
- **D11 Menores.** Crear invitaciones exige autorización del tutor vigente y fecha de nacimiento (`FALTA_FECHA_NACIMIENTO`), igual que C-31 D6. Si el tutor revoca, los accesos se cortan.
- **D12 Quién envía el mail.** Edge Function `invitar-profesional`: llama la RPC con el JWT del socio (la base decide), crea el usuario si falta y manda el mail con el enviador de `packages/shared`; si el mail falla, la invitación queda "sin enviar" y se puede reenviar (token nuevo). Si el enviador no se puede importar en Deno, el envío va por una ruta del servidor web; se resuelve en la primera tarea.
- **D13 Sin acceso del gimnasio.** Admin, jefe y superadmin no leen invitaciones ni accesos ni lo que el profesional ve: sin políticas, con pgTAP que lo prueba. El superadmin solo audita consentimientos, como hoy.
- **D14 Privacidad versión nueva** (se vuelve a aceptar) porque cambia quién puede ver datos sensibles. Texto provisorio, validación legal en C-49.

### Preguntas abiertas — resueltas el 2026-12-15 con las recomendaciones (Q1: historial + aviso y elegir otro objetivo; Q2: aviso en la app y push)

- **Q1** Cuando se pierde la habilitación del déficit (revocación, vencimiento), ¿qué pasa con la meta "bajar grasa" de la persona menor? Recomiendo: la meta queda como historial, la app muestra un aviso y exige elegir otro objetivo en el próximo ingreso a Nutrición; hasta entonces no se muestran comparaciones contra esa meta. Alternativa: la base inserta de inmediato una meta "mantener" (las calorías no se pueden recalcular en SQL sin duplicar fórmulas, regla 6).
- **Q2** Aviso al socio por cambios del profesional: ¿notificación dentro de la app solamente o también push? Recomiendo las dos, solo para cambios de metas y de déficit.

## Risks / Trade-offs

- [El email del profesional está mal escrito] → el socio revoca y reinvita; no hay acceso hasta que el dueño del email use el código.
- [Alguien con acceso al email del profesional] → es el mismo riesgo que cualquier recuperación de contraseña; el socio ve último acceso y cantidad de aperturas y revoca en un toque.
- [El profesional descarga o copia datos] → inevitable; aviso al invitar y en la web.
- [Foto firmada sigue viva tras revocar] → hasta 10 minutos; aceptado (igual que C-31).
- [Un mismo profesional con varios socios de varias cadenas] → una membresía `profesional` por cadena; la lista de la web agrupa por cadena y cada lectura valida el acceso de esa cadena.
- [Cambia RN-PR-06 de C-34] → documentado en KB; los enlaces y el PDF siguen sin medidas ni fotos de progreso.

## Migration Plan

Migración aditiva: tablas nuevas, RPC nuevas, un cambio en `validar_meta_nutricional` y en `retirar_consentimiento`/`revocar_tutor`. Vuelta atrás: quitar tablas y RPC, restaurar las funciones; no hay datos previos que migrar.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-15)
- Mockups: `mockups/`
- Approval: approved (2026-12-15, by user)
- Preview: rendered (2026-12-15, `mockups/previews/`)
- Visual verify: passed (2026-12-15) para la web: capturas a 390×844 y 1440×900 de ingreso, invitación, lista de socios, diario, metas y acceso terminado en `mockups/verify/` (las genera `e2e/panel/profesional-invitado.spec.ts` con `CAPTURAS=<carpeta>`), sin desbordes ni diferencias con los mockups. Las pantallas de la app móvil se verifican en el teléfono (pendiente).
