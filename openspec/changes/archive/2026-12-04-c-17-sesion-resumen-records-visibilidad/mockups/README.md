# Mockups · C-17 Resumen, récords y visibilidad

- Design system revision: 1
- Approval: approved (2026-12-04, by user)
- Fuente: `design.md` (D1–D9) y las specs `resumen-de-entrenamiento`, `sesion-en-vivo`, `apariencia-y-preferencias` y `entrenamiento-sin-conexion` de este change. Decisiones del usuario del 2026-12-04: D2-A, D3-A y la preferencia en Perfil → Privacidad.

## Pantallas (`index.html`)

| # | Pantalla | Estado |
|---|---|---|
| 1 | Resumen con récords | Métricas, tarjeta de récords celebrada y músculos trabajados |
| 2 | Más abajo en el resumen | Foto vacía y visibilidad privada (consentimiento vigente) |
| 3 | Cambiar el título | Campo activo, contador 14/80 |
| 4 | Agregar foto | Hoja: sacar foto o elegir de la galería |
| 5 | Con foto y visible | Arranca visible por la preferencia, y se puede apagar |
| 6 | Sin consentimiento | Control deshabilitado, con explicación e "Ir a Privacidad" |
| 7 | Sin conexión | Récords "se calculan al sincronizar" y foto pendiente de subir |
| 8 | Sincronizando y sin récords | "Buscando récords nuevos…" y "Esta vez no hubo récords" |
| 9 | Peso corporal y libras | Volumen en lb, nota de las dominadas, músculos secundarios |
| 10 | Después de "Listo" | Vuelve a la pestaña de origen, sin barra de sesión en curso |
| 11 | Privacidad con consentimiento | Nueva sección "Tus entrenamientos" con la preferencia |
| 12 | Privacidad sin consentimiento | La preferencia se ve deshabilitada, con explicación |

Controles: **tema**, **app de** (Cadena Norte o Cadena Sur) y **tamaño de texto**. Por URL: `?theme=light&gym=sur&scale=1.15`.

## Cómo verlo

Hay que servir la raíz del repo por HTTP (el navegador bloquea `file:` para Playwright) y abrir `/openspec/changes/c-17-sesion-resumen-records-visibilidad/mockups/index.html`. Abierto directamente en un navegador también funciona.

Capturas en `previews/`:
- `desktop-1440-oscuro-norte.png` y `desktop-1440-claro-sur.png` (página completa a 1440 × 900);
- `mobile-390-viewport.png` y `mobile-390-oscuro-norte.png` (390 × 844).

## Placeholders (TBD)

- La nota de peso corporal desaparece con C-34 (medidas).
- La lista de la pantalla 10 es ilustrativa: el historial de entrenamientos es de C-18.
- La animación de la celebración se representa con la tarjeta resaltada y unos destellos estáticos. La real es breve y, con "reducir movimiento", se reemplaza por un cambio de opacidad.
- Gimnasios, entrenamientos, valores y fotos son ficticios.
