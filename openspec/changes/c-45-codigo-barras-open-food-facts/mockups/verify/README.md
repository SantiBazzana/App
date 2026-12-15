# Verificación visual de C-45 (2026-12-15)

Capturas de lo implementado contra los mockups aprobados (design system rev. 1). La app, en la web exportada de Expo con la Supabase local, Open Food Facts simulado y la cámara falsa de Chromium; el panel, en el servidor de desarrollo.

**Revisadas (coinciden con el mockup)**: Agregar con el botón (1), escribir el código inválido (3), encontrado con la atribución (6), incompleto con lo que falta marcado (8), servicio caído (9), métricas y códigos pendientes de la plataforma (10) y alta global precargada (11), a 1440×900 y 390×844.

**Diferencias menores**

- Agregar (1): el botón «Escanear código» va solo en su fila; el mockup lo muestra al lado de «Sacar foto», que solo aparece con la IA habilitada en la cadena.
- Escáner (2): reusa el componente del QR, así que arriba dice «‹ Volver» y «Linterna» en texto, no el ✕ y el ícono del mockup.
- No encontrado (7): se ve con el mismo formulario que el incompleto, sin nada marcado.

**No verificadas a mano**: «Buscando…» (4), tope de consultas (9) y sin permiso de cámara (3b) en pantalla; los cubren los tests de pantalla de `apps/mobile/src/pruebas/codigo-barras.test.tsx`. Falta la prueba en un teléfono con cámara real (lectura de las barras y linterna).
