# Design

## Context

- C-34 dejó `medida_corporal` (una fila por persona, cadena y fecha), las RPC `guardar_medida` y `borrar_medida`, y RLS solo para el titular con `medidas_corporales` vigente. Cargar y ver medidas necesita conexión.
- C-52 dejó la regla de menores en `otorgar_consentimiento` y `revocar_tutor`. C-33 permite que un profesional invitado vea las medidas si el socio las incluye.
- C-25 y C-54 enumeran las tablas a mano en la exportación y el borrado (del titular y de la cadena): toda tabla nueva hay que sumarla ahí.
- La política de privacidad vigente es `2026-12-provisorio-9`.
- La app usa Expo SDK 58 y React Native 0.88.1. Las pruebas en teléfono se hicieron hasta ahora con Expo Go.
- Governance **ALTO**: nada de código hasta que el usuario apruebe las decisiones y los mockups.

Datos verificados el 2026-12-16 en npm y en los repositorios de las librerías:

| Dato | Consecuencia |
|---|---|
| `react-native-health-connect` 6.0.0 pide React Native ≥ 0.89 | Se fija la 5.2.0, que no tiene ese límite |
| Esa librería pide Android `minSdk` 26; React Native 0.88.1 usa 24 | La app deja de instalarse en Android 7 (D8) |
| `@kingstinct/react-native-healthkit` 16.2.0 pide React Native ≥ 0.79 y `react-native-nitro-modules` ≥ 0.35 | Compatible; suma una dependencia nativa |
| Ninguna de las dos funciona en Expo Go | Hace falta un development build (D9) |
| En iPhone, si se niega la lectura, el sistema responde como si no hubiera datos | La app no puede decir «permiso negado» (D7) |
| `revokeAllPermissions()` de Health Connect recién se aplica al reiniciar la app | Desconectar lo controla la app, no el sistema (D6) |

## Goals / Non-Goals

**Goals:** traer el peso sin duplicados ni pisar lo manual; mostrar los pasos sin sacarlos del teléfono; consentimiento propio que corta en el momento; dejar lista la configuración para las tiendas.

**Non-Goals:** escribir en Apple Salud o Health Connect (por ejemplo, los entrenamientos, que la KB 02 menciona); lectura en segundo plano; más de 30 días de historial; otros datos; usar el peso importado para recalcular metas de nutrición; borrar en bloque los pesos importados; relojes y pulseras directos.

## Decisions

Todas son propuestas mías a partir del scope de `CHANGES.md`. **Pendientes de aprobación del usuario.** Las que más cambian el producto son D1, D2, D3 y D8.

- **D1 Los pasos no se suben.** Se leen del teléfono cada vez que se abre Progreso y no se guardan en ningún lado. El scope hablaba de «métricas del día»; hoy nadie más que el socio las miraría, y no guardar un dato de salud que no se usa es lo más simple y lo más seguro.
  - Alternativa: tabla `actividad_diaria` en la base, con RLS, exportación y borrado. Conviene solo si el entrenador, un desafío o un informe van a usar los pasos.
- **D2 Solo lectura.** No se pide permiso de escritura. Mandar los entrenamientos a Apple Salud es una función aparte, con sus propios duplicados.
- **D3 Consentimiento propio `salud_telefono`**, separado de `medidas_corporales`. El peso necesita los dos, porque termina en las medidas; los pasos, solo el nuevo. Si faltan las medidas, la pantalla de conexión ofrece activarlas con su propio interruptor.
  - Menores: igual que las medidas (fecha de nacimiento y autorización del tutor). El texto del tutor v2 ya nombra el peso y las medidas, así que no se cambia.
  - Texto v1 (provisorio). Resumen: «Leer tu peso y tus pasos de Apple Salud o Health Connect.» Detalle: «El peso se guarda en tus medidas corporales, con las mismas reglas: lo ves vos y el profesional que invites, si incluís las medidas.» «Los pasos se muestran en tu teléfono y no se envían a ningún lado.» «Solo leemos; no escribimos nada. Lo podés cortar cuando quieras.»
- **D4 Modelo de datos.** Dos migraciones: una para el valor del enum (un valor nuevo no se puede usar en la misma transacción) y otra para el resto.
  - `medida_corporal` suma `peso_origen` (enum `manual | apple_salud | health_connect`, nulo si no hay peso), `peso_origen_id` (texto, hasta 100) y `peso_medido_en` (timestamptz). Las filas con peso que ya existen quedan `manual`. Una restricción exige id y momento cuando el origen no es manual, y un índice único parcial evita repetir `(usuario_id, gimnasio_id, peso_origen, peso_origen_id)`.
  - `peso_salud_descartado`: `usuario_id`, `gimnasio_id`, `fecha`, `hasta` (timestamptz); clave por persona, cadena y fecha. RLS forzada: lee solo el titular; se escribe solo desde las RPC.
  - `importar_pesos_salud(p_gimnasio, p_origen, p_pesos jsonb)` recibe hasta 31 elementos `{id, fecha, medido_en, peso_kg}` y devuelve `{importados, actualizados, omitidos}`. Bloquea por persona y cadena (advisory lock) para que dos teléfonos no choquen.
- **D5 Reglas de importación**, en este orden para cada lectura:
  1. Se omite si el valor, la fecha o el momento no son válidos, o si `fecha` difiere en más de un día de `medido_en` (margen por zona horaria).
  2. Se omite si ese identificador ya está guardado.
  3. Se omite si la fecha tiene un descarte con `hasta` igual o posterior a la lectura.
  4. Se omite si el peso de esa fecha es manual.
  5. Si hay un peso importado, se reemplaza solo si la lectura es posterior.
  6. Si no hay peso, se agrega a la medición de esa fecha o se crea una.
  - La app manda una sola lectura por fecha local, la última del día (función en `packages/shared`). Como siempre relee 30 días y la base es idempotente, no hace falta guardar un cursor.
  - `guardar_medida`: si el peso cambió, pasa a `manual` y se borra el id; si es igual, conserva el origen; si se quitó un peso importado, registra el descarte. `borrar_medida` también lo registra. Para comparar, el formulario manda el valor original en kg si no se tocó: en libras, redondear y volver a convertir lo cambiaría.
  - Si el dato se borra en Apple Salud o Health Connect, acá queda hasta que el socio lo borre.
- **D6 Estado de la conexión.** El consentimiento vive en el servidor. Que este teléfono esté conectado, la última sincronización y si se ocultó la invitación se guardan en el teléfono, por persona y cadena. Se lee solo si las dos cosas están activas. Desconectar retira el consentimiento y borra la marca local; el permiso del sistema se quita en los ajustes y la app dice dónde. Sin internet, primero se borra la marca local para cortar ya, y el retiro se reintenta al volver la red.
- **D7 Capa móvil.** Una interfaz `ProveedorSalud` (`disponibilidad`, `pedirPermisos`, `leerPesos`, `leerPasosPorDia`, `abrirAjustes`) con una implementación por plataforma y otra vacía para web y Expo Go. Las librerías nativas se cargan con `import()` solo cuando existen, para no romper Expo Go.
  - iPhone: lecturas de peso en kg y estadística de suma diaria para los pasos. Android: registros de peso paginados y total agregado por día. Los dos agregados ya descuentan fuentes repetidas.
  - Modo simulado: `EXPO_PUBLIC_SALUD_SIMULADA=1` usa datos ficticios fijos para ver las pantallas en Expo Go, web y tests. Se ignora fuera de desarrollo.
- **D8 Android 8 como mínimo.** `minSdk` 26 para todas las cadenas, con `expo-build-properties`. No se hace opcional por cadena: la librería queda enlazada en todos los builds, y un build sin los textos de permiso puede ser rechazado por Apple. *(Alternativa: dejar Android para más adelante y hacer solo iPhone.)*
- **D9 Configuración nativa y tiendas.** Se configura HealthKit con el texto de lectura en español y sin segundo plano. En Android, solo `READ_WEIGHT` y `READ_STEPS`. El plugin de Health Connect ya declara la entrada que abre la app desde el enlace de privacidad del permiso; falta que la app la reconozca y muestre `/legal/privacidad`, también sin sesión. Un test revisa la configuración generada para que no aparezcan otros permisos de salud.
  - `docs/lanzamiento/tiendas.md`: capacidad HealthKit en el identificador de cada cadena, declaración de apps de salud en Play Console y respuestas de App Privacy y Data safety (peso: se recolecta; pasos: no salen del teléfono).
- **D10 Textos y nombres.** Política de privacidad `2026-12-provisorio-10`. En la app se dice «Apple Salud» o «Health Connect» según el teléfono, solo como texto, sin logos de terceros.

### Errores con código (traducidos en la app)

`SIN_CONSENTIMIENTO`, `FALTA_FECHA_NACIMIENTO`, `REQUIERE_AUTORIZACION_TUTOR`, `CADENA_SUSPENDIDA`, `ORIGEN_INVALIDO`, `DEMASIADOS_PESOS`.

## Risks / Trade-offs

- [No se puede probar de verdad en Expo Go] → modo simulado para las pantallas y tests; la lectura real queda como prueba manual en un development build. En Android alcanza un APK de EAS; en iPhone hace falta firmar con una cuenta de Apple Developer. Si no la hay al cerrar el change, se anota en C-49 como pendiente y no se da por probada.
- [Socios con Android 7 no pueden actualizar] → siguen con la versión instalada; avisar a cada cadena antes de publicar (D8).
- [Health Connect 5.2.0 queda atrás de la 6] → actualizar junto con el próximo SDK de Expo.
- [Google o Apple objetan los permisos] → se piden solo dos datos, cada uno con una pantalla que lo usa y un texto que lo explica.
- [Una balanza familiar mezcla pesos de otra persona] → el origen está a la vista, se borra en un toque y no vuelve.
- [Todos vuelven a aceptar la privacidad] → mismo criterio que en los changes anteriores.

## Migration Plan

1. Aplicar las migraciones; son aditivas y la app anterior sigue funcionando, porque `guardar_medida` conserva su firma.
2. Publicar un build nuevo en tiendas. No alcanza con una actualización OTA porque hay código nativo. Hoy `app.config.ts` no define `runtimeVersion`; si se activan las OTA antes, hay que definirlo para que el código nuevo no llegue a builds viejos.
3. Vuelta atrás: ocultar la pantalla con una actualización OTA; los pesos importados quedan como mediciones normales.

## Open Questions

Ninguna bloquea la escritura, pero la aprobación de D1, D2, D3 y D8 define el alcance.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-16)
- Mockups: `openspec/changes/c-47-apple-salud-health-connect/mockups/`
- Approval: no aprobado (change descartado, 2026-12-16)
- Preview: rendered (2026-12-16, mockups/previews/)
- Visual verify: no aplica
