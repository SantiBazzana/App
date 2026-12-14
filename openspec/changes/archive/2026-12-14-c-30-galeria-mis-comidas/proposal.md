# C-30 · Galería "Mis comidas"

## Why

Desde C-29 el socio guarda fotos de sus platos, pero después de confirmarlas no las vuelve a ver: el diario muestra un día por vez y sin fotos. US-061 pide una galería para repasar qué comió, con filtros por fechas y por comida. Además, la base guarda la hora y una nota por comida desde C-20, y ninguna pantalla permite cargarlas.

## What Changes

- Pantalla nueva "Mis comidas", con acceso desde Nutrición: grilla agrupada por día, con foto, comida, hora, alimentos, kcal y macros.
- Filtros por fechas (todas, últimos 7 días, últimos 30 días o un rango) y por comida, combinables.
- Detalle de una comida: foto grande, alimentos, totales, hora y nota, con acceso al diario de ese día.
- Carga y edición de la hora y la nota desde el detalle.
- Borrado de la foto desde el detalle, sin borrar la comida. El derecho ya está en la spec `fotos-de-comida-con-ia`, pero hoy no tiene pantalla.
- Fotos servidas con URL firmada de 10 minutos, que se renueva sola.

Fuera de alcance: compartir comidas (C-31), informe PDF (C-32), agregar fotos a comidas cargadas a mano, zoom y ver la galería sin conexión.

## Capabilities

### New Capabilities

- `galeria-de-comidas`: repaso de las comidas del socio en una grilla por día con filtros, detalle con hora y nota, y borrado de la foto.

### Modified Capabilities

Ninguna. Se usan sin cambios las reglas de `registro-nutricional`, `diario-de-comidas` y `fotos-de-comida-con-ia`.

## Impact

- Móvil: rutas `nutricion/mis-comidas` y `nutricion/comida`, acceso en la pestaña Nutrición, textos en i18n.
- `packages/shared`: rangos de fechas del filtro y validación de hora y nota, con tests.
- Base: sin migración. Los permisos de lectura, de `update` de `hora_local` y `nota`, y de borrado de fotos ya existen; se suman tests pgTAP donde falte cobertura.
- Governance BAJO. Sin dependencias nuevas.
