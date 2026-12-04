## Context

Ver `proposal.md` (Why). Punto de partida:

- **C-15** dejó la sesión local completa en `src/offline/sesion-local.ts` (empezar, agregar, quitar, reordenar y editar ejercicios; agregar, editar, marcar y quitar series; terminar; descartar), la precarga por posición (anterior de la misma posición, si no el objetivo de la rutina), la caché de rutinas y ejercicios, y los hooks de `src/estado/offline.tsx` (`useSesionEnCurso`, `useEntrenamientoLocal`, `useAnterior`, `useCatalogoSinConexion`, `useAccionesOffline`). No hay pantallas.
- **C-13** dejó el detalle de rutina (con "Empezar rutina" deshabilitado), `ListaReordenable`, los componentes de rutina (superserie con barra de acento, `Hoja`, `Dialogo`, `OpcionMenu`) y el selector `PantallaBiblioteca` atado al borrador de rutina.
- Inicio y Entrenamiento tienen botones "Empezar" deshabilitados.
- Unidades: `preferencias.unidadPeso`, `formatearPeso` y `KG_POR_LB` en `@app/shared`.
- No están instaladas `expo-notifications` ni `expo-haptics`.

## Goals / Non-Goals

**Goals**
- Registrar una serie precargada con un toque, y cualquier serie en menos de 3 segundos con una mano.
- Que ningún cambio de la pantalla quede solo en memoria: todo pasa por la capa de C-15.
- Que el descanso suene con la app en segundo plano o cerrada.

**Non-Goals**
- Resumen, récords, título, foto y visibilidad al terminar (C-17).
- Historial y edición de entrenamientos terminados (C-18).
- Escanear el QR de una máquina (C-38).
- Peso corporal del socio: las series de peso corporal se registran igual; el volumen que depende de él es de C-17.
- Preferencia global de descanso por defecto: cada ejercicio tiene el suyo.

## Decisions

### D1. Estructura

```
src/app/sesion/
  _layout.tsx               Stack modal de pantalla completa (fuera de las pestañas)
  index.tsx                 La sesión en curso
  elegir-ejercicios.tsx     Agregar o reemplazar (reutiliza PantallaBiblioteca)
src/componentes/sesion/     EncabezadoSesion, TarjetaEjercicio, FilaSerie, CeldaValor,
                            HojaSerie, HojaEjercicio, BarraDescanso, BarraSesionEnCurso
src/estado/sesion-en-vivo.ts  hooks de la pantalla sobre useAccionesOffline + descanso
src/lib/sesion.ts           funciones puras: columnas por tipo, formato de Anterior,
                            numeración de series, lectura de valores escritos (unidad → kg)
src/lib/descanso.ts         programar y cancelar la notificación; estado persistido
```

`lib/sesion.ts` y `lib/descanso.ts` no importan React y se prueban solos.

### D2. Cómo se presenta la sesión — decidido: opción A (usuario, 2026-12-04)

Pantalla completa fuera de las pestañas; al salir (gesto atrás o "Minimizar") queda una **barra fija sobre las pestañas** con el título y el tiempo, que la vuelve a abrir. Permite mirar una rutina o el registro de comidas sin perder la sesión. Descartada: solo pantalla completa.

### D3. "Terminar" antes de C-17 — decidido: opción A (usuario, 2026-12-04)

Confirmación, se termina con el título por defecto (el de la rutina, o "Entrenamiento" + día) y se vuelve a la pestaña de origen con un aviso breve "Entrenamiento guardado" (y "se va a sincronizar cuando haya conexión" si no hay red). C-17 reemplaza ese aviso por el resumen. Descartada: un resumen mínimo que C-17 rehace.

### D4. Series sin marcar al terminar — decidido: opción C (usuario, 2026-12-04)

Se guardan como están, sin marcar: el servidor las guarda con `completada = false` y no suman volumen ni récords (ya es así en C-14 y en `packages/shared`). La confirmación de "Terminar" dice cuántas quedan sin marcar, para que el socio pueda volver y marcarlas. Una sesión sin ninguna serie marcada no se termina: se ofrece seguir o descartar (evita guardar entrenamientos vacíos por error). Descartadas: preguntar marcar o quitar, y quitarlas solas.

### D5. Descanso — decidido: opción B, con selector de tiempo (usuario, 2026-12-04)

- **Sin descanso por defecto.** Al marcar una serie arranca el descanso solo si el ejercicio tiene uno definido: el `descansoS` de la rutina, o el que el socio le pone en la sesión desde las opciones del ejercicio (`editarEjercicio`, que también permite "Sin descanso"). Un ejercicio agregado en una sesión vacía no tiene descanso.
- **Botón de descanso**: abre una hoja para elegir la duración, con opciones rápidas (0:30, 1:00, 1:30, 2:00, 3:00, 5:00) y una a medida (`m:ss`, de 0:05 a 15:00), y la arranca. Reemplaza el descanso en curso.
- **Diferencia con la KB**: RN-EN-04 dice que el descanso arranca al marcar la serie; con esta decisión arranca solo cuando el ejercicio tiene descanso. Se anota en `knowledge-base/09_decisiones_y_supuestos.md` al archivar.

Descartadas: 90 segundos o 2 minutos por defecto.

### D6. Temporizador de descanso

- Estado: `{ entrenamientoId, serieId, finEn (ISO), duracionS, notificacionId }`, persistido en AsyncStorage para que la cuenta regresiva se vea igual después de un cierre. Se descarta si el entrenamiento ya no está en curso.
- **Notificación**: `expo-notifications` con un disparador por segundos; en Android, un canal "Descanso" con importancia alta, sonido y vibración. En primer plano, el manejador la muestra igual (sonido) y además vibra con `expo-haptics`.
- **Permiso**: se pide la primera vez que arranca un descanso, no al abrir la app. Si se niega, la cuenta regresiva sigue y vibra en primer plano; un aviso único explica que en segundo plano no va a sonar.
- Marcar otra serie de un ejercicio con descanso, o elegir uno con el botón (D5), cancela la notificación anterior y programa otra; desmarcar la serie que lo inició, saltar, terminar o descartar la cancelan.
- ±15 s reprograma la notificación. Mínimo 0; máximo 15 minutos.
- La cuenta regresiva se dibuja en un componente aislado que se actualiza cada segundo, para no redibujar la tabla.

### D7. Escribir valores

- Cada celda es un campo numérico (teclado decimal; acepta coma). Al enfocarla se selecciona el contenido, así escribir reemplaza.
- El valor se guarda al salir del campo o al tocar el check (no en cada tecla), con `editarSerie`; el check primero guarda lo que haya escrito y después marca.
- Peso: se escribe en la unidad del socio y se convierte a kg con `KG_POR_LB` (RN-EN-09). Tiempo: `m:ss` o minutos. Distancia: km en `distancia_duracion` y metros en `peso_distancia`; se guarda en metros.
- Un valor inválido no se guarda: la celda vuelve al valor anterior y se marca en rojo con el motivo (mensaje de `ErrorOffline` → texto es-AR).

### D8. Opciones de serie y de ejercicio

- Tocar el número de serie abre una hoja: tipo de serie, RPE (1–10, de a 0,5), RIR (0–5+), quitar serie.
- El botón de opciones del ejercicio abre otra: nota, descanso (opciones rápidas, a medida o "Sin descanso"), reemplazar, reordenar, quitar. "Reordenar" abre una lista compacta con `ListaReordenable`.
- Quitar un ejercicio con series marcadas pide confirmación.

### D9. Agregar y reemplazar ejercicios

`PantallaBiblioteca` recibe un modo nuevo de selección para la sesión (múltiple para agregar, uno para reemplazar). Con conexión busca como siempre; si la búsqueda falla por conexión, muestra los ejercicios guardados (`ejerciciosSinConexion`) filtrados en el teléfono con la misma normalización sin acentos.

### D10. `reemplazarEjercicio` en la capa offline

Nueva operación en `sesion-local.ts` (TDD): conserva orden, superserie, descanso y nota; borra las series del ejercicio anterior (la sesión en curso nunca se mandó, así que es borrado físico) y crea la misma cantidad para el nuevo, precargadas con su anterior o vacías. Valida que el ejercicio nuevo tenga tipo.

### D11. Rutina sin conexión

`useRutina` del detalle vuelve a la rutina guardada (`rutinaSinConexion`) cuando la consulta falla por conexión, con un aviso "Sin conexión: mostrando la última versión guardada". "Empezar rutina" usa `planDeRutina` sobre el detalle que se ve.

### D12. Empezar con una sesión en curso

Todos los botones "Empezar" pasan por un mismo hook: si hay sesión en curso, abre el diálogo "Retomar / Descartar y empezar"; si no, llama a `empezar` y navega a `/sesion`. Al abrir la app no hay diálogo: alcanza con la barra (D2).

### D13. Superseries

Se muestran con la barra de acento de C-13. El descanso arranca al marcar una serie del último ejercicio del grupo (D6). La precarga y la numeración son por ejercicio.

### D14. Tests

- **Puros** (Jest): `lib/sesion.ts` (columnas por los 8 tipos, formato de Anterior, numeración con calentamiento, lectura de valores en kg y lb, tiempo y distancia) y `lib/descanso.ts` (programar, reemplazar, ±15 s, cancelar, estado persistido).
- **Capa offline**: `reemplazarEjercicio` sobre sql.js.
- **Pantallas** (RNTL), con `OfflineProvider` sobre sql.js y `expo-notifications` y `expo-haptics` mockeados:
  - empezar vacío y con rutina; con otra en curso (diálogo);
  - marcar una serie precargada con un toque guarda los valores;
  - columnas por tipo;
  - hoja de serie (tipo, RPE/RIR excluyentes, quitar);
  - reemplazar y agregar sin conexión;
  - descanso: arranca al marcar solo si el ejercicio tiene descanso, ±15 s, saltar, se cancela al desmarcar, superserie, elegir a mano y a medida;
  - terminar con series sin marcar (la confirmación las cuenta y se guardan sin marcar), sin nada marcado, sin conexión;
  - descartar con confirmación;
  - barra de sesión en curso.
- **Manual**: menos de 3 s por serie con una mano; descanso con la pantalla bloqueada; y la verificación heredada de C-15 (modo avión real, cierre forzado, vuelta de la red).

### D15. Bloqueo de pantalla — decidido por el usuario (2026-12-04, después de la prueba en el teléfono)

La sesión no mantiene la pantalla encendida: el teléfono se bloquea con el tiempo que cada persona tenga configurado. Una sesión de dos horas con la pantalla siempre prendida gasta mucha batería, y el fin del descanso igual llega como notificación (D6). Reemplaza el "pantalla encendida" de la propuesta original. `expo-keep-awake` sigue en el proyecto por el código de mostrador (C-07).

## Risks / Trade-offs

- [Expo Go limita algunas funciones de notificaciones] → Las locales programadas funcionan en Expo Go en Android; si alguna falla, se prueba en un build de desarrollo y se anota.
- [Redibujar la tabla cada segundo la vuelve lenta] → Cronómetro y descanso en componentes aislados (D6).
- [El teclado tapa la serie que se edita] → `KeyboardAvoidingView` y desplazar la fila enfocada a la vista.
- [El socio niega las notificaciones] → La cuenta regresiva y la vibración en primer plano siguen; aviso único (D6).
- [Guardar al salir del campo pierde lo escrito si la app se cierra con el campo abierto] → El check y el cambio de foco guardan; un cierre con el teclado abierto pierde solo ese número, nunca una serie marcada.

## Migration Plan

Sin cambios de base ni de servidor. Se instalan dos dependencias de Expo. Rollback: volver a deshabilitar los botones "Empezar"; la capa offline y los datos no cambian.

## UI Mockups

- Design system revision: 1
- Decision: yes — 2026-12-04 (política `system-and-mockups`; pantallas nuevas en la app)
- Mockups: `openspec/changes/c-16-mobile-sesion-en-vivo/mockups/` (`index.html`, 21 pantallas; ver `mockups/README.md`)
- Approval: approved (2026-12-04, by user)
- Preview: rendered (2026-12-04, `mockups/previews/desktop-1440-*.png` y `mobile-390-*.png`)
- Visual verify: differences (2026-12-04, solo menores; capturas en `mockups/verify/`)

### Verificación visual (2026-12-04)

En la web de Expo contra Supabase local, con la socia ficticia del seed de Cadena Norte, a 390 × 844 y 1440 × 900. Sin errores en consola.

Revisado y coincide con el mockup: Inicio con "Empezar entrenamiento"; sesión vacía (encabezado con cronómetro, botón de descanso y Terminar); elegir ejercicios en modo sesión; columnas por tipo (kg/reps, asist. kg/reps, km/tiempo); serie marcada en verde; hoja de descanso del ejercicio; barra de descanso con −15 s, +15 s y Saltar; hoja de serie (tipo y RPE/RIR con ayuda); barra de sesión en curso sobre las pestañas; "Todavía no marcaste ninguna serie"; confirmación de descartar; confirmación de terminar; aviso "Entrenamiento guardado". El entrenamiento terminado llegó a la base.

Arreglado durante la verificación:
- **Bloqueante**: al minimizar, la web mostraba "The wake lock with tag … has not activated yet" (pantalla de error). Se resolvió con D15: la sesión ya no mantiene la pantalla encendida.
- **Menor**: "Marcaste 1 series". Los textos con cantidad se reformularon ("Series marcadas: 1") porque `t` no tiene plurales.

Diferencias que quedan (menores):
- 1440 × 900: la sesión ocupa todo el ancho, como las demás pantallas de la app; el mockup de escritorio es una galería de teléfonos.
- Las celdas de asistencia muestran el número sin signo (el mockup muestra "−20").
- El estado vacío de Inicio conserva su texto ("Todavía no entrenaste esta semana"); el mockup dice "Tu primer entrenamiento".
- En la web el aviso "Las notificaciones están desactivadas" aparece siempre la primera vez, porque el navegador no da permiso de notificaciones.
- En la web la sesión no sobrevive a recargar la página: la base local es sql.js en memoria (C-15, D2).

No revisado en el navegador (cubierto por los tests de pantalla): reemplazar y reordenar, agregar sin conexión con los guardados, superserie, detalle de rutina sin conexión, descanso a medida, libras. El sonido y la vibración del descanso con el teléfono bloqueado quedan para la prueba en el teléfono (6.3).
