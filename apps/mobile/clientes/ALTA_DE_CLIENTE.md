# Alta de un cliente nuevo (DD-13)

Cada cadena tiene su propia app en las tiendas, generada desde este mismo código. Este checklist sigue el design de C-08 (D12). Los ejemplos usan datos ficticios.

## 1. Crear la cadena en la plataforma

Hay dos formas. Las dos pasan por el mismo control de superadmin y dejan el mismo registro de acciones.

- **Panel**: `/plataforma` → "Nueva cadena". Después completá la marca, las sedes, el Jefe de Administradores y las invitaciones.
- **Script**: desde la raíz del repo, con `SUPERADMIN_EMAIL`, `SUPERADMIN_CLAVE` y `SUPABASE_SERVICE_ROLE_KEY` en el entorno (ver `.env.example`):

  ```bash
  pnpm tools:crear-gimnasio --nombre "Cadena Ejemplo" --slug cadena-ejemplo --plan Demo \
    --sede Centro --sede Norte \
    --jefe-email jefe@ejemplo.test --jefe-nombre Ana --jefe-apellido Ejemplo \
    --invitacion-socios 100
  ```

  Imprime el id de la cadena, las sedes y el código de la invitación con su URL.

Anotá el **slug**: la app lo usa para encontrar su cadena.

## 2. Archivo del cliente

1. Creá `apps/mobile/clientes/<id>.ts` copiando `desarrollo-norte.ts`. Completá `nombreApp`, `slugExpo`, `scheme`, `colorAcento`, `colorFondo`, `ios.bundleIdentifier` y `android.package`.
2. `slugCadena` tiene que ser **igual** al slug de la cadena en la base (paso 1).
3. Dejá `provisorio: true` hasta que estén los assets definitivos.
4. Agregalo a `CLIENTES` en `index.ts`. El esquema (`esquema.ts`) lo valida al compilar.

## 3. Assets de marca

- Ícono, ícono adaptativo de Android (fondo, frente y monocromo) y splash, siguiendo los tamaños de `apps/mobile/assets/images/`.
- El logo y el color que ven los socios después de iniciar sesión salen de la plataforma ("Datos y marca"). Que coincidan con los del build.

## 4. Cuentas de tienda del gimnasio

- Apple Developer y Google Play Console **a nombre del gimnasio**: la app se publica con su cuenta.
- Si usa ingreso con Google, completá `google.webClientId` (y `iosClientId`) con los ids de su proyecto.

## 5. Build de EAS

```bash
APP_CLIENTE=<id> pnpm --filter mobile dev        # probar en desarrollo
APP_CLIENTE=<id> eas build --platform all       # build para las tiendas
```

Antes de publicar, verificá con una invitación real del paso 1 que el socio entra a su cadena.
