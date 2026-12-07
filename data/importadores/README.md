# Importadores de datos

Scripts que cargan datos de referencia en la base. El esquema cambia solo por migraciones (regla dura 3); los datos de referencia entran con estos comandos, con la service role y solo del lado del servidor (regla dura 2).

| Importador | Change | Fuente |
|---|---|---|
| Biblioteca de ejercicios (≥ 300) | C-10 `seed-biblioteca-ejercicios` | Datos propios o con licencia (RN-EJ-07) |
| Alimentos | C-21 `import-alimentos-argenfoods-usda` | USDA FoodData Central (lista elegida) y comidas típicas calculadas desde recetas publicadas (RN-AL-02) |

ARGENFOODS no se carga: no hay tabla disponible (PA-16). Ver `knowledge-base/10_preguntas_abiertas.md` (PA-04, PA-16).

## Alimentos (C-21)

### Archivos (`data/alimentos/`)

| Archivo | Qué es | Quién lo escribe |
|---|---|---|
| `usda/catalogo.csv` | Lista elegida: `fdc_id,nombre,categoria,sinonimos,porciones` | A mano (nombres, categorías, sinónimos y porciones son nuestros) |
| `usda/valores.json` | Valores por 100 g de cada `fdc_id`, con la descripción original de USDA | `preparar-usda` (no se edita a mano) |
| `platos/platos.json` | Comidas típicas: receta citada, ingredientes en gramos crudos, peso final y porciones | A mano |
| `excepciones-margen.json` | Alimentos que pueden salirse del margen kcal–macros del 15 % (RN-AL-04), con el motivo | A mano |

Formato de la lista: sinónimos separados por `|` (`aguacate|palta hass`) y porciones `nombre:gramos` separadas por `|` (`taza:160|plato:250`).

### Comandos

```powershell
# 1. Solo cuando cambia la lista o los platos: valores desde la descarga oficial de USDA
#    (CSV de Foundation Foods y SR Legacy de https://fdc.nal.usda.gov/download-datasets, no se versionan)
pnpm.cmd tools:importar-alimentos preparar-usda --dir <carpeta-foundation> --dir <carpeta-sr-legacy>

# 2. Revisar el catálogo sin tocar ninguna base (lo mismo corre en los tests)
pnpm.cmd tools:importar-alimentos revisar

# 3. Cargar. En local, la clave sale de `npx.cmd supabase status -o env` (SERVICE_ROLE_KEY)
$env:SUPABASE_SERVICE_ROLE_KEY = "<clave de servicio>"
pnpm.cmd tools:importar-alimentos cargar
```

Después de `pnpm db:reset` hay que volver a cargar: el seed solo trae 6 alimentos de prueba. En producción se usa el mismo comando con `SUPABASE_URL` y la clave de servicio del proyecto. Cargar dos veces no duplica nada; no cambia lo que el superadmin verificó o dio de baja y nunca borra porciones (el historial de comidas las usa).

### Guía de nombres

- Español rioplatense, primera letra mayúscula, sin marcas.
- El estado de cocción cuando cambia los valores: "Arroz blanco cocido", "Papa hervida", "Bife de chorizo a la parrilla".
- Los cortes de carne con su nombre argentino y el corte de USDA más parecido (queda la descripción original en `valores.json` para revisar).
- Sinónimos para las variantes de otros países o regiones: "palta / aguacate", "choclo / maíz / elote", "porotos / frijoles".

### Comidas típicas

- Cada plato sale de **una receta publicada** (sitios de cocina, diarios, organismos públicos): se toman solo los ingredientes y las cantidades, convertidos a gramos crudos, y se citan el enlace y la fecha de consulta. No se copia el texto ni las fotos.
- Los ingredientes tienen que estar en la lista de USDA (`fdcId`).
- `pesoFinalG` es el peso del plato terminado: se estima con un factor de rendimiento por método de cocción (anotado en `notaPeso`). Sin dato, se usa la suma de los ingredientes.
- Los valores por 100 g los calcula el importador con la función de recetas de `@app/shared`; no se escriben a mano. Fibra, azúcares y sodio quedan vacíos.
