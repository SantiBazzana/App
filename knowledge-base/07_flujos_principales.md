# Flujos Principales

## Flujo 1: Alta por invitación

**Disparador**: el socio recibe un código, un enlace o un QR del gimnasio (individual por email, de un uso, de varios usos o el código de mostrador que abre un admin en la recepción).
**Actor**: socio.

**Pasos** (actualizado en C-07, 2026-12-01):
1. El socio abre la app de su gimnasio (DD-13) o el enlace `/invitacion/[codigo]` (página pública con los pasos para sumarse; no revela si el código existe).
2. Escribe el código o escanea el QR con el botón que está al lado del campo. Si todavía no tiene cuenta, la app guarda el código y lo lleva a registrarse (C-05).
3. Con sesión, la app llama a la RPC `canjear_invitacion(codigo, slug de la cadena de la app)`. Si el gimnasio lo invitó por email, al entrar la app llama a `canjear_invitaciones_por_email` y no hace falta escribir nada.
4. La RPC bloquea la invitación, valida que exista, no esté revocada, vencida ni agotada, que sea de la cadena de la app y, si tiene email, que sea el de la cuenta verificada; crea o reactiva la `membresia` con el rol de la invitación, suma la sede (origen `invitacion` para socios) y descuenta un uso, todo en una transacción.
5. La app renueva la sesión (claims) y recarga la membresía; las guardas la llevan a las pestañas con la marca del gimnasio.
6. Onboarding: términos, privacidad y consentimientos separados (US-003, C-06).

```
Socio → App → (registro, C-05) → RPC canjear_invitacion → DB (membresia, membresia_sede, usos)
                                                        ← OK | YA_ERA_MIEMBRO | error
App → refresh de la sesión → recarga la membresía → pestañas → onboarding (C-06)
```

**Casos de error**:
- Código inexistente, revocado, de otro gimnasio o atado al email de otra cuenta → "No encontramos ese código" (no se revela el motivo).
- Vencido o sin usos → mensaje claro para pedir uno nuevo.
- El usuario ya es socio de ese gimnasio → se ignora y se entra; si estaba dado de baja, se reactiva.
- Más de 10 canjes fallidos en 15 minutos → "Demasiados intentos" (límite por usuario).
- Gimnasio suspendido → no se suman socios nuevos.

**Código de mostrador** (D9 de C-07): el Jefe de Administradores o un admin de sede abre desde Perfil un código de socio para una sede, con usos ilimitados, que se muestra como QR. Se anula al cerrar la pantalla y vence solo a los 15 minutos si la app se cierra de golpe.

## Flujo 2: Sesión de entrenamiento en vivo offline-first

**Disparador**: el socio toca "Empezar" en una rutina o "Empezar entrenamiento vacío".
**Actor**: socio.

**Pasos**:
1. La app crea `entrenamiento` con UUID local en SQLite (estado `en_curso`).
2. Para cada ejercicio carga desde la caché local la última sesión que lo incluyó → columna "Anterior" y valores precargados. La caché se actualiza al abrir la app con conexión.
3. Cada cambio (marcar serie, editar kg/reps, agregar ejercicio) se escribe en SQLite en el momento y se encola en la `outbox`.
4. Marcar serie → temporizador de descanso + notificación local programada (para que suene en segundo plano).
5. "Terminar" → se calculan volumen, récords y músculos (en el cliente, con la lógica de `packages/shared`), se muestra el resumen y el socio pone título, foto y visibilidad.
6. El sincronizador procesa la outbox cuando hay red: llama a la RPC `sync_entrenamiento` con el entrenamiento completo (upsert idempotente por UUID + `version`).
7. El servidor recalcula los récords de forma autoritativa y devuelve el estado; el cliente marca como sincronizado.
8. La foto se sube aparte al Storage cuando hay conexión.

**Casos de error**:
- Se cierra o crashea la app → al abrirla se detecta la sesión `en_curso` y se ofrece retomarla.
- Falla la sync → reintento con backoff; la sesión sigue visible como "pendiente de sincronizar".
- Conflicto (misma sesión editada en dos dispositivos) → gana la `version` más alta; las series se fusionan por UUID (supuesto SU-04).
- "Descartar" → se borra local y nunca se sincroniza.

## Flujo 3: Registro manual de una comida

1. El socio elige el día y la comida → "Agregar".
2. Busca en la base (búsqueda con trigram y `unaccent`), o elige de recientes, favoritos o comidas guardadas.
3. Elige porción casera o gramos → vista previa de kcal y macros.
4. Al guardar se crea `registro_comida` (si no existía) + `item_registro_comida` con snapshot de valores.
5. Se actualizan los totales del día y las barras contra la meta del tipo de día (entreno o descanso).

**Casos de error**: sin consentimiento `registro_nutricional` → no se puede usar el módulo y se ofrece otorgarlo.

## Flujo 4: Foto del plato con IA [F2]

```
App ──(comprime ≤1024px)──► Storage privado (foto_comida)
App ──► EF analizar-foto(foto_id)
          ├─ verifica consentimiento fotos_ia y cuota diaria (analisis_ia)
          ├─ foto del bucket (clave de servicio, JPEG ≤ 1024 px) → modelo de visión con prompt + esquema JSON
          ├─ valida JSON; por cada ítem busca coincidencia en alimento
          │     (match → valores de la base; sin match → valores del modelo, marcado)
          └─ devuelve lista + preguntas por lo invisible
App ◄── lista editable + aviso de estimación
Socio edita / confirma ──► se crean items con origen=ia
```

**Casos de error**:
- Cuota agotada → mensaje y acceso directo a carga manual.
- Error o timeout del modelo → `analisis_ia.estado = reintentando`, reintento con backoff (máx. 3) y push cuando esté listo; el socio puede cargar a mano mientras tanto.
- JSON inválido → se reintenta una vez con un prompt de corrección; si vuelve a fallar, error.
- Foto sin comida → "No detectamos alimentos" + carga manual.

## Flujo 5: Compartir con un profesional [F2]

1. El socio elige el rango de fechas y las secciones (comidas, fotos, peso, entrenamientos).
2. Opción PDF (C-32): la Edge Function `generar-informe` arma el PDF con las fotos adentro y lo devuelve en la respuesta, sin guardar copia en el servidor; la app lo deja en la caché, abre la hoja de compartir y lo borra. Rango de hasta 92 días, hasta 60 fotos (y 20 MB de fotos) y 5 informes por hora. Sin `registro_nutricional` vigente no lleva comidas, agua ni fotos.
3. Opción enlace: RPC `crear_enlace_compartido` → token aleatorio (se guarda solo el hash) con vencimiento de 7, 15 o 30 días. El socio lo comparte por WhatsApp o email desde su teléfono.
4. El profesional abre `/compartido/[token]` → Next.js valida en el servidor hash, vencimiento y revocación y renderiza solo el alcance concedido, con los datos actuales dentro del rango. Las fotos de platos van con URL firmada de 10 minutos. Más de 30 intentos fallidos en 10 minutos desde una IP se frenan.
5. El socio puede revocar el enlace en cualquier momento → el acceso se corta en la siguiente solicitud. También se corta al vencer, al retirar `compartir_profesional`, si el tutor revoca y al darse de baja.
6. Opción invitar (C-33): el socio carga el email del profesional, elige secciones, desde cuándo ve y cuántos días (30, 90 o 180) y si puede editar metas. La web crea una identidad mínima sin contraseña y manda el mail con un enlace de un solo uso (7 días); si el mail falla queda «sin enviar» y se reenvía.
7. El profesional abre el enlace, ingresa con el código de 6 dígitos que le llega por email (sin contraseña) y acepta: se crea `acceso_profesional` + membresía `profesional`. En `/profesional` ve el diario online solo con lo compartido (sin notas ni hora) y, si tiene `puede_editar_metas`, ajusta las metas (origen `profesional`) o habilita «bajar grasa» a un menor.
8. Cada cambio de metas o de la habilitación le llega al socio por bandeja y push. Si el menor pierde la habilitación, sus metas quedan como historial y la app le pide elegir otro objetivo.
### Con el nutricionista de la cadena (C-55)

1. El Jefe o un admin de sede lo suma en Equipo.
2. El socio entra a Nutrición, toca «Elegí tu nutricionista», ve qué va a compartir y acepta.
3. El nutricionista abre la ficha desde Nutrición en el panel, arma la dieta por día y momento, la guarda como borrador y la publica.
4. El socio recibe un aviso y la ve en la app, también sin conexión.
5. Con un toque, el socio carga una comida de la dieta en el diario de hoy (con conexión; se puede deshacer). En la ficha se ve como «De la dieta» (C-55b).
6. Si quiere, le comparte además fotos, peso, medidas o fotos de progreso; si es menor, el nutricionista puede habilitarle «bajar grasa».
7. Si deja de compartir, el nutricionista pierde el acceso en la consulta siguiente.

## Flujo 6: Socios en riesgo y métricas [F3]

1. Al abrir el panel, la base calcula en el momento los socios en riesgo (`privado.socios_en_riesgo`, RN-GI-01). No hay tarea diaria.
2. El panel del admin muestra la lista con la fecha del último entrenamiento (sin datos de nutrición) y las métricas agregadas.
3. El admin puede mandar un aviso o push a ese segmento (C-43, reutiliza el mismo cálculo).

## Flujo 7: Retiro de consentimiento y borrado de cuenta

1. El socio retira, por ejemplo, `compartir_entrenador` → se completa `retirado_en`.
2. Las políticas RLS del entrenador consultan consentimientos vigentes → el acceso se corta en la siguiente consulta.
3. Borrado de cuenta (C-25): la Edge Function `borrar-mi-cuenta` verifica la sesión, el reingreso de los últimos 10 minutos y la palabra "BORRAR", rechaza al personal de la cadena, borra las fotos de `fotos-entreno`, llama a `borrar_datos_titular` (todo lo del titular en esa cadena, en una transacción) y, si no le quedan otras cadenas, borra el usuario de Auth. No quedan copias anonimizadas (PA-15 resuelta). Repetir el pedido completa lo que haya quedado a medias.

### Baja y borrado de una cadena cliente (C-54)

1. La superadministradora da de baja la cadena → solo lectura, `baja_en` y aviso `fin_de_servicio` a los socios (no se puede apagar).
2. Durante 30 días el socio entra, ve la fecha de fin y exporta sus datos; la superadministradora genera el ZIP del gimnasio (`exportar-cadena`, enlace de 24 horas) y puede reactivar.
3. Vencido el plazo, «Borrar definitivamente» con el identificador → `borrar-cadena` avanza por tandas (archivos → personas → cadena → cuentas). Si se corta, «Continuar» sigue desde donde quedó.
4. La app de la cadena borrada muestra que el servicio finalizó.

## Flujo 8: Resumen semanal [F3]

1. pg_cron los lunes a las 9 (hora del gimnasio) calcula, por socio: entrenamientos, volumen, promedio de kcal y proteínas contra la meta.
2. Crea la `notificacion` y la Edge Function `enviar-push` la entrega según las preferencias del socio.
