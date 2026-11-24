# Descripción General

## Stack tecnológico

| Capa | Tecnologías | Notas |
|---|---|---|
| App móvil (socio) | React Native + Expo (SDK actual), Expo Router, TypeScript | Decidido por el usuario (DD-01). Compilación y distribución con EAS Build/Submit; actualizaciones OTA con EAS Update |
| Almacenamiento local móvil | SQLite (`expo-sqlite`) + cola de sincronización (outbox) | Obligatorio para la sesión en vivo offline (DD-04) |
| Estado y datos móvil | TanStack Query (servidor) + Zustand (estado de sesión en vivo) | |
| Panel web | Next.js (App Router) + TypeScript | Administradores, entrenadores y superadministrador. También sirve la vista pública del enlace compartido |
| Backend (MVP) | Supabase: Postgres, Auth, Storage, Row Level Security, Edge Functions (Deno), pg_cron | Decidido por el usuario (DD-02) |
| Base de datos | PostgreSQL 15+ (gestionado por Supabase) | Multi-tenant por `gimnasio_id` + RLS (DD-03) |
| Validación compartida | Zod en `packages/shared` | Mismos esquemas en móvil, web y Edge Functions |
| Gráficos | Victory Native (móvil), Recharts (web) | |
| Notificaciones push | Expo Notifications (APNs/FCM) | |
| IA de visión | Modelo multimodal vía Edge Function (proveedor a elegir en Fase 2, ver PA-05) | La API key nunca está en el cliente |
| PDF | Generación en servidor (Edge Function o route handler de Next.js) | Fase 2 |
| Monorepo | pnpm workspaces + Turborepo | |
| Testing | Vitest (lógica y shared), Jest + React Native Testing Library (móvil), Playwright (web), pgTAP (políticas RLS) | |
| Hosting | Supabase Cloud, Vercel (web), EAS (móvil) | |

## Arquitectura general

```
┌────────────────────┐        ┌────────────────────────┐
│  App móvil (Expo)  │        │  Panel web (Next.js)   │
│  SQLite + outbox   │        │  admin / entrenador /  │
│  (offline-first)   │        │  superadmin / enlace   │
└─────────┬──────────┘        └───────────┬────────────┘
          │ HTTPS (supabase-js, JWT)      │
          ▼                               ▼
┌──────────────────────────────────────────────────────┐
│                    Supabase                          │
│  Auth (email, Google, Apple) ── hook de claims JWT   │
│  PostgREST + RLS (aislamiento por gimnasio y rol)    │
│  RPCs SQL (sync idempotente, métricas agregadas)     │
│  Storage privado (fotos) + URLs firmadas             │
│  Edge Functions: analizar-foto, generar-informe,     │
│     enviar-push, canjear-invitacion                  │
│  pg_cron: resumen semanal, socios en riesgo,         │
│     vencimiento de enlaces, cuotas de IA             │
└───────────────┬──────────────────────────────────────┘
                │
     ┌──────────┴───────────┬────────────────┐
     ▼                      ▼                ▼
  Modelo de visión    Expo Push Service   Open Food Facts
  (Fase 2)                                (Fase 4)
```

Decisiones de alto nivel:
- **El cliente habla directo con Supabase**: las lecturas y escrituras simples pasan por PostgREST y la autorización vive en RLS. Así se cumple que "el control de permisos esté en el backend, no solo en la interfaz".
- **La lógica sensible o costosa va a Edge Functions**: IA, PDF, canje de invitaciones y push. Ahí están las claves de terceros, las cuotas y los reintentos.
- **Offline-first solo donde importa**: la sesión de entrenamiento en vivo se escribe primero en SQLite y se sincroniza después. El resto de la app funciona online, con caché de lectura.
- **Los datos del socio son del socio**: nutrición, medidas y fotos le pertenecen al usuario, no al gimnasio. El gimnasio solo ve métricas agregadas de uso.

## Integraciones externas

| Servicio | Propósito | Tipo | Fase |
|---|---|---|---|
| Supabase Auth: Google OAuth | Login con Google | OAuth / SDK | 1 |
| Supabase Auth: Sign in with Apple | Login con Apple (obligatorio en iOS si se ofrece Google) | OAuth / SDK | 1 |
| Expo Push Service (APNs / FCM) | Notificaciones push | REST | 1 (recordatorios) / 3 (segmentadas) |
| Modelo de visión (Claude, Gemini o GPT) | Detectar alimentos y porciones en la foto | REST desde Edge Function | 2 |
| ARGENFOODS (UNLu) | Fuente principal de la base de alimentos | Importación offline (CSV) | 1 |
| USDA FoodData Central | Fuente complementaria de alimentos | Importación offline / API | 1 |
| Open Food Facts | Productos envasados por código de barras | REST | 4 |
| Apple HealthKit / Google Health Connect | Sincronizar peso, actividad y entrenamientos | SDK nativo | 4 |
| Pasarela de pago (Mercado Pago o Stripe, ver PA-12) | Cobro de suscripciones a gimnasios | REST + webhooks | 4 |

## API (resumen)

No hay una API REST propia: se usa PostgREST de Supabase sobre tablas protegidas por RLS, más RPCs y Edge Functions para operaciones compuestas.

| Recurso / operación | Mecanismo | Notas |
|---|---|---|
| CRUD de ejercicios, rutinas, carpetas, comidas, alimentos, medidas | PostgREST + RLS | |
| `sync_entrenamiento(payload)` | RPC SQL | Upsert idempotente de entrenamiento + series con UUID generados en el cliente |
| `canjear_invitacion(codigo)` | Edge Function | Crea la membresía con rol socio |
| `analizar_foto(foto_id)` | Edge Function | Cuota diaria, compresión, llamada al modelo, cruce con la base de alimentos |
| `generar_informe(desde, hasta)` | Edge Function | PDF para el profesional |
| `crear_enlace_compartido(...)` / `revocar_enlace(...)` | RPC SQL | |
| `/compartido/[token]` | Ruta pública de Next.js (server-side) | Valida token y vencimiento; nunca expone datos fuera del alcance concedido |
| `metricas_gimnasio(gimnasio_id, periodo)` | RPC SQL (`security definer`) | Devuelve solo agregados de uso, nunca datos de nutrición |
| `exportar_mis_datos()` / `borrar_mi_cuenta()` | Edge Function | Derechos del titular (Ley 25.326) |
