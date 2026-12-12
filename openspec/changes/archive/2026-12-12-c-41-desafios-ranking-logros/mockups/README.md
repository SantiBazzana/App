# Mockups C-41 · Desafíos, ranking y logros

- Design system: revisión 1 (`design-system/`). Los tokens se importan desde `tokens.css` y la marca de ejemplo desde `brand.js`. Los marcos del panel y de la app son los de C-40.
- Fuente: specs `desafios-del-gimnasio`, `desafios-en-la-app` y `logros` de este change.
- Datos ficticios. Hoy: sábado 12/12/2026.
- Approval: approved (2026-12-12, by user)

## Panel (`panel.html`)

Admin de sede: Andrea A., Centro. El selector de arriba elige la pantalla; también `?p=<n>&tema=dark|light`.

| # | Pantalla |
|---|---|
| 1 | Lista con En curso, Próximos y Terminados |
| 2 | Sin desafíos |
| 3 | Nuevo desafío |
| 3b | Nuevo desafío con errores por campo (título, ejercicio y duración) |
| 4 | Editar un desafío en curso: solo título y descripción |
| 5 | Detalle en curso con ranking por alias, uno oculto |
| 6 | Detalle sin ranking: solo cantidades |
| 7 | Resultado final |
| 8 | Confirmación de ocultar un alias |
| 9 | Confirmación de borrar |

## App (`app.html`)

Trece teléfonos en una página. Controles: tema, app de (Cadena Norte o Sur) y tamaño de texto; también `?theme=light&gym=sur&scale=1.15`.

| # | Pantalla |
|---|---|
| 1 | Inicio con logro nuevo y desafío en curso |
| 2 | Desafíos: en curso, próximos y terminados |
| 3 | Detalle antes de participar |
| 4 y 5 | Elegir alias, y alias en uso |
| 6 | Detalle con ranking y un entrenamiento sin sincronizar |
| 7 | Puesto mayor que 50 y objetivo cumplido, en kilos |
| 8 | Resultado final |
| 9 | Logros ganados y por ganar |
| 10 | Logro nuevo en el resumen del entrenamiento |
| 11 | Perfil con las filas Desafíos y Logros |
| 12 | Sin desafíos |
| 13 | Sin conexión, con el alias ocultado por el gimnasio |

## Capturas

En `previews/`, de página completa a 1440 × 900 (`-desktop`) y 390 × 844 (`-mobile`); las de los diálogos 8 y 9 del panel son del área visible:
- `panel-<n>-{desktop,mobile}.png` y `panel-5-claro-{desktop,mobile}.png`;
- `app-oscuro-norte-{desktop,mobile}.png` y `app-claro-sur-{desktop,mobile}.png`.

## Ver el mockup

Hay que servir el repo por HTTP, porque `file://` bloquea los estilos en algunos navegadores. Desde la raíz del repo:

```powershell
npx.cmd http-server . -p 4739
```

Después abrir `http://127.0.0.1:4739/openspec/changes/c-41-desafios-ranking-logros/mockups/panel.html` o `app.html`.
