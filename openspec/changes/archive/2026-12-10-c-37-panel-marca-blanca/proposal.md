# Proposal

## Why

Hoy solo el superadministrador puede cambiar la marca de una cadena (C-08). Si el gimnasio quiere otro color o un logo nuevo, tiene que pedírselo a la plataforma. US-072 y RN-TE-03 piden que el propio gimnasio personalice su marca. Además, la app ya instalada solo toma el color nuevo cuando la persona vuelve a iniciar sesión. Con el panel abierto (C-35, C-36), toca darle al Jefe de Administradores su sección **Marca**.

## What Changes

- **Sección Marca del panel** (`/panel/[cadena]/marca`), solo para el Jefe de Administradores:
  - edita el color de acento, con selector y campo hex, y el logo (PNG, JPEG o WebP de hasta 1 MB, sin SVG), con opción de quitarlo;
  - una vista previa en vivo muestra el panel y la app en los temas oscuro y claro, y el contraste del texto sobre el acento y del acento como texto;
  - el nombre de la app y el de la cadena se ven, pero no se editan: el nombre de la app va en el build de cada cliente (DD-13) y cambiarlo requiere publicar una versión nueva, así que lo sigue cambiando la plataforma.
- **Validación de contraste**: el servidor recalcula la marca con `aplicarMarca` de `@app/ui-tokens`, el mismo cálculo que la vista previa. Rechaza un color que no sea hex de 6 dígitos y un acento con el que ni el texto negro ni el blanco llegan a 4,5:1.
- **Base de datos**:
  - RPC `panel_actualizar_marca(p_gimnasio, p_color_acento, p_logo_path)`, que exige ser Jefe de la cadena o superadmin;
  - las políticas del bucket `marcas` dejan subir y borrar al Jefe, solo dentro de la carpeta de su cadena.
- **App móvil**: al volver a primer plano, la app recarga la cadena y aplica el color nuevo, sin cerrar sesión ni publicar otra versión.
- **Un solo acento**: el design system usa un único color de acento (`brand.md`). `gimnasio.color_primario` queda sin uso y se documenta así en la KB.

## Capabilities

### New Capabilities
<!-- Ninguna: la marca ya tiene requisitos en panel-del-gimnasio, plataforma-superadmin y app-de-la-cadena. -->

### Modified Capabilities
- `panel-del-gimnasio`:
  - nuevo requisito "Marca editable por el Jefe": quién edita, qué campos, las validaciones y la vista previa;
  - "Navegación por rol" suma la sección Marca disponible.
- `app-de-la-cadena`: "Marca de la cadena desde la bienvenida" pasa a tomar el color nuevo también al volver a la app, no solo al iniciar sesión.

## Impact

- **Base de datos**: migración nueva con la RPC y las políticas de Storage del bucket `marcas`, más pgTAP. Prueba el acceso cruzado entre cadenas y entre roles: admin de sede, entrenador y socio no pueden; un Jefe de otra cadena tampoco.
- **Web**:
  - página `app/(panel)/panel/[cadena]/marca/` y su acción;
  - `lib/panel/marca.ts` (guardar);
  - la vista previa y el selector de logo se extraen de `componentes/plataforma/FormMarca.tsx` para compartirlos con la plataforma;
  - `secciones.ts` pasa Marca a disponible;
  - textos en `i18n/es-AR.ts`.
- **Móvil**: `estado/cadena-de-la-app.tsx` recarga al volver a primer plano (`AppState`).
- **Compartido**: sin cambios en las fórmulas; se reusa `aplicarMarca` y `contraste` de `@app/ui-tokens`.
- **KB**: `04_modelo_de_datos.md`, donde `color_primario` pasa a "sin uso", y `06_funcionalidades.md` US-072.
- **Governance**: MEDIO. Visual: mockup aprobado antes de `apply`.
