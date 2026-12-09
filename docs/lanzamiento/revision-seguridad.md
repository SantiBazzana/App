# Revisión de seguridad del MVP

Revisión hecha en C-26 (2026-12-09) contra la sección "Seguridad" de `knowledge-base/08_arquitectura_propuesta.md` y las reglas duras de `CLAUDE.md`. Cada ítem tiene su evidencia: un test que corre en CI o un comando que se puede repetir. Los hallazgos que tocan RLS o tenencia (dominio crítico) **no se corrigieron**: quedan para que decida el usuario.

## Resumen

| # | Ítem | Estado | Evidencia |
|---|---|---|---|
| 1 | Aislamiento entre cadenas y roles en todas las tablas | ✅ Sin fugas | `supabase/tests/440_matriz_acceso.test.sql` |
| 2 | Aislamiento en Storage (los 4 buckets) | ✅ Sin fugas | `supabase/tests/445_matriz_storage.test.sql` |
| 3 | El gimnasio nunca ve datos de alimentación (regla dura 4) | ✅ | 440, chequeo explícito de la regla 4 |
| 4 | Funciones `security definer` con `search_path` fijo; `anon` sin funciones salvo `estado_servicio`; `force row level security` en todas las tablas; sin vistas en `public` | ✅ | `supabase/tests/455_seguridad_funciones.test.sql` |
| 5 | Un solo bucket público (`marcas`) | ✅ | 445 |
| 6 | Service role solo en servidor (regla dura 2) | ✅ | Ver §6 |
| 7 | URLs firmadas de vida corta | ⚠️ Desvío aceptado | Ver §7 |
| 8 | Headers de seguridad del panel | ✅ Agregados en C-26 | `apps/web/next.config.ts` |
| 9 | Dependencias | ⚠️ Solo herramientas de build | Ver §9 |
| 10 | Lint de la base (`supabase db lint`) | ⚠️ Solo avisos, sin errores | Ver §10 |
| 11 | Errores en Sentry sin datos personales | ✅ | `packages/shared/src/observabilidad/privacidad.test.ts` |
| 12 | Fotos huérfanas de ejercicios | ✅ Limpieza diaria | `supabase/tests/450_media_huerfana.test.sql`, función `limpiar-media-huerfana` |
| 13 | Lectura del superadmin sobre perfiles | ❓ Decide el usuario | Ver §13 |
| 14 | Cifrado en reposo (PA-10) | ❓ Decide el usuario | Ver §14 |

## Detalle

### 1–3. Matriz de acceso

La matriz (`supabase/tests/_matriz_datos.psql`) declara, para cada tabla de `public`, quién de la misma cadena la ve y quién la escribe. El test prueba con quince actores (seis de afuera: anónimo, una cuenta sin gimnasio y socio, entrenador, admin de sede y jefe de Cadena Sur; y nueve de Cadena Norte sobre los datos personales de otro socio) las cuatro operaciones: ver, insertar, actualizar y borrar. Si se agrega una tabla y no se suma a la matriz, el test falla por cobertura. Se comprobó que falla de verdad sacando una fila de la matriz.

### 6. Service role

```powershell
git grep -l -E "SERVICE_ROLE|service_role|serviceRole" -- apps packages
```

Resultado: `apps/web/src/lib/supabase/servicio.ts` (importa `server-only`, así que no compila en código de cliente) y tests de integración del panel. La app móvil no la usa en ningún lado. Las Edge Functions la reciben del runtime de Supabase.

### 7. URLs firmadas

| Bucket | Vida | Dónde |
|---|---|---|
| `ejercicios-media` | 10 min | `apps/mobile/src/lib/ejercicios.ts` |
| `exportaciones` y fotos dentro de la exportación | **15 min** | `supabase/functions/exportar-mis-datos/index.ts` |

La KB pide ≤ 10 minutos para buckets sensibles. La exportación usa 15 minutos por decisión de C-25 (el archivo puede ser grande y el socio tiene que alcanzar a bajarlo). Queda como desvío aceptado; si se quiere alinear, se cambia `VENCIMIENTO_SEGUNDOS`.

### 8. Headers del panel

`apps/web/next.config.ts` agrega a todas las rutas: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (cámara, micrófono y geolocalización apagados) y `Strict-Transport-Security`. Falta una `Content-Security-Policy`: queda para C-49, cuando se conozcan los dominios definitivos (Supabase Cloud, Sentry).

### 9. Dependencias

```powershell
pnpm.cmd audit --prod
```

8 avisos (1 crítico, 2 altos, 4 moderados, 1 bajo). Todos son de herramientas que corren en Node al compilar, no del código que llega al teléfono ni al navegador:

- `cross-spawn` (crítico y altos): inyección de comandos **en Windows**. Entra por los config plugins de Expo (`expo-secure-store`, `expo-system-ui`, `expo-glass-effect`, `react-native-qrcode-svg`). Solo corre en la máquina que compila.
- `minimatch` y `glob` (moderados y bajo): denegación de servicio con patrones armados. Entran por Expo y por los plugins de build de Sentry.

Se puede forzar la versión corregida de `cross-spawn` con un `override` de pnpm. No se hizo en C-26 para no tocar el lockfile de todo el monorepo sin decisión del usuario.

### 10. Lint de la base

```powershell
npx.cmd supabase db lint --level warning
```

Sin errores. Avisos de dos tipos, ninguno de seguridad:

- Variables `text[]`, `uuid[]` o `jsonb` inicializadas con un literal de texto (`'{}'`): Postgres hace la conversión; el linter avisa porque no hay cast de asignación. Funciones: `copiar_dia`, `guardar_receta`, `importar_*`, `sync_entrenamiento`, `admin_plataforma_*`, `privado.agregar_items_copiados`.
- `privado.fecha_nacimiento_valida` está marcada `immutable` pero usa la fecha actual (es `stable`). Conviene corregirla en un change de base, revisando sus usos.

### 11. Sentry

Instalado en la app y en el panel, apagado sin DSN. Antes de mandar un evento, `filtrarEvento` deja solo el id del usuario, saca parámetros de las URLs, borra `extra` y los contextos que no son técnicos, y tapa emails. Las migas de pedidos HTTP guardan solo URL, método y código; las de texto escrito se descartan.

### 13. Superadmin y perfiles (hallazgo menor)

El superadmin puede leer `perfil`, `perfil_cadena` (fecha de nacimiento, sexo, altura) y `consentimiento` de todas las cadenas por las políticas actuales. La matriz lo deja documentado como permitido. Es coherente con su rol de soporte, pero son datos personales: **decidí si se mantiene** o si se limita a lo que el panel de plataforma necesita. Cambiarlo es una migración de RLS (dominio crítico).

### 14. Cifrado en reposo (PA-10)

Supabase cifra el disco con AES-256. Recomendación: alcanza para el MVP, sin cifrado por columna; pedir una revisión legal de la ley 25.326 antes de C-49. Pendiente de decisión del usuario.
