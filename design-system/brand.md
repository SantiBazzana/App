# Marca

## Nombre del producto
- **Nombre de la plataforma**: (TBD). Fuente: KB `10_preguntas_abiertas.md` PA-17. Se define en `brand.js` → `BRAND_NAME`.
- **Nombre visible para el socio**: el de su gimnasio (`gimnasio.nombre_app`). La marca de la plataforma solo aparece en login genérico, panel de superadmin, términos y "Powered by" (supuesto).

## Concepto visual
Herramienta de entrenamiento seria, rápida y legible en la sala: fondo oscuro, alto contraste, números grandes y tabulares, un solo color de acento. Nada decorativo que compita con los datos.

- Tono: directo, en voseo rioplatense, sin exclamaciones de más. "Bajá la barra controlando" en lugar de "¡Vamos campeón!".
- Densidad: alta en la sesión en vivo (todo en una pantalla), aireada en nutrición y en el perfil.
- Fuente: KB `01_vision_y_objetivos.md` y la sección "Diseño de la interfaz" de la spec.

## Marca blanca (regla principal)
- Cada gimnasio reemplaza **solo** los tokens `--brand-*` de `tokens.css`: acento, hover, texto sobre acento, acento como texto (oscuro y claro) y acento suave.
- Los colores de macros, tipos de serie y estados **no** cambian con la marca: tienen significado.
- El color que carga el admin se valida: si `--brand-on-accent` no logra contraste ≥ 4.5:1, se elige automáticamente negro o blanco; si el acento como texto no llega a 4.5:1 sobre `--color-surface`, se aclara u oscurece (implementar en Fase 3).
- Logo del gimnasio: SVG o PNG con fondo transparente, se muestra sobre `--color-surface` en ambos temas.

## Logo de la plataforma
- Ruta estable: `assets/logo.svg`.
- Estado: **provisorio**, rotulado "LOGO PROVISORIO" con borde punteado. No es la marca final.

## Imágenes
- Ejercicios: imágenes o animaciones propias o con licencia (RN-EJ-07). (TBD) estilo: proponemos ilustración lineal de un solo color sobre fondo neutro, para que funcione con cualquier acento. Ver PA-04.
- Fotos de comida y de progreso: siempre del usuario, nunca de stock en la interfaz.
- Prohibido usar textos, ilustraciones o marcas de Hevy, Cal AI o MacroFactor.

## Iconografía
- Íconos de línea, trazo 2 px, 24 px, esquinas redondeadas (familia sugerida: Lucide, licencia ISC, empaquetado local).

## Accesibilidad
- Contraste AA (4.5:1 texto, 3:1 componentes) en ambos temas.
- Tamaño de texto ajustable (`--text-scale`) y respeto del tamaño del sistema operativo.
- Áreas táctiles ≥ 48 px; 56 px en las acciones de la sesión en vivo.
- `prefers-reduced-motion` desactiva las animaciones.
