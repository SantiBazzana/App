# Proposal

## Why

La Ley 25.326 y RN-PV-04 piden que el socio pueda llevarse todos sus datos y borrar su cuenta desde la app (US-100, US-101). Hoy no puede hacer ninguna de las dos cosas: los datos de salud y alimentación son sensibles (RN-PV-01) y la única salida es pedírselo al gimnasio. Es requisito para publicar la Fase 1 (C-26, IN-04).

Desde DD-13 cada cadena tiene su app y sus datos: exportar y borrar se hacen **por cadena**, desde la app de esa cadena.

Decisiones del usuario (2026-12-07, "todo lo recomendado"):
1. **PA-15: al borrar se borra todo.** No se conservan entrenamientos anonimizados; las métricas del gimnasio dejan de contar a esa persona.
2. **La baja de una cadena cliente por fin de contrato sale de C-25** y pasa a un change propio.
3. **La exportación es un archivo JSON completo de la cadena**, guardado en un bucket privado y entregado con un enlace firmado de 15 minutos; el archivo se borra a las 24 h.
4. **Confirmación fuerte**: volver a ingresar con el método que usa (email, Google o Apple) y escribir "BORRAR".
5. **Quien es admin o entrenador de la cadena no puede borrar su cuenta** hasta que le saquen el rol.

## What Changes

- **Exportar mis datos** (Perfil > Privacidad): un archivo JSON con todo lo del socio en esa cadena:
  - perfil de la cadena, membresía y consentimientos con su historial;
  - entrenamientos con sus ejercicios y series, récords, rutinas, carpetas y ejercicios propios, rutinas asignadas y comentarios recibidos;
  - metas, comidas con sus ítems, agua, alimentos y recetas propios;
  - fotos de entrenamiento como enlaces firmados de vida corta.
- **Borrar mi cuenta** (Perfil > Privacidad):
  - explicación de qué se borra y de que no se puede deshacer;
  - volver a ingresar y escribir "BORRAR";
  - borra todos los datos del socio en esa cadena y sus fotos, y la membresía;
  - si no le quedan otras cadenas, borra también el usuario de Auth;
  - después cierra la sesión y limpia los datos guardados en el teléfono.
- **Servidor**: las primeras Edge Functions del proyecto:
  - `exportar-mis-datos`;
  - `borrar-mi-cuenta`;
  - `limpiar-exportaciones`, que corre cada hora con `pg_cron`.
- **Base**: funciones privadas que juntan y borran los datos de un titular en una cadena (en una transacción), el bucket privado `exportaciones` y la tarea programada.
- **KB**: PA-15 resuelta; la baja de una cadena cliente queda como change nuevo en `CHANGES.md`.

## Capabilities

### New Capabilities
- `datos-del-titular`: exportación de todos los datos del socio en una cadena y borrado de su cuenta en esa cadena, con sus condiciones y confirmaciones.

### Modified Capabilities
<!-- Ninguna: los permisos, los consentimientos y el aislamiento entre cadenas no cambian. -->

## Impact

- **Base**: una migración con:
  - las funciones privadas de exportar y borrar (security definer, solo para el servidor);
  - el bucket `exportaciones`;
  - las extensiones `pg_cron` y `pg_net`, y la tarea de limpieza.
  - Tests pgTAP: nada del titular queda en la cadena borrada, otra cadena y otros socios quedan intactos, y la exportación incluye todas las tablas.
- **Edge Functions (Deno)**: `supabase/functions/`, con tests. Es la primera vez que el repo tiene funciones; se suma su configuración local y en CI.
- **Móvil**: dos flujos nuevos en Perfil > Privacidad, i18n y tests de pantalla.
- **Visual: SÍ**: mockup aprobado antes de implementar (`system-and-mockups`).
- **Governance: CRÍTICO**: solo análisis hasta la aprobación humana del plan y del mockup.
- **Fuera de alcance**:
  - la baja de una cadena cliente por fin de contrato (change nuevo);
  - la exportación en CSV de los entrenamientos (C-19);
  - el borrado desde el panel por pedido del socio;
  - los datos de las otras cadenas de la misma persona.
