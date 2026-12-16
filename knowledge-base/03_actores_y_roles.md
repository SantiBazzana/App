# Actores y Roles

## Actores del sistema

| Actor | Descripción | Cómo interactúa |
|---|---|---|
| Socio | Persona que entrena en una cadena cliente; tiene una o más sedes habituales | App móvil |
| Entrenador / profesor | Empleado de la cadena que trabaja en una o más sedes; arma rutinas y sigue a los socios de sus sedes | Panel web (y app móvil como socio, si también entrena) |
| Jefe de Administradores | Gerente o dueño de la cadena (uno o más). Crea sedes, da de alta a los administradores de sede y gestiona la marca | Panel web |
| Administrador de sede | Gestiona una sede (uno o más por sede). Da de alta y de baja a los entrenadores de su sede | Panel web |
| Nutricionista de la cadena | Personal de la cadena que arma dietas para los socios que lo eligen (C-55) | Panel web |
| Profesional externo | Nutricionista, deportólogo o médico invitado por un socio | Enlace de solo lectura (sin cuenta) o cuenta con rol `profesional` |
| Superadministrador | Dueño de la plataforma | Panel web, sección de plataforma |
| Menor de edad + tutor | Socio menor de 18 años; su madre, padre o tutor da la autorización | App móvil; el tutor autoriza por un flujo aparte (ver PA-09) |
| Sistema (jobs) | Tareas programadas y Edge Functions | pg_cron, Edge Functions con service role |

"Gimnasio" = **la cadena** (el cliente, DD-10). Una cadena tiene **sedes**.

Un mismo usuario puede tener varias membresías: por ejemplo, ser entrenador y socio de la misma cadena, o socio de dos cadenas (la app muestra una cadena activa por vez, DD-11). El rol se resuelve por membresía (`usuario × cadena × rol`), no por usuario.

### Alcance de cada rol (DD-12)

| Rol | Alcance | Puede |
|---|---|---|
| `jefe_admin` | Toda la cadena | Crear y editar sedes; dar de alta y de baja a admins de sede; marca de la cadena; todo lo que puede un admin de sede, en todas las sedes |
| `admin_sede` | Las sedes que tiene asignadas | Dar de alta y de baja a entrenadores en su sede; máquinas y QR de su sede; métricas agregadas de su sede |
| `entrenador` | Las sedes donde trabaja | Ver a los socios de esas sedes que dieron `compartir_entrenador`; plantillas y rutinas asignadas; comentarios |
| `nutricionista` | Solo los socios de sus sedes que lo eligieron (C-55) | Ver comidas y agua (90 días), objetivo y metas; cambiar metas; armar, publicar y quitar dietas. Lo suman el Jefe y el admin de sede. No ve fotos, peso, medidas, entrenamientos ni notas |
| `socio` | Su membresía con la cadena | Sus datos; elegir sus sedes habituales |
| `profesional` | Lo que cada socio le compartió | Ver (y editar metas o habilitar déficit en menores, si se lo permitió) |

Las sedes habituales del socio se suman de tres formas: las elige él, se suman al registrar un entrenamiento o escanear una máquina en una sede, o se suman al entrar por el control de acceso (integración futura, PA-19). Cada una guarda su origen.

En la matriz de abajo, "Admin" cubre a `jefe_admin` (toda la cadena) y a `admin_sede` (solo sus sedes).

## RBAC — Matriz de permisos

Leyenda: C = crear, R = leer, U = actualizar, D = borrar. "Propio" = solo sus propios registros. "Asignados" = socios asignados a ese entrenador que dieron el consentimiento `compartir_entrenador`.

| Recurso | Socio | Entrenador | Admin (jefe / sede) | Profesional externo | Superadmin |
|---|---|---|---|---|---|
| Cadena (datos y marca) | R (la suya) | R | R; U solo `jefe_admin` | — | CRUD |
| Sedes | R | R | R; CRUD solo `jefe_admin`; U su sede `admin_sede` | — | CRUD |
| Membresías de staff (admins de sede, entrenadores) | — | R propia | `jefe_admin`: CRUD de admins de sede; `admin_sede`: CRUD de entrenadores de su sede | — | CRUD |
| Membresías / socios | R propia; CRUD sus sedes habituales | R socios de sus sedes | CRUD de su alcance | — | CRUD |
| Invitaciones | Canjear | C (si el admin lo habilita, PA-14) | CRUD | — | CRUD |
| Ejercicios globales | R | R | R | — | CRUD |
| Ejercicios del gimnasio | R | R | CRUD | — | R |
| Ejercicios personales | CRUD propio | — | — | — | — |
| Máquinas (inventario + QR) | R | R | CRUD | — | R |
| Rutinas propias / carpetas | CRUD propio | — | — | — | — |
| Plantillas de rutina | R | CRUD las suyas | CRUD del gimnasio | — | CRUD generales |
| Rutina asignada | R, copiar | CRUD a asignados | R | — | — |
| Entrenamientos y series | CRUD propio | R asignados (solo los que el socio marcó visibles) | Solo agregados | R (si el socio comparte) | Solo agregados |
| Comentarios del entrenador | R, marcar leídos | CRUD propios, solo en entrenamientos visibles de socios que le comparten (C-40) | — | — | — |
| Medidas corporales y fotos de progreso | CRUD propio (consentimiento `medidas_corporales`; fotos solo mayores de 18) | — (PA-03: el entrenador no ve medidas; C-40) | — | R (si comparte) | — |
| Fotos de progreso | CRUD propio | — | — | — | — |
| Metas nutricionales | CRUD propio | — | — | RU (si tiene permiso de edición, IN-01) | — |
| Registro de comidas / fotos de comidas | CRUD propio | — | **Nunca** | R (si comparte) | **Nunca** (solo con fines de soporte, PA-15) |
| Alimentos globales | R | R | R | R | CRUD |
| Alimentos y recetas personales | CRUD propio | — | — | R (si comparte) | — |
| Consentimientos | CRUD propio (otorgar/retirar) | — | — | — | R (auditoría) |
| Enlaces compartidos | CRUD propio | — | — | Usar | — |
| Desafíos | R, participar (solo la cadena activa) | — (C-41: el panel no le muestra desafíos) | CRUD; ve alias y progreso, nunca quién es | — | R (de la base, sin panel) |
| Logros | R propios | — | — | — | — |
| Social (perfil, seguidos, bloqueos, publicaciones) | CRUD propio con consentimiento; lee lo de quienes sigue (C-46) | — | — | — | — |
| Avisos / notificaciones | R propias | — (PA-14: no manda avisos) | C segmentadas | — | C globales |
| Métricas de uso | R propias | — (C-42: el panel no le muestra métricas) | R agregadas (Jefe: la cadena; admin de sede: sus sedes) | — | R globales |
| Socios en riesgo | — | — | R nombre, email, sedes, alta y fecha del último entrenamiento (C-42); solo el Jefe cambia el umbral | — | — |
| Planes / facturación | — | — | R su plan | — | CRUD |

Reglas transversales:
- Toda la autorización se aplica con RLS en Postgres y en las Edge Functions. La interfaz solo oculta, no protege (RN-PV-05).
- El admin del gimnasio nunca accede a datos de alimentación individuales (RN-GI-04).
- El nutricionista de la cadena no figura en la matriz porque no lee ninguna tabla: entra solo por operaciones propias sobre los socios que lo eligieron (RN-CO-08). Nadie más del gimnasio ve el vínculo ni las dietas.
- El acceso del entrenador y del profesional depende de un consentimiento vigente; si el socio lo retira, el acceso se corta al instante (RN-CO-03).

## Rutas públicas

Sin autenticación:
- Web: `/login`, `/recuperar-clave`, `/invitacion/[codigo]` (landing con la marca del gimnasio y links a las tiendas), `/compartido/[token]` (informe de solo lectura, validado por token y vencimiento), `/privacidad`, `/terminos`.
- Móvil: bienvenida, registro, login, recuperar contraseña, ingreso de código de invitación o escaneo de QR.
- Edge Functions: ninguna es pública sin JWT, salvo la verificación de token de enlace compartido (con rate limit).
