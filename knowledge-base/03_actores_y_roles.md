# Actores y Roles

## Actores del sistema

| Actor | Descripción | Cómo interactúa |
|---|---|---|
| Socio | Persona que entrena en un gimnasio cliente | App móvil |
| Entrenador / profesor | Empleado del gimnasio que arma rutinas y sigue socios | Panel web (y app móvil como socio, si también entrena) |
| Administrador del gimnasio | Gestiona el gimnasio en la plataforma | Panel web |
| Profesional externo | Nutricionista, deportólogo o médico invitado por un socio | Enlace de solo lectura (sin cuenta) o cuenta con rol `profesional` |
| Superadministrador | Dueño de la plataforma | Panel web, sección de plataforma |
| Menor de edad + tutor | Socio menor de 18 años; su madre, padre o tutor da la autorización | App móvil; el tutor autoriza por un flujo aparte (ver PA-09) |
| Sistema (jobs) | Tareas programadas y Edge Functions | pg_cron, Edge Functions con service role |

Un mismo usuario puede tener varias membresías (por ejemplo, ser entrenador y socio del mismo gimnasio). El rol se resuelve por membresía (`usuario × gimnasio × rol`), no por usuario.

## RBAC — Matriz de permisos

Leyenda: C = crear, R = leer, U = actualizar, D = borrar. "Propio" = solo sus propios registros. "Asignados" = socios asignados a ese entrenador que dieron el consentimiento `compartir_entrenador`.

| Recurso | Socio | Entrenador | Admin gimnasio | Profesional externo | Superadmin |
|---|---|---|---|---|---|
| Gimnasio (datos y marca) | R (el suyo) | R | RU | — | CRUD |
| Membresías / socios | R propia | R asignados | CRUD de su gimnasio | — | CRUD |
| Invitaciones | Canjear | C (si el admin lo habilita, PA-14) | CRUD | — | CRUD |
| Ejercicios globales | R | R | R | — | CRUD |
| Ejercicios del gimnasio | R | R | CRUD | — | R |
| Ejercicios personales | CRUD propio | — | — | — | — |
| Máquinas (inventario + QR) | R | R | CRUD | — | R |
| Rutinas propias / carpetas | CRUD propio | — | — | — | — |
| Plantillas de rutina | R | CRUD las suyas | CRUD del gimnasio | — | CRUD generales |
| Rutina asignada | R, copiar | CRUD a asignados | R | — | — |
| Entrenamientos y series | CRUD propio | R asignados (solo los que el socio marcó visibles) | Solo agregados | R (si el socio comparte) | Solo agregados |
| Comentarios del entrenador | R | CRU propios | — | — | — |
| Medidas corporales | CRUD propio | R asignados (si el consentimiento lo incluye, PA-03) | — | R (si comparte) | — |
| Fotos de progreso | CRUD propio | — | — | — | — |
| Metas nutricionales | CRUD propio | — | — | RU (si tiene permiso de edición, IN-01) | — |
| Registro de comidas / fotos de comidas | CRUD propio | — | **Nunca** | R (si comparte) | **Nunca** (solo con fines de soporte, PA-15) |
| Alimentos globales | R | R | R | R | CRUD |
| Alimentos y recetas personales | CRUD propio | — | — | R (si comparte) | — |
| Consentimientos | CRUD propio (otorgar/retirar) | — | — | — | R (auditoría) |
| Enlaces compartidos | CRUD propio | — | — | Usar | — |
| Desafíos | R, participar | R | CRUD | — | R |
| Avisos / notificaciones | R propias | C a asignados (PA-14) | C segmentadas | — | C globales |
| Métricas de uso | R propias | R agregadas de asignados | R agregadas del gimnasio | — | R globales |
| Planes / facturación | — | — | R su plan | — | CRUD |

Reglas transversales:
- Toda la autorización se aplica con RLS en Postgres y en las Edge Functions. La interfaz solo oculta, no protege (RN-PV-05).
- El admin del gimnasio nunca accede a datos de alimentación individuales (RN-GI-04).
- El acceso del entrenador y del profesional depende de un consentimiento vigente; si el socio lo retira, el acceso se corta al instante (RN-CO-03).

## Rutas públicas

Sin autenticación:
- Web: `/login`, `/recuperar-clave`, `/invitacion/[codigo]` (landing con la marca del gimnasio y links a las tiendas), `/compartido/[token]` (informe de solo lectura, validado por token y vencimiento), `/privacidad`, `/terminos`.
- Móvil: bienvenida, registro, login, recuperar contraseña, ingreso de código de invitación o escaneo de QR.
- Edge Functions: ninguna es pública sin JWT, salvo la verificación de token de enlace compartido (con rate limit).
