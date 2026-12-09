# Tiendas: build y publicación de la app de cada cadena

Cada cadena tiene su propia app en App Store y Google Play, compilada desde el mismo código con `APP_CLIENTE` (DD-13). El alta del cliente (archivo, assets, cadena en la base) está en `apps/mobile/clientes/ALTA_DE_CLIENTE.md`. Esto es lo que sigue después. Lo preparó C-26; se ejecuta en C-49, cuando estén las cuentas.

## Antes de empezar

- [ ] Cuentas de **Apple Developer** y **Google Play Console a nombre del gimnasio** (la app se publica con su cuenta).
- [ ] Cuenta de Expo con acceso al proyecto EAS del cliente. `eas init` crea el proyecto la primera vez y deja el `projectId` en `app.config.ts`.
- [ ] Archivo del cliente con `provisorio: false` y assets definitivos.
- [ ] Variables de EAS del entorno cargadas (ver [entornos.md](entornos.md) §5).
- [ ] Staging probado: una invitación real del cliente entra a su cadena.

## Builds

Perfiles de `apps/mobile/eas.json`:

| Perfil | Para qué | Entorno de EAS | Distribución |
|---|---|---|---|
| `development` | Probar en un teléfono contra la base de desarrollo | `development` | Interna |
| `preview` | Staging: el gimnasio prueba antes de publicar (APK en Android) | `preview` | Interna |
| `production` | Tiendas | `production` | Tiendas, número de build automático |

```powershell
$env:APP_CLIENTE="<id-del-cliente>"; npx.cmd eas-cli build --profile preview --platform all
```

```powershell
$env:APP_CLIENTE="<id-del-cliente>"; npx.cmd eas-cli build --profile production --platform all
```

```powershell
$env:APP_CLIENTE="<id-del-cliente>"; npx.cmd eas-cli submit --profile production --platform all
```

La versión visible (`version` en `app.config.ts`) se cambia a mano; el número de build lo incrementa EAS (`appVersionSource: remote`).

## Ficha de cada tienda

Por cliente, con el nombre y la marca del gimnasio (nunca textos ni imágenes de otras apps, regla dura 12):

- Nombre, descripción corta y larga en español, capturas de teléfono (y de tablet en iOS si se declara soporte).
- Categoría: Salud y fitness.
- URL de la **política de privacidad** del cliente (la misma versión que acepta el socio en "Antes de empezar") y URL de soporte.
- Clasificación por edad. Si el gimnasio admite menores, completar antes C-52 (consentimiento de padres).
- Cuenta de prueba para la revisión de Apple/Google: un socio ficticio con una invitación de staging o producción creada solo para eso.

## Permisos y datos declarados

Permisos que pide la app (textos en `apps/mobile/app.config.ts`):

| Permiso | Para qué |
|---|---|
| Cámara | Escanear el QR de invitación y sacar la foto de los ejercicios |
| Fotos | Elegir la imagen de los ejercicios propios |
| Notificaciones | Avisos del gimnasio y recordatorios |
| Micrófono | **No** se pide (`microphonePermission: false`) |

Formularios de privacidad (App Privacy de Apple y Data safety de Google), según la KB (`knowledge-base/03_actores_y_roles.md` y `05_reglas_de_negocio.md`):

- Datos que se recolectan: email, nombre, fecha de nacimiento, sexo, altura y peso (salud y fitness), entrenamientos, comidas (si el socio activa el registro nutricional), fotos que sube el socio.
- Para qué: funcionalidad de la app. No hay publicidad ni venta de datos.
- Compartidos: con el gimnasio solo lo que el socio autoriza (entrenamientos con su entrenador); la alimentación nunca llega al gimnasio. El análisis de fotos con IA manda la foto al proveedor (PA-05) solo si el socio lo activa.
- Diagnóstico: si se activa Sentry, errores técnicos con el id del usuario y sin datos personales.
- El socio puede exportar sus datos y borrar su cuenta desde la app (Perfil → Privacidad).

## Después de publicar

- [ ] Probar la versión de la tienda con un socio real del gimnasio.
- [ ] Revisar en Sentry (si está activo) que el `release` sea `<cliente>@<versión>` y el entorno `production`.
