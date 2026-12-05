# Proposal

## Why

La rama de nutrición (C-21 a C-24) necesita dónde guardar metas, alimentos, recetas, comidas y agua. Son datos sensibles de salud (RN-PV-01, Ley 25.326): solo los ve su titular, en la cadena de la app (DD-13), y solo mientras tenga vigente el consentimiento `registro_nutricional`. El admin del gimnasio y el superadmin nunca los leen (RN-GI-04). C-20 crea el modelo, sus permisos y las reglas que tienen que valer en la base y no solo en la interfaz (RN-PV-05).

## What Changes

- **Metas nutricionales** por socio y cadena: vigencia desde una fecha, tipo de día (entreno, descanso, todos), kcal, proteínas, carbohidratos, grasas y agua, origen (calculada, manual, profesional) y los parámetros con que se calcularon. El objetivo pasa a ser una columna, para que la base pueda **rechazar "bajar grasa" para un menor** (RN-NU-08). En F1 no hay ninguna habilitación posible: la del profesional llega con C-33.
- **Alimentos** en dos ámbitos:
  - **global**: los lee cualquier usuario con sesión; los escribe solo el superadmin (y el importador de C-21);
  - **personal**: del socio en esa cadena, con las mismas condiciones que el resto de sus datos de nutrición.
  - Valores por 100 g (kcal, P, C, G, fibra, azúcares, sodio), categoría, marca, fuente y referencia en la fuente (RN-AL-02), código de barras y `verificado` (solo global, solo superadmin).
  - Porciones caseras con sus gramos (RN-AL-01).
  - Búsqueda: índice trigram sobre el nombre sin acentos, índice por código de barras e índice único `(fuente, fuente_ref)` para que el importador de C-21 sea idempotente.
- **Recetas** del socio con ingredientes en gramos y cantidad de porciones. La base mantiene los totales por porción (RN-AL-05).
- **Comidas guardadas** del socio (plantillas de ítems para cargar rápido).
- **Registro de comidas**: fecha local del socio además del UTC, momento (desayuno, almuerzo, merienda, cena, colación, con nombre propio opcional, RN-NU-04), hora y nota, con borrado lógico.
- **Ítems del registro** con alimento, receta, o sin ninguno (carga rápida o IA). Cuando hay alimento o receta, **la base calcula y congela** kcal y macros al guardar (RN-NU-06): corregir el alimento después no cambia el historial, y el teléfono no puede mandar otros valores.
- **Registro de agua** por fecha local.
- **Permisos** (detalle en design D4):
  - el socio lee y escribe lo suyo con membresía de socio activa en la cadena **y** consentimiento `registro_nutricional` vigente; escribe solo con la cadena activa;
  - retirar el consentimiento corta la lectura y la escritura en la consulta siguiente, sin borrar nada; volver a otorgarlo devuelve el acceso;
  - entrenador, admin de sede, jefe de administradores, superadmin y profesional: **nada** sobre datos personales de nutrición. Las políticas del profesional y del entrenador quedan en blanco hasta F2 (C-33); `puede_editar_metas` queda como futuro.
- **`packages/shared`**: enums nuevos (categoría y fuente del alimento, tipo de día, origen de la meta, origen del ítem), comparados con la base por el test de enums, y tipos de la base regenerados.
- **Seed de desarrollo**: unos pocos alimentos genéricos de la plataforma con porciones, para que C-22 y C-23 tengan algo antes del importador. Sin datos de nutrición de socios.
- **Tests pgTAP**: aislamiento entre cadenas y roles, admin y superadmin sin acceso, retiro del consentimiento, snapshot que no cambia al corregir el alimento, bloqueo del déficit para menores, cadena suspendida, checks de datos.

## Capabilities

### New Capabilities
- `alimentos-y-recetas`: catálogo global de alimentos, alimentos y porciones personales, recetas e ingredientes, comidas guardadas, y búsqueda indexada.
- `registro-nutricional`: registro de comidas con sus ítems y el snapshot de valores, registro de agua, y quién puede ver y escribir los datos de nutrición.

### Modified Capabilities
- `metas-nutricionales`: además del cálculo, las metas se guardan por socio y cadena, y la base rechaza el objetivo "bajar grasa" para un menor.

## Impact

- **Base**: una migración nueva (`20261213120000_nutricion.sql`) con enums, 9 tablas, índices, triggers, políticas RLS y funciones de permisos. Seed y tests pgTAP.
- **`packages/shared`**: enums y tipos.
- **Sin cambios visuales**: la app usa esto desde C-22 y C-23. No requiere mockup.
- **Governance CRÍTICO**: no se escribe código ni migración hasta que el usuario apruebe este plan.
- **Fuera de alcance**: fotos de comida y análisis IA (C-27), importador (C-21), pantallas (C-22 a C-24), acceso del profesional (C-33), exportar y borrar (C-25), cifrado por columna (PA-10, sigue abierta: en F1 alcanza el cifrado en reposo de Supabase).
