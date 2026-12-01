# Mockups · C-06 Consentimientos, privacidad y textos legales

- Design system revision: 1
- Approval: approved (2026-12-01, by user)
- Fuente: `design.md` (D4–D6 y §UI Mockups) y specs `consentimientos` y `roles-y-alcance-por-sede` de este change. Textos desde `packages/shared/src/legal/textos.ts`.

## Pantallas (`index.html`)

| # | Pantalla | Estado |
|---|---|---|
| 1 | Antes de empezar (arriba) | Check de términos y privacidad sin marcar; opcionales apagados; "Empezar" deshabilitado |
| 2 | Antes de empezar (abajo) | Check marcado, dos opcionales activados, aviso de salud (RN-PV-06), "Empezar" activo |
| 3 | Texto completo | Términos con la marca "Texto provisorio" y la versión |
| 4 | Perfil → Privacidad | Interruptores con fecha, "Ver qué incluye" y documentos aceptados |
| 5 | Confirmar el retiro | Hoja "¿Dejar de compartir con tu entrenador?" |
| 6 | Privacidad · menor | Registro nutricional deshabilitado con aviso |
| 7 | Nutrición sin activar | Estado vacío con "Activar" |
| 8 | Nutrición bloqueada · menor | "Pedir autorización (próximamente)", se habilita en C-52 |
| 9 | Web `/privacidad` | Pública, marca de la plataforma; `/terminos` con el mismo diseño |

Controles: **tema**, **app de** (Cadena Norte o Cadena Sur) y **tamaño de texto**. Por URL: `?theme=light&gym=sur&scale=1.15`. Los interruptores se pueden tocar.

## Placeholders (TBD)

- Textos legales provisorios hasta la revisión de un abogado (C-49).
- Pedido de autorización al tutor: C-52.
- Personas y fechas ficticias.

## Cómo verlo

Desde la raíz del repo, serví la carpeta (por ejemplo `npx http-server -p 8765`) y abrí `openspec/changes/c-06-consentimientos-privacidad-legal/mockups/index.html`.

## Capturas

`previews/`: escritorio 1440 oscuro (Cadena Norte) y claro (Cadena Sur), y móvil 390 oscuro, sin scroll horizontal.
