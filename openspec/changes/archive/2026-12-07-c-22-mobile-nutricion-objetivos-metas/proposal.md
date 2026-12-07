## Why

La pestaña Nutrición ya pide el consentimiento (C-06) y la base ya guarda metas con el déficit bloqueado para menores (C-20). El cálculo de Mifflin-St Jeor y el reparto de macros también existen en `packages/shared` (C-03). Pero el botón "Configurar mis objetivos" sigue deshabilitado: el socio no tiene cómo cargar sus datos, ver sus metas ni ajustarlas.

US-050 pide un cuestionario inicial, la edición manual y metas distintas para días de entrenamiento y de descanso. Es el paso que sigue en la rama de nutrición del camino crítico (C-20 → C-22 → C-23): el diario de comidas de C-23 necesita una meta contra la cual medir.

## What Changes

- **Cuestionario inicial** en la app, que se abre desde "Configurar mis objetivos":
  - pide sexo, fecha de nacimiento, altura, peso, nivel de actividad y objetivo;
  - completa de antemano lo que ya está en el perfil de la cadena (sexo, fecha de nacimiento, altura);
  - el peso se ingresa en la unidad que eligió el socio (kg o lb) y se guarda en kg.
- **Resultado editable**:
  - muestra kcal, proteínas, carbohidratos y grasas calculados con `calcularMetas` de `@app/shared` (RN-NU-01, RN-NU-02);
  - el socio puede corregirlos a mano y cargar una meta de agua opcional (RN-NU-03);
  - si la suma de los macros se aleja de las kcal, la app avisa, pero no lo impide.
- **Metas por tipo de día**: con un interruptor, el socio define metas distintas para días de entrenamiento y de descanso. Un día cuenta como "de entrenamiento" si tiene al menos un entrenamiento registrado (RN-NU-03).
- **Menores de edad**:
  - "Bajar grasa" aparece deshabilitado, con el motivo: solo lo puede habilitar un profesional de la salud (RN-NU-08). La autorización del tutor no alcanza.
  - Sin fecha de nacimiento en el perfil, el cuestionario la pide antes de ofrecer los objetivos.
- **Metas de hoy en Nutrición**: con metas guardadas, la pestaña muestra la meta del día (de entreno o de descanso) y lleva a "Editar metas".
- **Guardado de la configuración completa**:
  - una función de la base guarda en una sola transacción las metas del día (una "para todos los días", o el par entreno/descanso) y los datos de perfil del cuestionario;
  - lo que se guarda el mismo día reemplaza lo anterior;
  - lo de días anteriores queda como historial.
- **Aviso de valores orientativos**: los ajustes por objetivo y el reparto de macros son valores por defecto que falta validar con un nutricionista (PA-07, SU-10, SU-11).
- **Sin conexión** (Fase 1): la nutrición solo funciona con conexión. El cálculo se hace en el teléfono, pero guardar pide conexión y avisa si no la hay.

## Capabilities

### New Capabilities
- `objetivos-nutricionales-en-la-app`: lo que el socio hace en la app con sus objetivos:
  - el cuestionario inicial, con los datos que se toman del perfil;
  - el resultado editable y las metas por tipo de día;
  - el objetivo "bajar grasa" para menores;
  - las metas de hoy en la pestaña Nutrición;
  - el guardado y el aviso de valores orientativos.

### Modified Capabilities
- `metas-nutricionales`: suma tres requisitos:
  - cómo se elige la meta vigente de un día (fecha y tipo de día);
  - cómo se calculan las kcal que suman los macros, para el aviso de diferencia;
  - el guardado atómico de la configuración completa del día, que reemplaza lo guardado ese mismo día.

## Impact

- **Móvil** (`apps/mobile`):
  - rutas nuevas para el cuestionario y la edición de metas;
  - cambios en `(tabs)/nutricion.tsx` y en `i18n/es-AR.ts`;
  - módulo de datos `estado/metas.ts` con TanStack Query.
  - El "día de entrenamiento" de hoy se lee de los entrenamientos del teléfono (SQLite de C-15), que incluyen los pendientes de sincronizar.
- **Shared** (`packages/shared/src/nutricion/`), con tests escritos antes:
  - `metaDelDia`, para elegir la meta vigente;
  - `kcalDeMacros`, para el aviso de diferencia;
  - esquemas Zod del cuestionario y de la edición.
  - Se reutilizan `calcularMetas`, `calcularEdad` y la conversión de unidades.
- **Base de datos**:
  - una migración con la función `guardar_metas_nutricionales` (`security invoker`, pasa por el RLS de C-20) y su `grant execute`;
  - tests pgTAP: reemplazo en el mismo día, historial de días anteriores, menor con "bajar grasa", otra cadena, sin consentimiento y campos reservados del perfil;
  - sin tablas nuevas.
- **Governance**: ALTO (datos de salud del socio y protección de menores). No se escribe código sin revisión del diseño.
- **Diseño**: es un change visual. Requiere un mockup aprobado (design-system rev. 1) antes de apply.
