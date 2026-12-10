# Design

## Context

La marca de una cadena ya existe de punta a punta. Esto es lo que dejaron C-04, C-08, C-35 y C-51:

- **Modelo**: `gimnasio.nombre_app`, `logo_path`, `color_acento` y `color_primario`. Este último no lo usa nadie.
- **Storage**: bucket público `marcas`, con PNG, JPEG o WebP de hasta 1 MB y sin SVG. Hoy solo el superadmin escribe en él. Lo controlan las políticas `marcas_*` con `privado.es_superadmin()` y `privado.ruta_de_cadena(name)`.
- **Escritura**: la RPC `admin_plataforma_actualizar_marca(p_gimnasio, p_nombre, p_nombre_app, p_color_acento, p_logo_path)` es solo para el superadmin y registra la acción `actualizar_marca`.
- **Cálculo**: `aplicarMarca` y `contraste` de `@app/ui-tokens` derivan los cinco tokens `brand*`.
  - Eligen el texto negro o blanco sobre el acento.
  - Aclaran u oscurecen el acento usado como texto hasta llegar a 4,5:1.
  - Informan `contrasteSuficiente`.
- **Web**:
  - `componentes/plataforma/FormMarca.tsx` (C-08) ya tiene la vista previa en los dos temas y el aviso de contraste;
  - `lib/panel/marca.ts` (C-35) arma los `--brand-*` del panel a partir del acento.
- **Móvil**: `estado/cadena-de-la-app.tsx` lee `color_acento` al iniciar sesión (y al pedir recargar). Antes de la sesión usa el color del build del cliente (C-51).
- **Panel**: `secciones.ts` ya tiene `marca` reservada para `jefe_admin`, en "Pronto".

## Goals / Non-Goals

**Goals:**
- Que el Jefe de Administradores cambie el acento y el logo de su cadena desde el panel, con la misma vista previa y validación que la plataforma.
- Que la app instalada tome el color nuevo al volver a primer plano.
- Seguridad igual a la de C-08: la RPC y las políticas de Storage son la última palabra, y se prueban con pgTAP entre roles y entre cadenas.

**Non-Goals:**
- Editar el nombre de la cadena o el nombre de la app desde el panel (D2).
- Cambiar ícono, splash o nombre de la app instalada: van en el build de cada cliente (DD-13).
- Un segundo color (`color_primario`, D3).
- Temas personalizados más allá de los cinco tokens `brand*`: macros, tipos de serie y estados no cambian (`brand.md`).
- Recortar o redimensionar el logo en el navegador. Se guarda tal cual y se muestra contenido en su caja.

## Decisions

### D1. Quién edita: solo el Jefe de Administradores

Lo dice la matriz RBAC de C-35: los admins de sede ven todo salvo Marca. Además, la marca es de toda la cadena, no de una sede.

La RPC nueva valida con `privado.es_jefe_de(p_gimnasio)`, nueva en esta migración, que da verdadero para el Jefe de esa cadena y para el superadmin. Lo mismo hacen las políticas nuevas del bucket. No se usa `privado.gestiona_cadena` (C-36) porque también da verdadero para los admins de sede.

### D2. El nombre de la app y el de la cadena no se editan en el panel

Por DD-13, el nombre con el que la app aparece en el teléfono y en la tienda va en el build de cada cliente. Si el Jefe cambiara `nombre_app` en la base, la app diría una cosa en el ícono y otra adentro y en los mails.

Por eso los dos nombres se muestran de solo lectura, con el aviso "Los cambia la plataforma porque requieren publicar una versión nueva de la app". La plataforma ya los edita (C-08).

*Alternativa descartada*: dejarlo editable con una advertencia. Produce desajustes que el Jefe no puede resolver solo.

### D3. Un solo acento; `color_primario` queda sin uso

El design system aprobado usa un único color de acento (`brand.md`: "un solo color de acento"), y la marca blanca reemplaza solo los tokens `brand*`.

No se agrega un segundo color. La columna `color_primario` queda en la base sin uso, documentado en `04_modelo_de_datos.md`. No se borra para no tocar una migración de tenencia (C-02) por algo que no molesta.

### D4. RPC `panel_actualizar_marca`

```
panel_actualizar_marca(p_gimnasio uuid, p_color_acento text, p_logo_path text) returns void
```

- **Permiso**: `SIN_PERMISO` si no se cumple `privado.es_jefe_de(p_gimnasio)`.
- **Color**: `COLOR_INVALIDO` si no es `^#[0-9a-f]{6}$` en minúscula después de `trim`. Vacío significa "sin color" (vuelve al acento de la plataforma).
- **Logo**: `LOGO_INVALIDO` si la ruta no está en la carpeta `<p_gimnasio>/` o no pasa `privado.ruta_de_cadena`. Vacío quita el logo.
- **Escritura**: actualiza solo `color_acento` y `logo_path`; no toca `nombre` ni `nombre_app`.
- **Registro**: llama a `privado.registrar_si_superadmin('actualizar_marca', …)`, como las RPC de C-36. El CHECK de `accion_plataforma` es de lista cerrada y solo registra lo que hace el superadmin.
- **Permisos de ejecución**: `security definer`, `set search_path = ''`, `grant execute` solo a `authenticated`.

El contraste se valida en el servidor web antes de llamar a la RPC (D6), porque el cálculo vive en TypeScript (`@app/ui-tokens`) y no conviene duplicarlo en SQL (regla dura 6).

### D5. Storage: el Jefe escribe solo en la carpeta de su cadena

Se reemplazan las políticas `marcas_insert`, `marcas_update` y `marcas_delete`, y también `marcas_select`, necesaria para que `upload` con `upsert: false` y `remove` funcionen. La condición pasa a ser:

```
bucket_id = 'marcas' and privado.ruta_de_cadena(name)
and privado.es_jefe_de(privado.cadena_de_ruta(name))
-- insert y with check de update: además privado.cadena_de_ruta(name) is not null
```

Antes de convertir la carpeta a `uuid` hay que comprobar que tiene forma de uuid. Si no, el cast falla. Por eso un helper `privado.cadena_de_ruta(name)` devuelve el gimnasio o `null`.

La lectura pública del logo no cambia: el bucket es público y la URL pública no pasa por RLS.

Al reemplazar un logo se sube un archivo nuevo (`logo-<marca de tiempo>.<ext>`) y después se borra el anterior. Si falla el guardado, se borra el archivo recién subido, como hace C-08.

### D6. Servidor web: `lib/panel/marca.ts` → `guardarMarca`

1. `prepararAccion(fd, "marca")`: la cadena sale de la URL y la sección se verifica con `permisoDeSeccion`.
2. Se validan el color con `aplicarMarca(tokensOscuro, color, "oscuro")` y `contrasteSuficiente`; si no alcanza, `CONTRASTE_INSUFICIENTE`. También el archivo: tipo y tamaño, con las mismas constantes que C-08.
3. Sube el logo con el cliente de la sesión, no con la service role: lo autorizan las políticas de D5.
4. `rpc("panel_actualizar_marca")`, borra el logo anterior y llama a `refresh()`. El marco del panel se recalcula con la marca nueva.

Las validaciones y la subida que hoy están en `lib/plataforma/servicio.ts` (`extensionDeLogo`, `MAX_BYTES_LOGO`, la subida y el borrado en caso de fallo) se mueven a `lib/marca/logo.ts` para que las usen la plataforma y el panel.

### D7. Interfaz: componente compartido de vista previa

`FormMarca.tsx` (plataforma) se parte en dos:

- **`componentes/marca/VistaPreviaMarca.tsx`**: muestra el panel y la app, con tema oscuro y claro, los contrastes y los avisos.
- **`componentes/marca/SelectorDeLogo.tsx`**: el archivo, la miniatura, quitar el logo y los errores.

La plataforma los sigue usando con sus campos de nombre y plan. El panel los usa con el color y el logo, más los nombres en solo lectura.

La vista previa de la app es una maqueta de un teléfono, con la barra superior, un botón primario, un récord y la pestaña activa. Sirve para que el Jefe vea el color en el lugar donde más lo va a ver el socio. Ver los mockups.

### D8. App móvil: recargar al volver a primer plano

`CadenaDeLaAppProvider` se suscribe a `AppState`. Al pasar a `active`, incrementa `version`, que hoy dispara la recarga, y vuelve a pedir `cargarCadena`.

Para no golpear la base en cada cambio de app, recarga solo si pasaron al menos 60 segundos desde la última. Los canjes pendientes ya corren solo al iniciar sesión, así que se separa "recargar cadena" de "canjear" para no repetir los canjes.

## Testing

- **pgTAP** (`490_marca_panel.test.sql`):
  - el Jefe cambia el color y el logo de su cadena;
  - admin de sede, entrenador, socio y Jefe de otra cadena reciben `SIN_PERMISO`;
  - color inválido, logo fuera de la carpeta, vacío quita el color o el logo;
  - `nombre` y `nombre_app` no cambian.
  - Storage: el Jefe inserta en su carpeta, no en la de otra cadena; el admin de sede no inserta.
- **Vitest**: `lib/panel/marca.test.ts` amplía los casos de validación (tipo, tamaño, contraste, color vacío). Integración contra Supabase local: subir, reemplazar (borra el anterior) y quitar.
- **Jest (móvil)**: al volver a `active` se recarga la cadena, y no se recarga dos veces dentro de 60 s.
- **Playwright**:
  - el Jefe cambia el color y el panel lo usa;
  - sube un logo y lo ve en la barra;
  - el SVG se rechaza;
  - la admin de sede no ve Marca y recibe 403 en la URL.

## Risks / Trade-offs

- **Abrir Storage al Jefe**: un error en la política podría dejar escribir en la carpeta de otra cadena. Mitigación: la carpeta se valida con el helper y se prueba con pgTAP entre cadenas.
- **Logos viejos**: el borrado del anterior puede fallar después de guardar. Queda un archivo huérfano de menos de 1 MB, sin efecto visible. La limpieza de huérfanos de C-26 se puede extender después.
- **Recarga en primer plano**: suma una consulta por vuelta a la app, como máximo una por minuto.
- **Contraste**: con texto negro o blanco, casi cualquier color llega a 4,5:1, así que `CONTRASTE_INSUFICIENTE` es muy raro. El valor real está en la vista previa y en el ajuste automático del acento como texto, que se muestra explícitamente.

## Migration Plan

Una migración `supabase/migrations/20261225120000_panel_marca.sql`:

1. Helper `privado.cadena_de_ruta`.
2. RPC `panel_actualizar_marca` con sus `grant`.
3. Reemplazo de las cuatro políticas `marcas_*`.

Los tipos se regeneran en `packages/shared/src/database.types.ts`. Rollback: revertir la migración, con lo que vuelven las políticas solo de superadmin. No hay cambios de datos.

## Open Questions

Resueltas el 2026-12-10 (usuario, al aprobar los mockups):
- **D2**: el nombre de la cadena y el de la app solo los cambia la plataforma.
- **D3**: un solo acento; `color_primario` queda sin uso.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-10)
- Mockups: `mockups/index.html` (ver `mockups/README.md`)
- Approval: approved (2026-12-10, by user), las 6 pantallas
- Preview: rendered (2026-12-10, `mockups/previews/`: 6 pantallas a 1440 × 900 y 390 × 844, más la 1 en claro; sin scroll horizontal ni errores de consola)
- Visual verify: passed (2026-12-10). Capturas en `mockups/verify/` (pantallas 1, 1 claro, 3, 4 y 6 a 1440 × 900 y 390 × 844), sin errores de consola ni scroll horizontal. Diferencias menores: a 390 px "Descartar cambios" queda debajo de "Guardar marca"; el mini panel y el teléfono usan los nombres del seed ("Cadena Norte", "Cadena Norte (ficticia)") en lugar de los del mockup.
- Desvío de D7: no se partió `componentes/plataforma/FormMarca.tsx`. El panel usa `componentes/marca/FormMarcaPanel.tsx` (con el selector de logo adentro) y `VistaPreviaMarca.tsx`; la pantalla de la plataforma queda igual y comparte con el panel `lib/marca/logo.ts` y `lib/marca/validacion.ts`.
