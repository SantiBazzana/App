## Context

Ver `proposal.md` (Why). Punto de partida:

- **C-16**:
  - `src/app/sesion/index.tsx` termina con `acciones.terminar(sesion.id, {})` y vuelve a la pestaña de origen con un aviso de guardado.
  - Los componentes de sesión (`Dialogo`, `Hoja`, `BarraSesionEnCurso`) y `expo-haptics` ya están.
- **C-15**:
  - `sesion-local.terminar(ctx, id, { titulo?, notas?, visibleEntrenador? })` y `editarEntrenamiento(ctx, id, cambios)` escriben en SQLite y encolan el cambio.
  - `foto.adjuntarFoto` / `quitarFoto` copian a la carpeta de la app y suben en diferido.
  - El sincronizador guarda los `recordsNuevos` que devuelve el servidor en `records_nuevos`, y `lectura.ts` los expone en `EntrenamientoLocal.recordsNuevos`.
  - La caché de catálogo (`cache_catalogo.datos`, JSON validado con Zod) guarda solo `musculoPrimario`.
- **C-14**:
  - El servidor recalcula volumen, kilos efectivos y récords (RN-PR-02) y es la fuente de verdad.
  - `entrenamiento.visible_entrenador` existe (default `false`).
  - El entrenador ve un entrenamiento solo si es visible y el consentimiento está vigente: el RLS ya hace cumplir IN-02.
- **Shared** (C-04): `serieCuenta`, `volumenEntrenamiento` (informa las series excluidas por falta de peso corporal) y `distribucionMuscular` (secundario 0,5).
- **Preferencias**: `PreferenciasProvider` lee y escribe `perfil_cadena` (`unidad_peso`, `tema`, `tamano_texto`) con caché en AsyncStorage por socio y cadena.
- **Consentimientos**: `ConsentimientosProvider` los trae del servidor y los guarda en AsyncStorage, así que se conocen sin conexión.
- **Peso corporal**: no hay dónde registrarlo hasta C-34 (medidas). Las series con peso corporal no suman volumen.
- `expo-image-picker` y `expo-camera` ya están instaladas.

## Goals / Non-Goals

**Goals**
- Que el socio vea lo que logró en el mismo segundo en que termina, con o sin conexión.
- No calcular dos veces: las métricas salen de `packages/shared` y los récords, del servidor.
- Que la visibilidad nunca quede "visible" por error sin consentimiento. La protección real es el RLS, pero la app no debe sugerir lo contrario.

**Non-Goals**
- Historial y edición posterior de entrenamientos terminados (C-18). Desde el resumen se edita el entrenamiento recién terminado y nada más.
- Registrar el peso corporal (C-34).
- Ver los entrenamientos compartidos desde el panel del entrenador (C-4x).
- Compartir el resumen hacia afuera (C-31 a C-33).

## Decisions

### D1. Estructura

```
src/app/sesion/
  resumen.tsx                 Pantalla de resumen (misma pila modal de la sesión), param: id
src/componentes/resumen/      MetricasResumen, ListaRecords, MusculosTrabajados,
                              SelectorFoto, ControlVisibilidad, Celebracion
src/estado/resumen.ts         useResumen(id): entrenamiento local + catálogo + preferencias
                              + consentimiento → modelo de vista; acciones de edición
src/lib/resumen.ts            modelo de vista puro (orden de músculos, textos, unidad)
packages/shared/src/entrenamiento/resumen.ts
                              resumenDeEntrenamiento(): duración, volumen, series que
                              cuentan, series excluidas por peso corporal, distribución
```

`resumenDeEntrenamiento` compone las funciones existentes y no agrega fórmulas, así que no entra en la paridad SQL de C-14. Va con tests en Vitest.

### D2. Flujo al terminar — decidido: A (usuario, 2026-12-04)

- **Opción A (recomendada): confirmar → guardar → resumen editable.**
  - Se mantiene el diálogo de C-16.
  - Al confirmar, `terminar()` guarda con la visibilidad inicial (D4) y la app hace `router.replace("/sesion/resumen?id=…")`.
  - En el resumen, título, foto y visibilidad se editan con `editarEntrenamiento` / `adjuntarFoto` y se guardan al instante.
  - "Listo" solo cierra.
  - A favor: nada se pierde si la app se cierra en el resumen, el sincronizador manda en seguida (y así llegan los récords) y el cambio en C-16 es mínimo.
- **Opción B: pantalla de guardado antes de terminar.**
  - Título, foto y visibilidad se completan antes de guardar.
  - El entrenamiento queda en curso hasta tocar "Guardar".
  - En contra: retrasa la sincronización y, por lo tanto, los récords; y suma un estado intermedio ("terminando") que la capa de C-15 no tiene.

Las specs están escritas para la opción A.

### D3. Récords nuevos — decidido: A (usuario, 2026-12-04)

- **Opción A (recomendada): solo los confirmados por el servidor.**
  - El resumen lee `recordsNuevos` del entrenamiento local, que se llena cuando sincroniza.
  - Con conexión llegan en uno o dos segundos. El resumen escucha el estado de sincronización (`useEstadoSincronizacion`) y vuelve a leer el entrenamiento.
  - Sin conexión, el resumen muestra "Los récords se calculan al sincronizar".
  - La celebración se dispara una vez por entrenamiento: la primera vez que el resumen ve récords.
- **Opción B: celebración provisoria en el teléfono.**
  - Se suma una caché local de mejores marcas por ejercicio y tipo de récord, que se baja del servidor y se actualiza al sincronizar.
  - Con ella, `recordsDeSerie` decide al instante, también sin conexión; el servidor confirma después.
  - En contra: una caché nueva para invalidar; puede celebrar un récord que el servidor después no confirma (por ejemplo, si otro dispositivo ya había sincronizado uno mejor); y es más trabajo.

Las specs están escritas para la opción A.

### D4. Visibilidad inicial

`visibleInicial = consentimientoVigente("compartir_entrenador") && preferencias.entrenosVisibles`.

- Se calcula al confirmar "Terminar" con los consentimientos y las preferencias en caché, así que funciona sin conexión.
- Si no se conoce el consentimiento (caché vacía), el entrenamiento queda privado.
- Si el socio retira el consentimiento, la preferencia sigue guardada pero no tiene efecto: no se borra, para que vuelva a valer si lo otorga de nuevo.
- En el resumen, el control está deshabilitado sin consentimiento y ofrece ir a `privacidad`.

### D5. Preferencia en `perfil_cadena`

Migración `supabase/migrations/20261211120000_visibilidad_por_defecto.sql`:

```sql
alter table public.perfil_cadena
  add column entrenos_visibles_entrenador boolean not null default false;
grant update (entrenos_visibles_entrenador) on public.perfil_cadena to authenticated;
```

- No hace falta una política nueva: las de `perfil_cadena` ya limitan la lectura y la escritura al propio socio en su cadena.
- Test pgTAP `supabase/tests/290_visibilidad_por_defecto.test.sql`:
  - el socio cambia la suya;
  - otro socio de la misma cadena no la ve ni la cambia;
  - el socio de otra cadena no la ve;
  - un admin o entrenador no la cambia;
  - el default es `false`.
- La app la agrega a `PreferenciasProvider` (lectura, caché y escritura diferida igual que el tema).
- Decidido (usuario, 2026-12-04): se muestra en Perfil → Privacidad, debajo del consentimiento "compartir con el entrenador", deshabilitada sin consentimiento.

### D6. Músculos secundarios en la caché

- Se agrega `musculosSecundarios: z.array(musculoSchema).default([])` al esquema de la caché.
- Como `datos` es JSON, no hace falta migrar SQLite. Un ejercicio guardado antes de este cambio se lee con `[]` y se completa en la próxima carga con conexión (escenario de la spec).
- `guardarEjercicios` pasa a copiar el campo.

### D7. Peso corporal

`volumenEntrenamiento` ya informa las series excluidas por falta de peso corporal. El resumen muestra una nota ("Las series con peso corporal no suman volumen hasta que registres tu peso"). C-34 la saca cuando exista el registro.

### D8. Celebración

- La animación usa `Animated` de React Native (un `spring` de opacidad y escala) y un toque de `expo-haptics` (`notificationAsync(Success)`). En apply se eligió `Animated` en vez de Reanimated: alcanza para una entrada breve y se prueba en jest sin mocks extra.
- Con `AccessibilityInfo.isReduceMotionEnabled()`, la animación se reemplaza por un cambio de opacidad.
- Para no celebrar dos veces el mismo entrenamiento, se guarda en memoria el último id celebrado. Si el socio reabre el resumen desde el historial (C-18), no se celebra.

### D9. Salida

- "Listo" vuelve a la pestaña de origen con la misma lógica de C-16.
- El gesto atrás o el botón atrás de Android hacen lo mismo que "Listo".
- Como todo se guarda al instante (D2-A), no hay "descartar cambios".

## Risks / Trade-offs

- [El servidor tarda o falla al sincronizar y el socio sale del resumen sin ver los récords] → Los récords quedan guardados con el entrenamiento y se verán en el historial (C-18). En F1 no se notifica fuera de la app.
- [Caché de consentimiento vieja: retiró el consentimiento en otro dispositivo y acá todavía figura vigente] → El RLS del servidor no le muestra el entrenamiento al entrenador sin consentimiento vigente. A lo sumo, la app muestra "visible" de más hasta la próxima carga.
- [El catálogo no tiene un ejercicio de la sesión (por ejemplo, uno personalizado creado sin conexión)] → Se muestra el músculo que quedó en la sesión, y si no hay ninguno, el ejercicio no suma a músculos trabajados.
- [Fotos grandes] → La comprime la capa sin conexión de C-15 (`archivos.guardar`, con `expo-image-manipulator`) al copiarla a la carpeta de la app. Por eso el selector pide `quality: 1`: comprimir dos veces solo pierde calidad (desvío de apply respecto de `quality: 0.7`).

## Migration Plan

1. Migración y test pgTAP (`supabase db reset` + `supabase test db`). Es aditiva y con default, así que no rompe a clientes anteriores.
2. Regenerar los tipos de `packages/shared` (`database.types.ts`).
3. Si hay que volver atrás: una migración que borra la columna. Los entrenamientos no cambian.

## Open Questions

- El texto exacto de la celebración y de la nota de peso corporal se ajusta con el mockup.

## UI Mockups

- Design system revision: 1
- Decision: yes — 2026-12-04 (política `system-and-mockups`; pantalla nueva en la app y opción nueva en Privacidad)
- Mockups: `openspec/changes/c-17-sesion-resumen-records-visibilidad/mockups/` (`index.html`; ver `mockups/README.md`)
- Approval: approved (2026-12-04, by user)
- Preview: rendered (2026-12-04, `mockups/previews/desktop-1440-*.png` y `mobile-390-*.png`)
- Visual verify: differences (2026-12-04) — Expo web contra la Supabase local, socio ficticio del seed; capturas en `mockups/verify/`.
  - Pantallas revisadas: resumen con conexión y récords confirmados por el servidor (390x844 arriba y abajo, 1440x900) y Perfil → Privacidad, sección "Tus entrenamientos" (390x844).
  - Pantallas no revisadas en navegador: resumen sin conexión, hoja de foto, foto pendiente, visibilidad sin consentimiento y reducir movimiento. Las cubren los tests RNTL y quedan para la prueba en el iPhone (tarea 7.3).
  - Corregido durante verify: el lápiz del título quedaba fuera de la pantalla en web (faltaba `minWidth: 0` en el campo) y el resumen de un entrenamiento que ya no está en el teléfono quedaba cargando para siempre (ahora vuelve al inicio, con test).
  - Menor: el mockup 3 muestra el contador "14 / 80"; la implementación usa 120, el máximo del entrenamiento (`MAX_TITULO_ENTRENAMIENTO`).
  - Menor: un título largo se corta en una línea dentro del campo; el mockup solo muestra títulos cortos.
  - Menor: a 1440 px la pantalla ocupa todo el ancho (como el resto de la app móvil en web); el mockup la muestra dentro de un teléfono. La web no es un destino de la app de socio.
