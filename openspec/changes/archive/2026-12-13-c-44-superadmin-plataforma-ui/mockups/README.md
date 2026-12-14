# Mockups · C-44 Plataforma del superadmin: IA por cadena, baja, catálogo global y consentimientos

- Design system revision: 1
- Approval: approved (2026-12-13, by user)
- Fuente: `design.md` (D1 a D5) y las specs `plataforma-superadmin`, `catalogo-global` y `auditoria-de-consentimientos` de este change.
- Base visual: el mockup aprobado de C-08 (mismos estilos, cabecera y navegación).

## Pantallas (`index.html`)

Cada pantalla se abre con `?p=<id>`.

| # | id | Pantalla | Qué muestra |
|---|---|---|---|
| 1 | `cadenas` | Cadenas | Columna "Análisis con IA" en lugar de plan; filtro "Mostrar cadenas dadas de baja" |
| 2 | `nueva` | Nueva cadena | Nombre, identificador e interruptor de IA (sin plan) |
| 3 | `detalle` | Cadena: IA y baja | Bloque "Análisis de comidas con IA" con interruptor y zona "Dar de baja la cadena" |
| 4 | `baja` | Confirmar la baja | Qué pasa y confirmación escribiendo el identificador, con el error de "no coincide" |
| 5 | `enbaja` | Cadena en baja | Insignia "En baja", aviso de solo lectura y "Reactivar cadena" |
| 6 | `ejercicios` | Ejercicios globales | Búsqueda, filtros, origen (biblioteca base o editado acá), editar y borrar |
| 7 | `ejercicio` | Editar ejercicio | Nombre, equipamiento, tipo, músculos e instrucciones |
| 8 | `alimentos` | Alimentos globales | Macros por 100 g, fuente, verificado, editar y borrar |
| 9 | `alimento` | Editar alimento | Macros con error de rango, porciones e interruptor de verificado |
| 10 | `consentimientos` | Consentimientos | Totales de todas las cadenas, tabla por cadena y búsqueda de una persona por email exacto |
| 11 | `registro` | Registro de acciones | Las acciones nuevas, sin emails |
| 12 | `prohibido` | 403 | Lo que ve alguien con sesión que no es superadmin |

Controles: **pantalla** y **tema**. Por URL: `?p=alimentos&theme=light`.

## Placeholders (TBD)

- El nombre y el logo de la plataforma son provisorios (PA-17, `design-system/brand.js`).
- Las cadenas, personas, emails, IP (rango de documentación 192.0.2.0/24) y números son ficticios.
- Los bloques "Datos y marca" y "Módulo de máquinas" del detalle se resumen: no cambian, salvo que desaparece el selector de plan.

## Cómo verlo

Abrí `index.html` en el navegador (funciona como archivo local) o serví la raíz del repo con cualquier servidor estático.

## Capturas

`previews/1440-NN-<id>.png` y `previews/390-NN-<id>.png`, renderizadas con Playwright (Chromium) a 1440×900 y 390×844, página completa, tema oscuro. Sin errores de consola ni desbordes horizontales.
