# Checklist de lanzamiento del MVP

Estado al 2026-12-09 (C-26). ✅ hecho y verificado · ⏳ pendiente · 🔶 decisión del usuario. Lo que necesita cuentas pasa a **C-49**.

## Producto y calidad

| Ítem | Estado | Evidencia |
|---|---|---|
| Lint, tipos, tests unitarios y build de todo el monorepo | ✅ | `pnpm turbo run lint typecheck test build` |
| Tests de base (pgTAP), incluida la matriz de acceso | ✅ 1206 tests | `pnpm test:db` sobre base recién reseteada |
| Edge Functions contra la base | ✅ 15 tests | `pnpm test:funciones` |
| Pruebas de punta a punta: alta por invitación, sesión sin conexión, comida manual, exportar historial, exportar datos, borrar cuenta | ✅ 4 pruebas | `e2e/`, job `e2e` del CI |
| Regresión visual de F1 | ✅ sin bloqueantes | `mockups/verify/` del change C-26 |
| Aviso de salud visible (RN-PV-06) en objetivos y Privacidad | ⏳ mockup esperando aprobación | `openspec/changes/c-26-hardening-release-mvp/mockups/` |

## Seguridad y privacidad

| Ítem | Estado | Evidencia |
|---|---|---|
| Revisión de seguridad | ✅ | [revision-seguridad.md](revision-seguridad.md) |
| Sin fugas entre cadenas ni roles; el gimnasio no ve alimentación | ✅ | pgTAP 440 y 445 |
| Fotos huérfanas de ejercicios se limpian | ✅ | pgTAP 450, `limpiar-media-huerfana` |
| Superadmin lee perfiles y consentimientos | 🔶 | Revisión §13 |
| Cifrado en reposo (PA-10) | 🔶 | Revisión §14 |
| Dependencias con avisos (solo herramientas de build) | 🔶 forzar `cross-spawn` | Revisión §9 |
| `Content-Security-Policy` del panel | ⏳ C-49 | Revisión §8 |
| Revisión legal (ley 25.326) | ⏳ C-49 | — |

## Infraestructura (C-49)

| Ítem | Estado | Runbook |
|---|---|---|
| Supabase Cloud staging y producción (región, SMTP, Auth, Vault) | ⏳ | [entornos.md](entornos.md) §1 |
| Proyecto de Vercel con variables por entorno | ⏳ | [entornos.md](entornos.md) §2 |
| Environments de GitHub con secretos; producción con aprobación | ⏳ | [entornos.md](entornos.md) §3 |
| Primer despliegue a staging con `deploy.yml` | ⏳ | [entornos.md](entornos.md) §4 |
| Sentry: organización, proyectos, DSN | ⏳ (opcional) | [entornos.md](entornos.md) §5 |
| Variables nuevas en `.env.example` | ⏳ las agrega el usuario | [entornos.md](entornos.md), al final |

## Tiendas (C-49)

| Ítem | Estado | Runbook |
|---|---|---|
| Cuentas de Apple y Google del gimnasio | ⏳ | [tiendas.md](tiendas.md) |
| Cliente del lanzamiento (marca, assets, `provisorio: false`) | ⏳ | `apps/mobile/clientes/ALTA_DE_CLIENTE.md` |
| Con el primer cliente cerrado: `OFF_USER_AGENT` real (nombre de la app y mail de contacto) cargado con `supabase secrets set`; sin él el código de barras no consulta productos nuevos en producción (C-45) | ⏳ | [../edge-functions.md](../edge-functions.md) |
| Build `preview` probado en teléfonos reales | ⏳ | [tiendas.md](tiendas.md) |
| Fichas, formularios de privacidad y cuenta de prueba | ⏳ | [tiendas.md](tiendas.md) |
| Menores: consentimiento de padres (C-52) si el gimnasio los admite | ⏳ | — |

## Firma

- [ ] Revisado y aprobado por: __________________ Fecha: __________
