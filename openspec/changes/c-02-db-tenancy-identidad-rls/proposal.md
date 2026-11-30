# Proposal

## Why

Todo el producto cuelga de saber **quién es cada usuario, a qué cadena pertenece, con qué rol y en qué sedes**. Rutinas, entrenamientos, nutrición, desafíos y métricas dependen de eso. Es también la primera barrera de seguridad: si el aislamiento entre cadenas o el alcance por sede fallan, un gimnasio ve datos de otro o un entrenador ve socios que no le corresponden (reglas duras 1 y 4, Ley 25.326). El 2026-11-30 se definió el modelo cadena + sedes y los roles (DD-10, DD-11, DD-12); este change lo lleva a la base de datos. C-05 (login) depende de este change.

## What Changes

- **Migración 001 (tenencia e identidad)**, solo en `supabase/migrations/` (regla dura 3):
  - `plan`;
  - `gimnasio` (la cadena), con marca, estado, zona horaria y el módulo opcional de QR apagado;
  - `sede`;
  - `perfil` (1:1 con `auth.users`, creado por trigger al registrarse);
  - `membresia` (persona × cadena × rol: socio, entrenador, admin de sede, Jefe de Administradores, profesional);
  - `membresia_sede` (sedes donde trabaja el staff y sedes habituales del socio, con su origen);
  - `invitacion` (solo la tabla y quién la crea o ve; el canje es C-07).
- **RLS en todas las tablas** (regla dura 1), con funciones auxiliares en un esquema privado que no expone la API:
  - aislamiento por cadena;
  - alcance por sede para administradores de sede y entrenadores;
  - cadena suspendida en solo lectura;
  - superadmin de plataforma.
- **Altas y bajas de staff y sedes habituales por RPC** (funciones de la base con chequeos de permisos), no por escritura directa en las tablas:
  - el Jefe de Administradores crea sedes y da de alta o de baja a los administradores de sede;
  - el administrador de sede da de alta o de baja a los entrenadores de su sede;
  - el socio elige o quita sus sedes habituales;
  - una cadena nunca se queda sin Jefe de Administradores.
- **Visibilidad de personas acotada**:
  - cada uno ve su propio perfil completo;
  - el staff ve solo nombre y apellido de las personas de su alcance, mediante una función;
  - el entrenador ve a los socios de sus sedes que dieron `compartir_entrenador`. Ese consentimiento llega en C-06; hasta entonces la función devuelve "sin consentimiento" y el entrenador no ve a nadie.
- **Claims en el JWT** (cadenas y roles activos), solo como pista para la interfaz. **La autorización nunca se basa en el token**, siempre en la base.
- **Seed ficticio** (regla dura 11): "Cadena Norte" (sedes Centro y Norte) y "Cadena Sur", con usuarios de todos los roles, incluidos dos administradores en una misma sede, un entrenador en dos sedes, un socio menor y un socio en las dos cadenas.
- **Tests pgTAP** escritos antes que la migración (regla dura 8): aislamiento entre cadenas, alcance por sede, operaciones prohibidas por rol, suspensión y superadmin.
- **Tipos regenerados** en `packages/shared/src/database.types.ts`.

## Capabilities

### New Capabilities
- `aislamiento-entre-cadenas`: ninguna cadena ve ni modifica datos de otra; estados de la cadena (activa, suspendida, baja) y alcance del superadmin.
- `identidad-y-perfil`: creación automática del perfil al registrarse, qué ve y edita cada persona de su perfil y de los demás, y qué viaja en el token de sesión.
- `roles-y-alcance-por-sede`: roles de la cadena, quién da de alta y de baja a quién, sedes donde trabaja el staff, sedes habituales del socio y qué socios ve un entrenador.
- `invitaciones-a-la-cadena`: quién puede crear y ver invitaciones de su cadena, y con qué rol y sede. El canje queda para C-07.

### Modified Capabilities
(ninguna)

## Impact

- **Base de datos**: primera migración real; tipos y enums nuevos; funciones en el esquema `privado`; hook de claims de Supabase Auth.
- **Código**: solo `database.types.ts` regenerado; sin pantallas (C-05 y C-08 las agregan). Governance **CRÍTICO**: no se escribe código hasta que el usuario apruebe este plan.
- **Decisiones confirmadas por el usuario el 2026-11-30**:
  - invitan el Jefe de Administradores y los admins de sede, no los entrenadores (RN-AU-05, PA-20 resuelta);
  - las invitaciones pueden ser individuales y estar atadas a un email, para la carga inicial de socios (RN-AU-06). El envío masivo es de C-08 y C-36, y el canje de C-07.
- **Decisión para confirmar**: un perfil de staff (entrenador o admin) ve solo nombre y apellido de las personas de su alcance, no fecha de nacimiento, sexo ni medidas.
- **Supuestos que siguen vigentes**: SU-05 (cadena suspendida en solo lectura) y PA-15 (qué queda al borrar la cuenta, se resuelve en C-25).
