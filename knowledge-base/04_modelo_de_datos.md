# Modelo de Datos

Convenciones (DD-06):
- Tablas y columnas en español, `snake_case`, para mantener la trazabilidad con la spec.
- PK `id uuid` generado en el cliente cuando la entidad se crea offline (entrenamientos, series, comidas); `gen_random_uuid()` en el resto.
- Todas las tablas tienen `creado_en timestamptz`, `actualizado_en timestamptz`. Las fechas se guardan en UTC; la "fecha del día" de comidas se guarda además como `date` local del socio.
- Pesos siempre en **kg** y distancias en **metros**, almacenados como `numeric`. La conversión a libras es solo de presentación (RN-EN-09).
- Borrado lógico (`borrado_en`) en entidades sincronizadas offline, para propagar borrados.

## Dominios

| Dominio | Entidades |
|---|---|
| Tenancy e identidad | gimnasio (= cadena, DD-10), sede, plan, perfil (cuenta), perfil_cadena (datos y preferencias por cadena, DD-13), membresia, membresia_sede, invitacion, lote_alta (C-08), ingreso_sede (futuro, C-50) |
| Plataforma | accion_plataforma (registro de acciones del superadmin, C-08) |
| Ejercicios | ejercicio, maquina, maquina_ejercicio |
| Rutinas | carpeta_rutina, rutina, ejercicio_de_rutina, asignacion_rutina |
| Entrenamiento | entrenamiento, ejercicio_de_entrenamiento, serie_registrada, record_personal, comentario |
| Cuerpo | medida_corporal, foto_progreso |
| Nutrición | meta_nutricional, alimento, porcion_alimento, receta, ingrediente_receta, comida_guardada, favorito_nutricion, registro_comida, item_registro_comida, foto_comida, analisis_ia, registro_agua |
| Privacidad y compartir | consentimiento, enlace_compartido, acceso_profesional |
| Gimnasio y motivación | desafio, participacion_desafio, logro, logro_usuario, aviso, notificacion, dispositivo_push |

## ERD (resumen)

```
plan 1──* gimnasio(cadena) 1──* membresia *──1 perfil(auth.users)
                │                    │
                │                    ├─ rol: socio | entrenador | admin_sede | jefe_admin | profesional | nutricionista
                │                    └──* membresia_sede *──1 sede
                ├──* sede 1──* maquina *──* ejercicio (via maquina_ejercicio)
                │         └──* ingreso_sede (futuro, C-50)
                ├──* invitacion
                ├──* ejercicio (ambito=gimnasio)
                ├──* rutina (plantillas del gimnasio / entrenador)
                ├──* desafio 1──* participacion_desafio *──1 perfil
                └──* aviso

perfil 1──* perfil_cadena *──1 gimnasio   (una fila por persona × cadena, DD-13)
perfil 1──* ejercicio (ambito=personal)
perfil 1──* carpeta_rutina 1──* rutina 1──* ejercicio_de_rutina *──1 ejercicio
perfil 1──* entrenamiento 1──* ejercicio_de_entrenamiento 1──* serie_registrada
                                         └──*1 ejercicio
perfil 1──* record_personal *──1 ejercicio
perfil 1──* medida_corporal / foto_progreso
perfil 1──* meta_nutricional
perfil (socio) 1──* vinculo_nutricionista *──1 perfil (nutricionista)   (C-55: uno vigente por cadena)
perfil (socio) 1──* dieta 1──* item_dieta   (C-55: una publicada y un borrador por cadena)
perfil 1──* registro_comida 1──* item_registro_comida *──1 alimento | receta
registro_comida 1──0..1 foto_comida 1──* analisis_ia
alimento 1──* porcion_alimento ; receta 1──* ingrediente_receta *──1 alimento
perfil 1──* consentimiento ; perfil 1──* enlace_compartido ; perfil 1──* acceso_profesional
```

## Entidades

### gimnasio
**Representa la cadena**, que es el cliente y el tenant (DD-10). Por ejemplo: LEVEL GYM. La marca blanca es de la cadena.
- `id`, `nombre`, `slug` (único), `nombre_app`, `logo_path`, `color_primario`, `color_acento`, `plan_id → plan` (heredado de C-02; desde C-44 ya no se elige en la interfaz), `estado` (`activo | suspendido | baja | borrada`), `baja_en`, `borrada_en` (C-54), `zona_horaria` (default `America/Argentina/Buenos_Aires`), `ia_habilitada bool` (default `false`; análisis de comidas con IA de la cadena, C-44; tope fijo de 3 por socio y día), `modulo_qr_maquinas bool` (default `false`; módulo opcional de máquinas con QR, RN-EJ-09), `dias_riesgo` (default 10, de 5 a 60; RN-GI-01, se cambia solo por RPC, C-42).
- `logo_path` apunta al bucket público `marcas` de Storage (`<gimnasio_id>/logo-<marca de tiempo>.<ext>`; PNG, JPEG o WebP, hasta 1 MB, sin SVG). Escriben en el bucket el superadmin (C-08) y el Jefe de Administradores de la cadena, solo dentro de la carpeta `<gimnasio_id>/` de su cadena (C-37, `privado.es_jefe_de`).
- `color_acento` es el único color de la marca que usan el panel y la app (C-37, D3). `color_primario` queda sin uso: no se borra, pero ninguna pantalla lo lee ni lo escribe.
- Índices: `slug` único.
- Cadena `borrada` (C-54): queda solo la fila con nombre, slug y fechas, más el registro de acciones de plataforma. El borrado se sigue en `borrado_cadena` (una fila por cadena; etapa `archivos | personas | cadena | cuentas | terminado` y contadores), con RLS y sin permisos para ningún rol: se lee y avanza solo por funciones.

### plan
- `id`, `nombre`, `max_socios`, `analisis_ia_por_socio_dia`, `precio_mensual_centavos`, `moneda`, `activo`.

### perfil
La **cuenta**: extiende `auth.users` (1:1) y es la misma en todas las cadenas (DD-13, "opción A"). Los datos personales y las preferencias no viven acá sino en `perfil_cadena` (C-51).
- `id = auth.users.id`, `es_superadmin bool`, `borrado_en`.
- Se crea al registrarse, sin datos personales. El socio no la edita: nunca toma `es_superadmin` de los metadatos del registro.

### perfil_cadena
Datos personales y preferencias de una persona **en una cadena** (C-51, DD-13). Cada app de cadena tiene los suyos; nunca se copian de otra cadena.
- PK `(usuario_id → perfil, gimnasio_id → gimnasio)`.
- Datos personales: `nombre`, `apellido` (hasta 80 caracteres), `fecha_nacimiento`, `sexo` (`femenino | masculino | otro`; ver PA-08), `altura_cm` (100–250).
- Preferencias: `unidad_peso` (`kg | lb`, default `kg`), `tema` (`oscuro | claro`, default `oscuro`), `tamano_texto` (`0.9 | 1 | 1.15 | 1.3`), `entrenos_visibles_entrenador bool` (default `false`; con qué visibilidad empieza cada entrenamiento nuevo si el consentimiento `compartir_entrenador` está vigente, RN-EN-10, C-17).
- `tutor_autorizado_en`: autorización del tutor de un menor ante esa cadena.
- C-52: `fecha_nacimiento` no se puede cambiar desde la app una vez cargada. Los pedidos al tutor viven en `pedido_autorizacion_tutor` (email o recepción; solo hashes de enlaces y códigos; el email se borra 30 días después de vencer), las autorizaciones en `autorizacion_tutor` (tutor, vínculo, vía, quién validó y en qué sede, revocación) y los códigos fallidos en `intento_codigo_tutor`. Ninguna es legible de forma directa: todo pasa por RPC.
- Se crea al activarse la primera membresía en la cadena, con los valores por defecto y el nombre y apellido del registro si son válidos.
- RLS: el socio ve su propia fila mientras tenga o haya tenido membresía en esa cadena (con la baja la sigue viendo para exportar sus datos, C-25); el superadmin las ve todas. Solo edita la suya, con membresía activa y la cadena activa, y solo las columnas de datos personales y preferencias. El staff no lee la tabla: usa funciones de alcance.

### sede
Lugar físico de una cadena (DD-10).
- `id`, `gimnasio_id → gimnasio`, `nombre` (por ejemplo, "Centro"), `direccion`, `zona_horaria` (nullable; si falta, usa la de la cadena), `estado` (`activa | cerrada`), `creado_en`.
- Unique `(gimnasio_id, nombre)`.

### membresia
- `id`, `usuario_id → perfil`, `gimnasio_id → gimnasio`, `rol` (`socio | entrenador | admin_sede | jefe_admin | profesional`, DD-12), `estado` (`activa | baja`), `alta_en` (se renueva al volver después de una baja, C-42), `baja_en`.
- Unique `(usuario_id, gimnasio_id, rol)`. Base de todas las políticas RLS: el aislamiento es por cadena.

### membresia_sede
A qué sedes alcanza una membresía (DD-12):
- `admin_sede` y `entrenador`: las sedes donde trabajan (origen `asignada`).
- `socio`: sus sedes habituales (origen `elegida | entrenamiento | maquina | control_acceso`).
- `jefe_admin` no necesita filas: alcanza a toda la cadena.

Campos:
- `membresia_id → membresia`, `sede_id → sede`, `origen` (`asignada | elegida | entrenamiento | maquina | control_acceso`; `maquina` desde C-38), `alta_en`, `baja_en`.
- PK `(membresia_id, sede_id)`. Check: la sede pertenece a la misma cadena que la membresía.

### invitacion
- `id`, `gimnasio_id`, `sede_id` (nullable; para staff es la sede donde va a trabajar y para socios, una sede habitual inicial), `codigo` (único, corto, legible), `email` (nullable), `rol` (default `socio`), `usos_max`, `usos`, `vence_en`, `creada_por`.
- Desde C-08, para el alta masiva: `lote_id → lote_alta` (nullable), `nombre_invitado`, `enviada_en`, `envios` (default 0), `error_envio`. Las invitaciones de un lote son individuales (un email, un uso) y vencen a los 30 días; reenviarlas renueva el vencimiento.

### lote_alta (C-08)
Una carga masiva de socios por CSV.
- `id`, `gimnasio_id`, `nombre_archivo`, `invitadas`, `salteadas` (ya socias o ya invitadas), `filas_con_error`, `creado_por`, `creado_en`.
- RLS: solo el superadmin lee y escribe (por RPC); el Jefe y los admins de sede no lo ven todavía.

### accion_plataforma (C-08)
Registro de lo que hace el superadmin. Se escribe en la misma transacción que la acción, solo desde funciones `privado.*`; nadie lo edita ni lo borra.
- `id`, `actor_id → perfil`, `accion` (lista cerrada: `crear_cadena`, `actualizar_marca`, `alta_masiva`…), `gimnasio_id` (nullable), `detalle jsonb` (ids y cantidades, **nunca** emails ni nombres), `creado_en`.
- Las cuentas de Jefe creadas por la plataforma llevan `app_metadata.creado_por_plataforma = true` en `auth.users`. Junto con `last_sign_in_at`, eso define "Falta crear la contraseña" en el panel.

### ingreso_sede (futuro, C-50)
Eventos de ingreso que manda el control de acceso de la cadena (por ejemplo, reconocimiento facial). **No guarda datos biométricos** (PA-19).
- `id`, `gimnasio_id`, `sede_id`, `usuario_id`, `fuente` (`control_acceso | qr`), `ingresado_en`, `id_externo` (idempotencia del proveedor).

> `asignacion_entrenador` se eliminó del modelo (2026-11-30): el entrenador ve a los socios de sus sedes (DD-12). La asignación de rutinas sigue en `asignacion_rutina`.

### ejercicio
- `id`, `ambito` (`global | gimnasio | personal`), `gimnasio_id` (ámbito gimnasio y también personal: la cadena donde se creó, DD-13), `usuario_id` (si personal), `clave` (solo globales, única; upsert del importador de C-10), `nombre`, `equipamiento` (enum, ver RN-EJ-02), `musculo_primario` (enum), `musculos_secundarios` (enum[]), `tipo` (enum de 8 tipos, RN-EJ-03), `instrucciones`, `errores_comunes`, `media_path`, `duplicado_de → ejercicio`, `borrado_en`.
- Check: coherencia entre `ambito` y `gimnasio_id`/`usuario_id` (global: ninguno; gimnasio: solo `gimnasio_id`; personal: los dos).
- Nombre único (sin acentos ni mayúsculas) por ámbito y dueño entre los no borrados.
- Índices: trigram sobre el nombre normalizado (búsqueda), `(equipamiento, musculo_primario)`.
- Implementado en C-09 (`supabase/migrations/20261205120000_ejercicios_y_maquinas.sql`).

### maquina / maquina_ejercicio
- `maquina`: `id`, `gimnasio_id`, `sede_id → sede`, `nombre`, `foto_path`, `ubicacion` (dentro de la sede, por ejemplo "planta alta"), `codigo_qr` (único, lo genera la base: 12 caracteres sin ambiguos, no editable), `borrado_en`.
- Módulo **opcional** (RN-EJ-09): las tablas existen siempre, pero solo se usan si `gimnasio.modulo_qr_maquinas = true`. Con el módulo apagado, la RLS esconde las máquinas a los miembros de la cadena (el superadmin las sigue viendo) y no se borra nada (C-38).
- Escaneo (C-38): RPC `escanear_maquina(p_codigo)` → máquina, sede y ejercicios con el último registro del socio en esa cadena; suma la sede a las habituales del socio con origen `maquina`. Errores `MAQUINA_INEXISTENTE` y `MODULO_NO_HABILITADO`. El QR guarda la URL pública `/m/<código>` del panel. Encender o apagar: `admin_plataforma_modulo_maquinas` (superadmin, queda en el registro de acciones).
- Fotos: bucket público `maquinas` (PNG, JPEG o WebP, hasta 2 MB), ruta `<gimnasio_id>/<maquina_id>/<marca de tiempo>.<ext>`; escribe quien puede gestionar la máquina.
- `maquina_ejercicio`: `(maquina_id, ejercicio_id)`.

### carpeta_rutina
- `id`, `gimnasio_id`, `usuario_id`, `nombre`, `orden`. Es del socio dentro de una cadena (DD-13, C-12). Se borra de verdad: sus rutinas quedan sin carpeta.

### rutina
- `id`, `propietario` (`socio | entrenador | gimnasio | plataforma`), `gimnasio_id` (null solo en las de la plataforma), `usuario_id` (socio o entrenador), `carpeta_id` (nullable, solo rutinas del socio), `clave` (solo plataforma: carga idempotente de plantillas generales), `nombre`, `notas`, `es_plantilla bool`, `origen_rutina_id` (de qué rutina se copió), `orden`, `borrado_en`.
- Las del entrenador con `es_plantilla = true` las ve toda la cadena; con `false` son rutinas para asignar (C-12, design D2 y D3).

### ejercicio_de_rutina
- `id`, `rutina_id`, `ejercicio_id`, `orden`, `grupo_superserie` (int nullable; mismo valor = superserie/circuito), `series_objetivo`, `peso_objetivo_kg`, `reps_objetivo` (o rango `reps_min`/`reps_max`), `duracion_objetivo_s`, `distancia_objetivo_m`, `descanso_s`, `notas`.

### asignacion_rutina
- `id`, `gimnasio_id`, `rutina_id`, `entrenador_id`, `socio_id`, `asignada_en`, `activa`, `desactivada_en`. Una sola activa por rutina y socio; se desactiva, no se borra (C-12, design D7).

### entrenamiento
- `id` (UUID del cliente), `usuario_id`, `gimnasio_id` (contexto, para métricas agregadas), `sede_id` (nullable: sede donde se entrenó, para métricas por sede y para sumar la sede habitual), `rutina_id` (nullable = entreno vacío), `titulo`, `inicio`, `fin`, `duracion_s`, `volumen_kg` (calculado), `series_total`, `foto_path`, `visible_entrenador bool` (default false), `notas`, `version` (sync), `borrado_en`.
- Índices: `(usuario_id, inicio desc)`.

### ejercicio_de_entrenamiento
- `id`, `entrenamiento_id`, `ejercicio_id`, `orden`, `grupo_superserie`, `nota`, `descanso_s`.

### serie_registrada
- `id` (UUID del cliente), `ejercicio_entrenamiento_id`, `numero`, `tipo_serie` (`calentamiento | normal | fallo | drop`), `peso_kg`, `reps`, `duracion_s`, `distancia_m`, `rpe` (1–10, nullable), `rir` (nullable), `completada bool`, `completada_en`.
- Check: los campos con valor dependen del `tipo` del ejercicio (validado en RPC de sync).

### record_personal
- `id`, `usuario_id`, `ejercicio_id`, `tipo_record` (`mayor_peso | mejor_1rm | mayor_volumen_serie | mas_reps | mayor_distancia | menor_tiempo`), `valor`, `serie_id`, `logrado_en`.

### comentario
- `id`, `entrenamiento_id`, `autor_id` (entrenador), `texto`, `creado_en`.
- C-40: el entrenador comenta, edita y borra los suyos solo en entrenamientos terminados, visibles y de socios que le dieron `compartir_entrenador` en una sede donde trabaja (nunca en los propios). Retirar el consentimiento, ocultar o borrar el entrenamiento corta el acceso en el acto. El socio los lee con `mis_comentarios` y `comentarios_no_leidos` (nombre del autor desde `perfil_cadena`, nunca el email).

### comentario_lectura
- C-40 (`supabase/migrations/20261228120000_entrenador_vista_comentarios.sql`): `comentario_id` (pk → `comentario`, `on delete cascade`), `leido_en`.
- RLS forzada: el socio lee las lecturas de los comentarios de sus entrenamientos; nadie escribe directo. Se marca con `marcar_comentarios_leidos(uuid[])` (hasta 200, solo comentarios propios). Editar el texto de un comentario borra su lectura (vuelve a "nuevo").

### medida_corporal
- C-34 (`supabase/migrations/20270112120000_medidas_fotos_progreso.sql`): `id`, `usuario_id`, `gimnasio_id`, `fecha` (única por persona y cadena), `peso_kg` (20–400), `grasa_pct` (2–75), `cintura_cm`, `cadera_cm`, `brazo_cm`, `pierna_cm` (10–300), `nota` (hasta 280). Se escribe solo con `guardar_medida` / `borrar_medida`.

### zona_medida y valor_zona_medida
- C-34: zonas propias del socio (`nombre` 1–40, `nombre_norm` único por persona y cadena, `tipo` `perimetro` 10–300 cm | `pliegue` 1–80 mm, `archivada_en`, hasta 30 activas) y su valor por medición (`medida_id`, `zona_id`, `valor`). Una zona con valores se archiva; sin valores se borra.

### foto_progreso
- C-34: `id`, `usuario_id`, `gimnasio_id`, `fecha`, `pose` (`frente | perfil | espalda`, opcional; única por fecha), `storage_path` (`<persona>/<cadena>/<foto>.jpg`), `confirmada_en`, `creada_en`. Hasta 3 por fecha, solo para mayores de 18 (aun con autorización del tutor). Bucket privado `fotos-progreso` (JPEG, 2 MB). Flujo: `registrar_foto_progreso` → subir → `confirmar_foto_progreso`; la limpieza diaria borra las sin confirmar a las 24 horas.

> C-34: RLS solo para el titular, con membresía de socio y el consentimiento `medidas_corporales` vigente; las medidas de un menor siguen la regla del tutor del registro nutricional. Nadie más las lee: ni entrenador, ni admin, ni superadmin, ni profesional (RN-PR-06).

> Implementado en C-20 (`supabase/migrations/20261213120000_nutricion.sql`). Todas las tablas personales de nutrición llevan `usuario_id` y `gimnasio_id` (DD-13). RLS: solo el titular, con membresía de socio activa en esa cadena y el consentimiento `registro_nutricional` vigente; escribe además con la cadena activa. Retirar el consentimiento corta el acceso sin borrar nada. Nadie más lee datos personales de nutrición: ni entrenador, ni admin, ni jefe, ni superadmin, ni profesional (este último llega en F2, C-33).

### meta_nutricional
- `id`, `usuario_id`, `gimnasio_id`, `vigente_desde`, `tipo_dia` (`entreno | descanso | todos`), `kcal` (500–10 000), `proteinas_g`, `carbohidratos_g`, `grasas_g`, `agua_ml`, `objetivo` (`bajar_grasa | mantener | ganar_musculo`, obligatorio), `origen` (`calculada | manual | profesional`), `editada_por` (lo completa la base), `parametros` (jsonb: sexo, edad, altura, peso, actividad).
- Único `(usuario_id, gimnasio_id, tipo_dia, vigente_desde)`. El socio no guarda origen `profesional` en F1.
- RN-NU-08 en la base: "bajar grasa" se rechaza para menores de 18 según `perfil_cadena.fecha_nacimiento` (`OBJETIVO_NO_PERMITIDO_MENOR`) y sin fecha de nacimiento (`FALTA_FECHA_NACIMIENTO`). La autorización del tutor no lo habilita.

### alimento
- `id`, `ambito` (`global | personal`), `usuario_id` y `gimnasio_id` (solo personal), `nombre`, `sinonimos` (hasta 10, de 1 a 60 caracteres; C-21), `marca`, `categoria` (enum de 16, ver `CATEGORIAS_ALIMENTO`), `kcal_100g`, `proteinas_100g`, `carbohidratos_100g`, `grasas_100g`, `fibra_100g`, `azucares_100g`, `sodio_mg_100g`, `fuente` (`argenfoods | usda | open_food_facts | usuario | plataforma`), `fuente_ref` (id en la fuente), `codigo_barras` (EAN-8 o EAN-13 canónico; único por socio y cadena entre los personales activos, C-45), `verificado bool` (solo global), `borrado_en`.
- Global: lo lee cualquiera con sesión y lo escribe el superadmin (o el importador). Personal: `fuente = 'usuario'`, del socio en su cadena.
- Importador (C-21): `importar_alimentos(jsonb)`, solo para la service role, carga en lotes de hasta 500 por `(fuente, fuente_ref)`; actualiza valores, nombre, categoría y sinónimos, no toca `verificado` ni `borrado_en` y nunca borra porciones. Fuentes cargadas: `usda` (lista elegida con nombre en español) y `plataforma` (comidas típicas, `fuente_ref = 'plato:<clave>'`).
- C-45 (`supabase/migrations/20270114120000_codigo_barras.sql`): `buscar_por_codigo_barras` (propio antes que global, verificado antes que sin verificar), `guardar_alimento_open_food_facts` (solo servidor, idempotente por código) y las tablas `consulta_codigo_barras` (tope por socio, se limpia cada día) y `metrica_codigo_barras` (conteo por día, origen y resultado, sin socio ni cadena), ambas con RLS forzada y sin políticas. La superadmin lee métricas y códigos cargados por 3 socios o más con `admin_plataforma_metricas_codigo_barras` y `admin_plataforma_codigos_pendientes`.
- Índices: trigram sobre `privado.normalizar(nombre)` y sobre los sinónimos normalizados (sin acentos ni mayúsculas), `codigo_barras`, único `(fuente, fuente_ref)`.

### porcion_alimento
- `id`, `alimento_id`, `nombre` (`unidad | rodaja | cucharada | taza | plato | presa | ...`, único por alimento sin acentos), `gramos`. Mismos permisos que su alimento.

### receta / ingrediente_receta
- `receta`: `id`, `usuario_id`, `gimnasio_id`, `nombre`, `porciones` (1–100), y por porción `gramos_porcion`, `kcal_porcion`, `proteinas_porcion_g`, `carbohidratos_porcion_g`, `grasas_porcion_g` (los mantiene la base al cambiar ingredientes o porciones), `borrado_en`.
- `ingrediente_receta`: `id`, `receta_id`, `alimento_id`, `gramos` (hasta 50 por receta).

### comida_guardada
- `id`, `usuario_id`, `gimnasio_id`, `nombre`, `items` (jsonb, 1 a 50: `{alimentoId, gramos}`, `{alimentoId, porcionId, cantidadPorciones}` o `{recetaId, cantidadPorciones}` o, desde C-53, un ítem de carga rápida `{nombre, kcal, proteinas, carbohidratos, grasas}`; lo valida la base). Se arma con `guardar_comida` desde una comida del diario y se carga con `cargar_comida_guardada` (C-53).

### favorito_nutricion
- `id`, `usuario_id`, `gimnasio_id`, `alimento_id` o `receta_id` (exactamente uno, con borrado en cascada), `creado_en`. Única por persona, cadena y alimento o receta. Solo la ve y la cambia su titular (C-53); entra en la exportación y el borrado de datos del titular.

### registro_comida
- `id`, `usuario_id`, `gimnasio_id`, `fecha_local` (date, entre 2000-01-01 y mañana), `momento` (`desayuno | almuerzo | merienda | cena | colacion`), `momento_nombre` (nombre propio opcional), `hora_local`, `nota`, `borrado_en`. `hora_local` y `nota` (hasta 500 caracteres) las carga el titular desde la galería (C-30); si `hora_local` es nula, la galería muestra la hora de `creado_en` cuando cae el mismo día que `fecha_local`, sin guardarla.

### item_registro_comida
- `id`, `registro_id`, `alimento_id` o `receta_id` (o ninguno), `gramos`, `porcion_id` (nullable), `cantidad_porciones`, snapshot de `nombre`, `kcal`, `proteinas_g`, `carbohidratos_g`, `grasas_g`, `origen` (`manual | ia | rapida | copia | dieta`), `confianza_ia` (nullable), y en los de origen `dieta` (C-55b) `carga_id`, `dieta_dia` y `gramos_dieta`.
- Los ítems `dieta` solo los crea `cargar_comida_de_dieta`, con los valores congelados de la dieta; `deshacer_carga_de_dieta` borra los de una carga del día.
- `vinculo_nutricionista` (C-55, C-55b) suma `secciones` (`fotos`, `peso`, `medidas`, `fotos_progreso`; vacío al elegir), `secciones_cambiadas_en`, `deficit_habilitado_en` y `deficit_habilitado_por` (se limpian al terminar el vínculo).
- Con alimento o receta, la base calcula y congela el snapshot al guardar e ignora lo que mande el teléfono; corregir el alimento después no cambia el historial (RN-NU-06).
- Una comida que se queda sin ítems se marca como borrada sola (trigger de C-53). `copiar_comida` y `copiar_dia` copian con `origen = copia` y recalculan el snapshot con los valores actuales; lo dado de baja se omite y se avisa.
- La **carga rápida** es un ítem sin alimento ni receta, con `origen = 'rapida'`, nombre y kcal. Los ítems `ia` los crea el servicio de análisis (C-27), no el teléfono.

### foto_comida / analisis_ia
- `foto_comida` (C-27): `id`, `usuario_id`, `gimnasio_id`, `registro_id` (única por comida; `null` hasta que el socio confirma), `storage_path` (`<usuario_id>/<gimnasio_id>/<id>.jpg`, la arma la base), `tomada_en`, `creado_en`. Solo el titular con `registro_nutricional` la lee; subir exige además `fotos_ia` y la IA encendida en la cadena. Las que a las 24 h no quedaron en ninguna comida se borran con la limpieza diaria.
- `analisis_ia` (C-27): `id`, `foto_id`, `usuario_id`, `gimnasio_id`, `estado` (`pendiente | reintentando | ok | error`), `modelo`, `respuesta_json`, `intentos` (máx. 3), `tokens_entrada`, `tokens_salida`, `costo_estimado_usd` (acumulado de todos los intentos), `error_codigo`, `dia_cadena`, `creado_en`, `actualizado_en`. Solo el servidor la escribe (`reservar_analisis_ia`, `registrar_resultado_analisis_ia`); el socio no lee modelo, tokens ni costo. Sirve para la cuota diaria, la auditoría, los reintentos y el benchmark de proveedor (PA-05).
- `privado.gasto_ia`: `gimnasio_id`, `dia`, `modelo`, `tokens_entrada`, `tokens_salida`, `costo_usd`. Gasto de IA acumulado; lo suma un trigger sobre `analisis_ia` y no baja al borrar fotos ni cuentas. Sin persona ni datos de la comida; solo el servidor.
- `consumo_ia` (esquema `privado`): `analisis_id`, `usuario_id`, `gimnasio_id`, `dia_cadena`. La cuota diaria se cuenta acá y no en `analisis_ia`: borrar una foto no devuelve el lugar (un análisis en `error` sí). La mantiene un trigger, se purga a los dos días y se va con el borrado de datos de la cadena.

### registro_agua
- `id`, `usuario_id`, `gimnasio_id`, `fecha_local`, `ml` (1–5 000).

### consentimiento
- `id`, `usuario_id`, `gimnasio_id` (cada consentimiento vale solo en su cadena, DD-13; C-06), `tipo` (`registro_nutricional | fotos_ia | compartir_entrenador | compartir_profesional | perfil_social | terminos | privacidad | autorizacion_tutor`), `version_texto`, `otorgado_en`, `retirado_en`, `ip`, `user_agent`.
- Historial inmutable: sin escritura directa; se otorga y se retira por RPC. Retirar solo completa `retirado_en`; volver a otorgar crea una fila nueva; nunca se borra. Una sola fila vigente por persona, cadena y tipo.
- Lectura: la propia persona y el superadmin (auditoría). El staff del gimnasio no los lee.

### enlace_compartido
- `id`, `usuario_id`, `gimnasio_id`, `token_hash` (solo se guarda el hash), `desde`, `hasta` (hasta 366 días, sin fechas futuras), `secciones` (`comidas`, `fotos`, `peso`, `entrenamientos`; `fotos` son las de platos), `vence_en` (7, 15 o 30 días), `revocado_en`, `ultimo_acceso_en`, `accesos`, `creado_en` (C-31).
- El titular lee sus filas (sin `token_hash`); se crean y revocan por RPC y los lee el sitio con `leer_enlace_compartido` (solo servidor). Los intentos fallidos van a `privado.intento_enlace` (hash de la IP, se purga al día).

### invitacion_profesional / acceso_profesional (C-33)
- `invitacion_profesional`: `id`, `socio_id`, `gimnasio_id`, `email`, `token_hash` (solo el hash; un solo uso), `secciones`, `historial_desde`, `puede_editar_metas`, `dias` (30, 90 o 180), `vence_en` (7 días), `enviada_en` (nulo = «sin enviar»), `cancelada_en`, `aceptada_en`. RLS forzada; el socio la ve sin `token_hash`.
- `acceso_profesional`: `id`, `socio_id`, `gimnasio_id`, `profesional_id`, `secciones` (`comidas`, `fotos`, `peso`, `entrenamientos`, `medidas`, `fotos_progreso`), `historial_desde`, `puede_editar_metas bool`, `vence_en`, `revocado_en`, `aperturas`, `ultimo_acceso_en`. Máximo 3 entre accesos vigentes e invitaciones pendientes por socio. Se corta al vencer, revocar, retirar `compartir_profesional` (definitivo), al revocar el tutor y al darse de baja. El profesional lee solo por RPC `security definer` que revalida el acceso en cada pedido.
- `notificacion` suma el tipo `meta_profesional` (`acceso_profesional_id`, `motivo`: `metas`, `deficit_habilitado`, `deficit_quitado`): avisa al socio quién cambió algo, nunca los valores.
- `deficit_habilitado_en` (timestamptz, nullable): para socios menores, momento en que este profesional habilitó el objetivo "bajar grasa" (RN-NU-08). Se pierde al revocar o vencer el acceso. Un tutor nunca puede escribir este campo.

### desafio / participacion_desafio
- `desafio`: `id`, `gimnasio_id`, `titulo`, `descripcion`, `tipo` (`cantidad_entrenamientos | volumen_ejercicio | racha`), `ejercicio_id` (solo en `volumen_ejercicio`; de peso y repeticiones, general o de la cadena), `objetivo` (días, kg o semanas), `inicio`, `fin` (de 7 a 31 días, en la fecha de la cadena), `ranking_visible bool`, `borrado_en`.
- `participacion_desafio`: `id`, `desafio_id`, `usuario_id`, `gimnasio_id`, `progreso` (lo calcula el servidor), `alias_publico` (único por desafío sin distinguir mayúsculas ni acentos; nulo sin ranking), `alias_oculto`.

### logro / logro_usuario
- `logro`: catálogo común a todas las cadenas, cargado por migración: `clave` (`primer_entrenamiento`, `sesiones_10|50|100|250`, `nuevo_record`, `racha_4|12|26`, `desafio_cumplido`), `metrica`, `umbral`, `orden`.
- `logro_usuario`: `usuario_id`, `gimnasio_id`, `logro`, `entrenamiento_id`, `obtenido_en`, `visto_en`. Solo lo lee su dueño.

### perfil_social / seguimiento_social / bloqueo_social / publicacion_social (C-46)
- `perfil_social`: `usuario_id`, `gimnasio_id`, `id` público, `alias` (único por cadena sin distinguir mayúsculas ni acentos).
- `seguimiento_social` y `bloqueo_social`: pares de socios dentro de una cadena.
- `publicacion_social`: vista fija armada por el servidor (logro: clave y fecha; entrenamiento: fecha, duración, ejercicios, series, volumen y récords).
- Las cuatro tablas no tienen permisos ni políticas: se usan solo por RPC `security definer`. Entran en la exportación y el borrado de cuenta.

### aviso / notificacion / dispositivo_push
- `aviso`: `id`, `gimnasio_id`, `titulo`, `cuerpo`, `segmento` (jsonb), `programado_para`, `enviado_en`.
- `notificacion`: `id`, `usuario_id`, `tipo`, `payload`, `leida_en`, `enviada_en`.
- `dispositivo_push`: `usuario_id`, `expo_token`, `plataforma`, `ultimo_uso`.

## Seed data inicial

- 1 plan "Demo" y 2 cadenas ficticias con marca distinta, para probar el aislamiento entre tenants:
  - "Cadena Norte" con sedes "Centro" y "Norte";
  - "Cadena Sur" con una sede.
- Usuarios de prueba por rol: superadmin; un Jefe de Administradores por cadena; admins de sede (dos en una sede y uno en otra, para probar varios por sede); un entrenador que trabaja en dos sedes; 3 socios con distintas sedes habituales (uno menor de edad); 1 profesional; y un socio con membresía en las dos cadenas. Contraseñas solo en `supabase/seed.sql` y `.env.example`, nunca reales.
- Invitaciones activas para cada gimnasio.
- Biblioteca global de ≥ 300 ejercicios (con `media_path` vacío hasta tener imágenes propias o con licencia).
- Plantillas generales: Torso/Pierna, Empuje/Tracción/Pierna, Cuerpo completo principiantes.
- Base de alimentos importada de ARGENFOODS + USDA con fuente, incluidas las comidas típicas argentinas y sus porciones caseras.
- Catálogo de logros.
- Historial de ejemplo de 8 semanas para un socio (entrenamientos, comidas, medidas), para ver gráficos y la columna "Anterior".
