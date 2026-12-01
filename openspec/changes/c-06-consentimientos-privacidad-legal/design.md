# Design

## Context

C-02 dejó `privado.tiene_consentimiento(usuario, tipo)` como stub (siempre `false`), usado por `es_entrenador_de`, así que hoy ningún entrenador ve socios. C-51 hizo los datos por cadena (DD-13) y `perfil_cadena` ya tiene `tutor_autorizado_en`. C-07 dejó a los socios dentro de su gimnasio; falta que acepten términos y decidan qué comparten antes de que existan los datos sensibles (C-20 nutrición, C-34 medidas y fotos).

Decisiones del usuario (2026-12-01): consentimientos por gimnasio; PA-03 = el entrenador ve solo entrenamientos (medidas y fotos para el profesional, RN-CO-06); el tutor (PA-09) se separa en C-52 con Resend para los mails.

Governance **CRÍTICO**: este documento se aprueba antes de escribir código.

## Goals / Non-Goals

**Goals**
- Registro de consentimientos por persona y cadena, inmutable, con versión, IP y dispositivo.
- Otorgar y retirar con efecto inmediato en la RLS (entrenador hoy; nutrición, IA y profesional cuando existan).
- Onboarding legal obligatorio y consentimientos opcionales separados; Perfil → Privacidad.
- Nutrición bloqueada para menores sin autorización del tutor.

**Non-Goals**
- Autorización del tutor por email o en el gimnasio (C-52).
- Textos legales definitivos (abogado, antes del lanzamiento).
- Uso de los consentimientos de fotos con IA y profesional (C-27, C-33): acá solo se registran.
- Exportar y borrar la cuenta (C-25).

## Decisions

### D1 — Tabla `consentimiento` por cadena, solo agregar
- `consentimiento (id, usuario_id, gimnasio_id, tipo, version_texto, otorgado_en, retirado_en, ip, user_agent)`; enum `tipo_consentimiento`.
- **Inmutable**: sin `insert`, `update` ni `delete` para `authenticated`; todo pasa por RPC (security definer). El retiro solo completa `retirado_en` de la fila vigente. Volver a otorgar crea una fila nueva.
- Índice único parcial: una sola fila vigente (`retirado_en is null`) por persona, cadena y tipo.
- RLS de lectura: la propia persona (sus filas) y el superadmin. El staff no lee consentimientos.

### D2 — RPC para otorgar y retirar
- `otorgar_consentimiento(p_gimnasio, p_tipo, p_version)` y `retirar_consentimiento(p_gimnasio, p_tipo)`:
  - exigen membresía activa en la cadena y la cadena activa (suspendida = solo lectura, SU-05);
  - toman la IP de `x-forwarded-for` y el dispositivo de `user-agent` de los encabezados del pedido (`request.headers` de PostgREST);
  - otorgar algo ya vigente no duplica; retirar algo no vigente no hace nada;
  - `registro_nutricional` se rechaza con `REQUIERE_AUTORIZACION_TUTOR` si el perfil de la cadena es de un menor sin `tutor_autorizado_en` (RN-AU-04);
  - `autorizacion_tutor` no se puede otorgar por esta RPC (lo hace C-52).
- `terminos` y `privacidad` no se pueden retirar desde la app: dejar de aceptarlos es dejar el gimnasio (se resuelve con la baja o el borrado de cuenta, C-25).

### D3 — `tiene_consentimiento` real, por cadena
- Nueva firma `privado.tiene_consentimiento(p_usuario, p_gimnasio, p_tipo)`: existe una fila vigente de ese tipo en esa cadena.
- Se recrean `es_entrenador_de` (ya recibe la cadena) y las funciones de alcance que la usan. La RLS consulta siempre el estado actual, así que el retiro corta el acceso en la consulta siguiente (RN-CO-03).

### D4 — Textos legales versionados en `packages/shared`
- `legal/terminos.ts` y `legal/privacidad.ts` con `{ version, provisorio: true, titulo, secciones }`, y los textos de cada consentimiento opcional con su versión. La app y la web muestran lo mismo.
- **Textos provisorios** escritos para el MVP, marcados como tales en pantalla. El abogado los reemplaza antes del lanzamiento cambiando la versión.
- El texto de "compartir con el entrenador" dice explícitamente que cubre solo entrenamientos (PA-03).

### D5 — App
- Un `ConsentimientosProvider` propio (debajo de `CadenaDeLaApp`, que ya era grande) expone el estado legal: al día si hay filas vigentes de `terminos` y `privacidad` con la versión actual. Guarda una caché local para que la app no se trabe sin conexión. `pantallaSegun` agrega el estado `onboarding-legal` entre `sin-membresia` y `pestanas`; con la cadena suspendida no se puede otorgar, así que muestra las pestañas en solo lectura.
- Pantalla de onboarding (una sola, con scroll): términos y privacidad con enlace al texto completo y un check obligatorio; los cuatro consentimientos opcionales con interruptores apagados; el aviso de RN-PV-06; botón "Empezar".
- Perfil → Privacidad: lista de consentimientos con interruptor, fecha de otorgado y enlace al texto. El de registro nutricional aparece deshabilitado para un menor sin autorización, con el aviso.
- Nutrición: si falta el consentimiento, estado vacío que lleva a activarlo; si es menor sin autorización, estado bloqueado.
- Edad: `calcularEdad` y `MAYORIA_DE_EDAD` de `@app/shared` (regla dura 6), con la fecha de nacimiento del perfil de la cadena. Sin fecha de nacimiento se trata como adulto hasta que la cargue (el perfil la pide desde C-05); la base vuelve a validar al otorgar.

### D6 — Panel web
- `/terminos` y `/privacidad` públicas (ya previstas en el proxy de C-05), estáticas, desde los textos de `packages/shared`.

## Risks / Trade-offs

- **Textos provisorios**: sin revisión legal no se puede lanzar. Queda como bloqueo explícito en C-49.
- **Sin fecha de nacimiento = adulto**: una persona que no la cargó podría activar nutrición siendo menor. Mitigación: el registro la pide; C-52 puede exigirla antes de activar nutrición.
- **IP y dispositivo** dependen de los encabezados que entrega el gateway; en local son los de la máquina. Suficiente como registro, no como prueba forense.

## Migration Plan

1. Tests pgTAP en rojo: lectura propia y ajena, inmutabilidad, otorgar y retirar, versión nueva, consentimiento por cadena, entrenador ve al socio con consentimiento y deja de verlo al retirarlo, menor sin autorización, superadmin.
2. Migración `20261204120000_consentimientos.sql` (D1–D3) hasta verde; tipos regenerados.
3. `packages/shared/legal` con tests de versión y del texto de PA-03.
4. App y web según el mockup aprobado.
5. KB (RN-CO, modelo de datos) y `CHANGES.md` (C-06 y C-52 nuevo).

**Rollback**: revertir la rama; la migración agrega objetos y reemplaza el stub.

## Open Questions

Ninguna de producto: las decisiones de alcance (por gimnasio, PA-03, división con C-52 y Resend) las tomó el usuario el 2026-12-01.

## UI Mockups

- Design system revision: 1
- Decision: yes — 2026-12-01 (política `system-and-mockups`; pantallas nuevas)
- Mockups: `openspec/changes/c-06-consentimientos-privacidad-legal/mockups/` (`index.html`, 9 pantallas)
- Plan (proposal, design y specs): approved (2026-12-01, by user)
- Approval: approved (2026-12-01, by user)
- Preview: rendered (2026-12-01, `mockups/previews/` a 1440 oscuro y claro y 390 oscuro)
- Visual verify: passed (2026-12-01, `mockups/verify/`: pantallas 1 a 9 a 390 y la web a 1440, contra Supabase local). Diferencias corregidas en el verify: el check de aceptación y sus enlaces estaban anidados (tocar el texto abría la privacidad); el interruptor activado salía verde en la web. Diferencia menor aceptada: las filas de Privacidad son algo más altas que en el mockup porque "Ver qué incluye" tiene 48 px de área táctil.
- Pantallas:
  - app: onboarding legal y consentimientos opcionales, texto completo de términos o privacidad, Perfil → Privacidad, Nutrición sin consentimiento y Nutrición bloqueada para menores;
  - web: `/terminos` y `/privacidad`.
