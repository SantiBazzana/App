# Proposal

## Why

El análisis de comidas con IA (Flujo 4, US-060) necesita, antes de que exista la Edge Function (C-28) y la pantalla (C-29), un lugar seguro donde guardar la foto del plato y el resultado de cada análisis. Son fotos de la comida de una persona, datos de salud (RN-PV-02, RN-PV-03): tienen que vivir en un bucket privado, verse solo con URLs firmadas cortas y quedar fuera del alcance del gimnasio y del superadmin (regla dura 4).

C-44 ya decidió cómo se habilita la IA: por cadena con `gimnasio.ia_habilitada` y con un tope fijo de 3 análisis por socio y día (`ANALISIS_IA_POR_SOCIO_DIA` en `packages/shared`). Falta la base que hace cumplir ese tope y que registra el costo de cada análisis, que C-28 necesita para el benchmark de proveedor (PA-05) y el dueño para validar el precio por socio con IA.

## What Changes

- **Tablas nuevas** `foto_comida` (foto del socio en una cadena, vinculable a una comida) y `analisis_ia` (estado, modelo, `respuesta_json`, intentos, costo estimado en USD, tokens, `creado_en`), con RLS y `force row level security`.
- **Bucket privado `fotos-comida`** (solo JPEG, hasta 2 MB) con ruta `<usuario_id>/<gimnasio_id>/<foto_id>.jpg`. Sube solo el titular, en su carpeta, y solo una foto que ya registró en `foto_comida`; las fotos no se reemplazan. Se ven con URLs firmadas de 10 minutos como máximo.
- **Quién accede**: solo el titular. Ningún entrenador, admin de sede, Jefe de Administradores ni superadmin lee filas ni archivos. Subir y analizar exigen socio activo, cadena activa, IA encendida en la cadena y los consentimientos `registro_nutricional` y `fotos_ia` vigentes. Retirar un consentimiento corta el acceso en la consulta siguiente, sin borrar nada. El titular puede borrar sus fotos siempre.
- **Cuota diaria**: 3 análisis por socio, por cadena y por día de la cadena (su zona horaria). La reserva del análisis es atómica (dos pedidos simultáneos no pasan el tope). Los reintentos del mismo análisis no consumen cuota; un análisis que terminó en error tampoco.
- **RPC**: `reservar_analisis_ia` y `registrar_resultado_analisis_ia` (solo el servidor, para C-28) y `mi_cuota_ia` (la app muestra cuántos análisis le quedan hoy).
- **Costo**: cada análisis guarda modelo, tokens de entrada y salida y costo estimado en USD. El socio no ve esas columnas.
- **Fotos huérfanas**: una foto que a las 24 horas no quedó vinculada a ninguna comida (el socio no confirmó) se borra con la limpieza diaria que ya existe (`limpiar-media-huerfana`).
- **Datos del titular**: la exportación incluye fotos y análisis; el borrado de la cuenta en la cadena borra filas y archivos de `fotos-comida`.
- **Matriz de acceso**: `foto_comida`, `analisis_ia` y el bucket `fotos-comida` entran en `440_matriz_acceso` y `445_matriz_storage`.
- **KB y roadmap**: RN-IA-08 deja de mencionar el plan; se actualizan §foto_comida / §analisis_ia y §Seguridad.
- Fuera de alcance: la llamada al modelo, el cruce con la base propia y la cola de reintentos (C-28), la pantalla de captura y resultado (C-29), la galería (C-30), cualquier reporte de costos para el superadmin, y el cobro (C-48).

## Capabilities

### New Capabilities
- `fotos-de-comida-con-ia`: guardado privado de las fotos de comida, registro de cada análisis con su costo, cuota diaria y quién puede ver, subir, analizar y borrar.

### Modified Capabilities
- `datos-del-titular`: el alcance del borrado incluye las fotos de comida y sus análisis.

## Impact

- **Base**: una migración (tablas, enum de estado, bucket y políticas de Storage, helpers `privado.*`, RPC, limpieza de huérfanas, cambios en `exportar_datos_titular`, `resumen_borrado_titular` y `borrar_datos_titular`). pgTAP nuevo para datos, permisos, cuota y Storage; se actualizan `400_datos_del_titular`, `440_matriz_acceso` y `445_matriz_storage`.
- **Edge Functions**: `borrar-cuenta` borra también los archivos de `fotos-comida`; `limpiar-media-huerfana` borra también las fotos de comida huérfanas. Ninguna función nueva.
- **`packages/shared`**: constante `URL_FIRMADA_FOTO_COMIDA_SEGUNDOS = 600`, esquema Zod de la cuota y de la ruta de la foto, tipos regenerados, test de paridad del tope (3) con la base.
- **Apps**: ningún cambio visible (Visual: NO). C-29 y C-30 consumen lo que deja este change.
- **Governance**: CRÍTICO (datos de salud, RLS y Storage). Solo análisis hasta la aprobación explícita del usuario.
