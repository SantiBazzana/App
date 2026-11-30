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
| Tenancy e identidad | gimnasio, plan, perfil (usuario), membresia, invitacion, asignacion_entrenador |
| Ejercicios | ejercicio, maquina, maquina_ejercicio |
| Rutinas | carpeta_rutina, rutina, ejercicio_de_rutina, asignacion_rutina |
| Entrenamiento | entrenamiento, ejercicio_de_entrenamiento, serie_registrada, record_personal, comentario |
| Cuerpo | medida_corporal, foto_progreso |
| Nutrición | meta_nutricional, alimento, porcion_alimento, receta, ingrediente_receta, comida_guardada, registro_comida, item_registro_comida, foto_comida, analisis_ia, registro_agua |
| Privacidad y compartir | consentimiento, enlace_compartido, acceso_profesional |
| Gimnasio y motivación | desafio, participacion_desafio, logro, logro_usuario, aviso, notificacion, dispositivo_push |

## ERD (resumen)

```
plan 1──* gimnasio 1──* membresia *──1 perfil(auth.users)
                │            │
                │            └─ rol: socio | entrenador | admin | profesional
                ├──* invitacion
                ├──* maquina *──* ejercicio (via maquina_ejercicio)
                ├──* ejercicio (ambito=gimnasio)
                ├──* rutina (plantillas del gimnasio / entrenador)
                ├──* desafio 1──* participacion_desafio *──1 perfil
                └──* aviso

perfil 1──* ejercicio (ambito=personal)
perfil 1──* carpeta_rutina 1──* rutina 1──* ejercicio_de_rutina *──1 ejercicio
perfil 1──* entrenamiento 1──* ejercicio_de_entrenamiento 1──* serie_registrada
                                         └──*1 ejercicio
perfil 1──* record_personal *──1 ejercicio
perfil 1──* medida_corporal / foto_progreso
perfil 1──* meta_nutricional
perfil 1──* registro_comida 1──* item_registro_comida *──1 alimento | receta
registro_comida 1──0..1 foto_comida 1──* analisis_ia
alimento 1──* porcion_alimento ; receta 1──* ingrediente_receta *──1 alimento
perfil 1──* consentimiento ; perfil 1──* enlace_compartido ; perfil 1──* acceso_profesional
```

## Entidades

### gimnasio
- `id`, `nombre`, `slug` (único), `nombre_app`, `logo_path`, `color_primario`, `color_acento`, `plan_id → plan`, `estado` (`activo | suspendido | baja`), `zona_horaria` (default `America/Argentina/Buenos_Aires`), `limite_ia_diario` (override del plan, nullable).
- Índices: `slug` único.

### plan
- `id`, `nombre`, `max_socios`, `analisis_ia_por_socio_dia`, `precio_mensual_centavos`, `moneda`, `activo`.

### perfil
Extiende `auth.users` (1:1).
- `id = auth.users.id`, `nombre`, `apellido`, `fecha_nacimiento`, `sexo` (`femenino | masculino | otro`; ver PA-08), `altura_cm`, `unidad_peso` (`kg | lb`), `tema` (`oscuro | claro`), `tamano_texto`, `es_superadmin bool`, `tutor_autorizado_en` (menores), `borrado_en`.

### membresia
- `id`, `usuario_id → perfil`, `gimnasio_id → gimnasio`, `rol` (`socio | entrenador | admin | profesional`), `estado` (`activa | baja`), `alta_en`, `baja_en`.
- Unique `(usuario_id, gimnasio_id, rol)`. Base de todas las políticas RLS.

### invitacion
- `id`, `gimnasio_id`, `codigo` (único, corto, legible), `email` (nullable), `rol` (default `socio`), `usos_max`, `usos`, `vence_en`, `creada_por`.

### asignacion_entrenador
- `id`, `gimnasio_id`, `entrenador_id → perfil`, `socio_id → perfil`, `activa`.

### ejercicio
- `id`, `ambito` (`global | gimnasio | personal`), `gimnasio_id` (si ámbito gimnasio), `usuario_id` (si personal), `nombre`, `equipamiento` (enum, ver RN-EJ-02), `musculo_primario` (enum), `musculos_secundarios` (enum[]), `tipo` (enum de 8 tipos, RN-EJ-03), `instrucciones`, `errores_comunes`, `media_path`, `duplicado_de → ejercicio`, `borrado_en`.
- Check: coherencia entre `ambito` y `gimnasio_id`/`usuario_id`.
- Índices: trigram sobre `nombre` (búsqueda), `(equipamiento, musculo_primario)`.

### maquina / maquina_ejercicio
- `maquina`: `id`, `gimnasio_id`, `nombre`, `foto_path`, `ubicacion`, `codigo_qr` (único).
- `maquina_ejercicio`: `(maquina_id, ejercicio_id)`.

### carpeta_rutina
- `id`, `usuario_id`, `nombre`, `orden`.

### rutina
- `id`, `propietario` (`socio | entrenador | gimnasio | plataforma`), `usuario_id` / `gimnasio_id`, `carpeta_id` (nullable), `nombre`, `notas`, `es_plantilla bool`, `origen_rutina_id` (copia de plantilla), `orden`, `borrado_en`.

### ejercicio_de_rutina
- `id`, `rutina_id`, `ejercicio_id`, `orden`, `grupo_superserie` (int nullable; mismo valor = superserie/circuito), `series_objetivo`, `peso_objetivo_kg`, `reps_objetivo` (o rango `reps_min`/`reps_max`), `duracion_objetivo_s`, `distancia_objetivo_m`, `descanso_s`, `notas`.

### asignacion_rutina
- `id`, `rutina_id`, `entrenador_id`, `socio_id`, `asignada_en`, `activa`.

### entrenamiento
- `id` (UUID del cliente), `usuario_id`, `gimnasio_id` (contexto, para métricas agregadas), `rutina_id` (nullable = entreno vacío), `titulo`, `inicio`, `fin`, `duracion_s`, `volumen_kg` (calculado), `series_total`, `foto_path`, `visible_entrenador bool` (default false), `notas`, `version` (sync), `borrado_en`.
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

### medida_corporal
- `id`, `usuario_id`, `fecha`, `peso_kg`, `grasa_pct`, `cintura_cm`, `cadera_cm`, `brazo_cm`, `pierna_cm`, `nota`.

### foto_progreso
- `id`, `usuario_id`, `fecha`, `storage_path`, `nota`. Bucket privado.

### meta_nutricional
- `id`, `usuario_id`, `vigente_desde`, `tipo_dia` (`entreno | descanso | todos`), `kcal`, `proteinas_g`, `carbohidratos_g`, `grasas_g`, `agua_ml`, `origen` (`calculada | manual | profesional`), `editada_por`, `parametros` (jsonb: sexo, edad, altura, peso, actividad, objetivo).

### alimento
- `id`, `ambito` (`global | personal`), `usuario_id`, `nombre`, `marca`, `categoria` (enum), `kcal_100g`, `proteinas_100g`, `carbohidratos_100g`, `grasas_100g`, `fibra_100g`, `azucares_100g`, `sodio_mg_100g`, `fuente` (`argenfoods | usda | open_food_facts | usuario | plataforma`), `fuente_ref` (id en la fuente), `codigo_barras`, `verificado bool`.
- Índices: trigram + `unaccent` sobre `nombre`, `codigo_barras`.

### porcion_alimento
- `id`, `alimento_id`, `nombre` (`unidad | rodaja | cucharada | taza | plato | presa | ...`), `gramos`.

### receta / ingrediente_receta
- `receta`: `id`, `usuario_id`, `nombre`, `porciones`, totales calculados por porción.
- `ingrediente_receta`: `receta_id`, `alimento_id`, `gramos`.

### comida_guardada
- `id`, `usuario_id`, `nombre`, `items` (jsonb con alimento/receta + gramos).

### registro_comida
- `id`, `usuario_id`, `fecha_local` (date), `momento` (`desayuno | almuerzo | merienda | cena | colacion` o personalizado), `hora`, `nota`, `carga_rapida_kcal` (nullable, para la carga rápida sin detalle), `borrado_en`.

### item_registro_comida
- `id`, `registro_id`, `alimento_id` o `receta_id`, `gramos`, `porcion_id` (nullable), `cantidad_porciones`, snapshot de `kcal`, `proteinas_g`, `carbohidratos_g`, `grasas_g` (se congela al guardar para que el historial no cambie si se corrige el alimento), `origen` (`manual | ia | rapida | copia`), `confianza_ia` (nullable).

### foto_comida / analisis_ia
- `foto_comida`: `id`, `usuario_id`, `registro_id`, `storage_path`, `tomada_en`.
- `analisis_ia`: `id`, `foto_id`, `estado` (`pendiente | ok | error | reintentando`), `modelo`, `respuesta_json`, `intentos`, `costo_estimado`, `creado_en`. Sirve para cuota diaria, auditoría y reintentos.

### registro_agua
- `id`, `usuario_id`, `fecha_local`, `ml`.

### consentimiento
- `id`, `usuario_id`, `tipo` (`registro_nutricional | fotos_ia | compartir_entrenador | compartir_profesional | terminos | privacidad | autorizacion_tutor`), `version_texto`, `otorgado_en`, `retirado_en`, `ip`, `user_agent`.
- Historial inmutable: retirar crea un registro o completa `retirado_en`; nunca se borra.

### enlace_compartido
- `id`, `usuario_id`, `token_hash` (solo se guarda el hash), `alcance` (jsonb: secciones y rango de fechas), `vence_en` (7, 15 o 30 días), `revocado_en`, `ultimo_acceso_en`, `accesos`.

### acceso_profesional
- `id`, `socio_id`, `profesional_id`, `alcance` (jsonb), `puede_editar_metas bool`, `vence_en`, `revocado_en`.
- `deficit_habilitado_en` (timestamptz, nullable): para socios menores, momento en que este profesional habilitó el objetivo "bajar grasa" (RN-NU-08). Se pierde al revocar o vencer el acceso. Un tutor nunca puede escribir este campo.

### desafio / participacion_desafio
- `desafio`: `id`, `gimnasio_id`, `titulo`, `tipo` (`cantidad_entrenamientos | volumen_ejercicio | racha`), `ejercicio_id`, `objetivo`, `inicio`, `fin`, `ranking_visible bool`.
- `participacion_desafio`: `desafio_id`, `usuario_id`, `progreso`, `alias_publico`.

### logro / logro_usuario
- `logro`: catálogo (`primer_entrenamiento`, `sesiones_50`, `nuevo_record`, ...).
- `logro_usuario`: `usuario_id`, `logro_id`, `obtenido_en`.

### aviso / notificacion / dispositivo_push
- `aviso`: `id`, `gimnasio_id`, `titulo`, `cuerpo`, `segmento` (jsonb), `programado_para`, `enviado_en`.
- `notificacion`: `id`, `usuario_id`, `tipo`, `payload`, `leida_en`, `enviada_en`.
- `dispositivo_push`: `usuario_id`, `expo_token`, `plataforma`, `ultimo_uso`.

## Seed data inicial

- 1 plan "Demo" y 2 gimnasios ficticios ("Gimnasio Norte", "Gimnasio Sur") con marca distinta, para probar el aislamiento entre tenants.
- Usuarios de prueba por rol: superadmin, admin de cada gimnasio, 1 entrenador, 3 socios (uno menor de edad), 1 profesional. Contraseñas solo en `supabase/seed.sql` / `.env.example`, nunca reales.
- Invitaciones activas para cada gimnasio.
- Biblioteca global de ≥ 300 ejercicios (con `media_path` vacío hasta tener imágenes propias o con licencia).
- Plantillas generales: Torso/Pierna, Empuje/Tracción/Pierna, Cuerpo completo principiantes.
- Base de alimentos importada de ARGENFOODS + USDA con fuente, incluidas las comidas típicas argentinas y sus porciones caseras.
- Catálogo de logros.
- Historial de ejemplo de 8 semanas para un socio (entrenamientos, comidas, medidas), para ver gráficos y la columna "Anterior".
