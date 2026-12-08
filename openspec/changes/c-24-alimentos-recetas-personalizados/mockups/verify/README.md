# Verificación visual · C-24

Fecha: 2026-12-07. App web (`mobile-web`, Expo) a 390 × 844, tema oscuro, Cadena Norte, contra Supabase local con el catálogo de C-21 y el socio del seed.

| Captura | Pantalla del mockup | Resultado |
|---|---|---|
| `mobile-390-01-mis-alimentos-vacio.jpg` | 3 · vacía | Coincide (botones sin ícono) |
| `mobile-390-02-alimento-nuevo-con-zoom-de-foco.jpg` | 4 · nuevo alimento | Coincide; la captura sale ampliada por el zoom de la emulación móvil al enfocar un campo |
| `mobile-390-03-editor-receta.jpg` | 7 · receta | Coincide: 650 g en 4 porciones = 162,5 g y 78,6 kcal |
| `mobile-390-04-mis-alimentos-con-datos.jpg` | 2 · con datos | Coincide |
| `mobile-390-05-agregar-con-receta.jpg` | 10 · resultados | Coincide: "Tus recetas" primero, con la etiqueta "Receta" |
| `mobile-390-06-detalle-receta.jpg` | 11 · detalle | Coincide: 1½ porciones = 243,8 g |
| `mobile-390-07-diario-con-receta.jpg` | diario (C-23) | "1½ porciones · 243,8 g" |
| `mobile-390-08-diario-acceso-mis-alimentos.jpg` | 1 · entrada | Coincide: "1 receta · 1 alimento" |
| `mobile-390-09-agregar-crear.jpg` | 9 · crear | Coincide (botones sin ícono) |
| `mobile-390-10-editar-aviso-15.jpg` | 5 · aviso del 15 % | Coincide: aviso ámbar y "Guardar igual" |

Sin verificar en el navegador: 6 (fuera de límites), 8 con la hoja abierta, 12 (sin conexión), tema claro y Cadena Sur. Los cubren los tests de pantalla de `src/pruebas/propios.test.tsx`.
