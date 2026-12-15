# Edge Functions y tareas programadas

Guía corta de las Edge Functions de Supabase y de la tarea `pg_cron` que las usa. Las sumó C-25.

## Qué hay

| Función | La llama | Qué hace |
|---|---|---|
| `exportar-mis-datos` | La app, con la sesión del socio | Arma el JSON con todo lo del socio en una cadena, lo guarda en el bucket privado `exportaciones` y devuelve un enlace firmado de 15 minutos. Una cada 5 minutos. |
| `borrar-mi-cuenta` | La app, con la sesión del socio | Verifica el reingreso (10 minutos) y "BORRAR", borra fotos, datos de la cadena y, si era la última cadena, el usuario de Auth. |
| `limpiar-exportaciones` | `pg_cron` cada hora, vía `pg_net` | Borra del bucket los archivos de más de 24 horas. Sin la clave de Vault, rechaza la llamada. |
| `limpiar-media-huerfana` | `pg_cron` todos los días a las 4 (UTC), vía `pg_net` (C-26) | Borra de `ejercicios-media` las fotos de más de 24 horas que ningún ejercicio usa (subidas y nunca guardadas, o de ejercicios borrados). La lista la arma `public.media_ejercicio_huerfana`. Misma clave de Vault que la anterior. |

Estructura:

- `supabase/functions/<nombre>/index.ts`: cada función, en Deno, con su `deno.json` (mapa de `zod` y `@supabase/supabase-js`).
- `supabase/functions/_compartido/`: cliente de servicio, usuario del pedido, respuestas con CORS y enlaces públicos.
- Los contratos de entrada y salida viven en `@app/shared` (`packages/shared/src/datos-titular/esquemas.ts`). Ese archivo lo importan la app y las funciones, así que solo puede depender de `zod`.
- `supabase/config.toml` desactiva `verify_jwt` en las cuatro funciones. Las de la app validan el JWT ellas mismas con `auth.getUser`, para responder siempre con el contrato de errores. La limpieza no usa JWT.

La service role key solo existe en las funciones (Supabase la inyecta como `SUPABASE_SERVICE_ROLE_KEY`). Nunca va en la app ni en el panel (regla dura 2).

## Correrlas y probarlas en local

```powershell
pnpm db:start
```

```powershell
npx supabase functions serve
```

`functions serve` levanta el runtime de Deno de la pila local y sirve todas las funciones en `http://127.0.0.1:54321/functions/v1/<nombre>`. Con eso corriendo, en otra terminal, poné la service role local en la variable `SUPABASE_SERVICE_ROLE_KEY` (sale de `npx supabase status -o env`, valor `SERVICE_ROLE_KEY`) y corré:

```powershell
pnpm test:funciones
```

Los tests (`supabase/functions/_tests/`) llaman a las funciones por HTTP contra la base local, sin mocks. Las personas que se borran se crean en el test, para no tocar el seed. Para simular lo que la API no deja (un ingreso viejo, un archivo de ayer) usan `psql` dentro del contenedor `supabase_db_app-gimnasios`. El CI corre lo mismo en el paso "Edge Functions servidas contra la base (C-25)".

No hace falta instalar Deno: el runtime corre en Docker. Los enlaces firmados salen con el origen del pedido cuando `SUPABASE_URL` es la interna de Docker (`http://kong:8000`), así el teléfono puede abrirlos.

## Tareas programadas de limpieza

C-26 sumó `limpiar-media-huerfana` con el mismo patrón: migración `20261223120000_limpieza_media_huerfana.sql`, función `privado.pedir_limpieza_media()` y los mismos dos secretos de Vault. Lo que sigue vale para las dos.

La migración `20261219120000_datos_del_titular.sql` instala `pg_cron` y `pg_net` y agenda `limpiar-exportaciones` cada hora (`0 * * * *`). La tarea llama a `privado.pedir_limpieza_exportaciones()`, que lee dos secretos de Vault:

- `url_funciones`: la URL base de las funciones, por ejemplo `https://<proyecto>.supabase.co/functions/v1`.
- `clave_limpieza`: una clave larga y aleatoria, propia de esta tarea.

Sin esos secretos la tarea no hace nada; así queda en local y en los tests. La función compara el encabezado `x-clave-limpieza` con el mismo secreto (`public.clave_limpieza_valida`), así que hay una sola clave.

### Al pasar a staging o producción

1. Desplegá las funciones: `npx supabase functions deploy`, con el proyecto vinculado.
2. En el SQL Editor del proyecto, cargá los dos secretos una sola vez:

   ```sql
   select vault.create_secret('https://<proyecto>.supabase.co/functions/v1', 'url_funciones');
   select vault.create_secret('<clave larga y aleatoria>', 'clave_limpieza');
   ```

3. Comprobá en `cron.job_run_details` que las tareas corren (`limpiar-exportaciones` cada hora, `limpiar-media-huerfana` una vez por día), y en los logs de cada función que responde `200`.

Para cambiar la clave, actualizá el secreto con `vault.update_secret`. No hay que tocar la función.

## Agregar una función nueva

1. Creá `supabase/functions/<nombre>/index.ts` y su `deno.json`; reusá `_compartido/`.
2. Poné el contrato (Zod) en `@app/shared` si lo usa la app.
3. Si valida el JWT ella misma, sumá `[functions.<nombre>] verify_jwt = false` a `config.toml`.
4. Escribí primero el test en `supabase/functions/_tests/` (regla dura 8).

## `enviar-push` (C-43)

Mandar las notificaciones push a Expo. La llama `pg_cron` cada minuto con la misma clave de Vault (`clave_limpieza`) en el encabezado `x-clave-limpieza`; sin ella responde 401. Lee `push_pendientes`, manda a Expo de a 100 y registra el resultado con `push_registrar_resultado` (borra los tokens que Expo da por muertos). Secreto opcional: `EXPO_ACCESS_TOKEN` (`supabase secrets set EXPO_ACCESS_TOKEN=...`); sin él Expo acepta igual pero con límites más bajos. Despliegue: `supabase functions deploy enviar-push --no-verify-jwt`.

## `buscar-codigo-barras` (C-45)

Busca un código de barras en Open Food Facts cuando la app no lo encontró en su base (`buscar_por_codigo_barras`). La llama la app, con la sesión del socio. Un producto con la tabla nutricional completa se guarda como alimento global (fuente `open_food_facts`, sin verificar) y se devuelve; uno incompleto no se guarda y vuelve como borrador para precargar «Crear alimento». Tope de 30 consultas cada 10 minutos por socio, que decide la base.

- Variable: `OFF_USER_AGENT`, el nombre de la app que se le manda a Open Food Facts (ellos lo piden; sin datos de personas). Por ejemplo `AppGimnasios/1.0 (contacto@dominio-del-equipo)`. Se carga con `supabase secrets set OFF_USER_AGENT=...`; sin ella la función responde `no_disponible`.
- En local y en CI, `config.toml` pone `OFF_MODO = "simulado"`: responde sin salir a internet y solo vale contra una Supabase local. Códigos del simulado: `7790742014122` completo, `7790580143701` sin tabla, `7790000000010` servicio caído, cualquier otro no encontrado.
- Despliegue: `supabase functions deploy buscar-codigo-barras --no-verify-jwt`.
