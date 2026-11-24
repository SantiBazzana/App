# App de Gimnasios — Base de Conocimiento

Base de conocimiento generada a partir de `prompt_app_gimnasios.md` (raíz del repo), con las decisiones de stack confirmadas por el usuario el 2026-11-24.

## Índice de Archivos

| Archivo | Contenido |
|---|---|
| [01_vision_y_objetivos.md](01_vision_y_objetivos.md) | Propósito, objetivos por actor, alcance por fase, fuera de alcance, métricas |
| [02_descripcion_general.md](02_descripcion_general.md) | Stack (Expo + Next.js + Supabase), arquitectura, integraciones, API |
| [03_actores_y_roles.md](03_actores_y_roles.md) | 5 roles + menores, matriz RBAC, rutas públicas |
| [04_modelo_de_datos.md](04_modelo_de_datos.md) | Dominios, ERD, ~40 entidades, seed |
| [05_reglas_de_negocio.md](05_reglas_de_negocio.md) | Reglas RN-XX-NN por dominio (tenancy, entrenamiento, nutrición, IA, privacidad...) |
| [06_funcionalidades.md](06_funcionalidades.md) | 12 épicas con historias US-NNN y fase de entrega |
| [07_flujos_principales.md](07_flujos_principales.md) | Invitación, sesión offline, comida manual, foto IA, compartir, métricas, consentimientos |
| [08_arquitectura_propuesta.md](08_arquitectura_propuesta.md) | Patrones, monorepo, seguridad (RLS, Storage), variables de entorno |
| [09_decisiones_y_supuestos.md](09_decisiones_y_supuestos.md) | DD-01..09 y supuestos SU-01..13 |
| [10_preguntas_abiertas.md](10_preguntas_abiertas.md) | 6 inconsistencias de la spec y 18 preguntas priorizadas |

## Quick Start para Desarrolladores

1. Entender el dominio → [01](01_vision_y_objetivos.md), [03](03_actores_y_roles.md)
2. Entender los datos → [04](04_modelo_de_datos.md)
3. Entender las reglas → [05](05_reglas_de_negocio.md)
4. Entender la arquitectura → [02](02_descripcion_general.md), [08](08_arquitectura_propuesta.md)
5. Implementar → [07](07_flujos_principales.md), [06](06_funcionalidades.md)
6. Antes de codificar → [10](10_preguntas_abiertas.md)

## Resumen Ejecutivo

SaaS multi-gimnasio con marca blanca: los socios registran entrenamientos (offline-first, estilo Hevy) y comidas (manual y con foto analizada por IA) desde una app Expo; los gimnasios gestionan socios, rutinas, desafíos y retención desde un panel Next.js. Todo corre sobre Supabase, con aislamiento por gimnasio mediante RLS. Los datos de salud son sensibles (Ley 25.326): consentimientos separados, privado por defecto y el gimnasio nunca ve la nutrición de sus socios.
