# Importadores de datos

Scripts que cargan datos de referencia en la base, siempre a través de migraciones o del seed (regla dura 3).

| Importador | Change | Fuente |
|---|---|---|
| Biblioteca de ejercicios (≥ 300) | C-10 `seed-biblioteca-ejercicios` | Datos propios o con licencia (RN-EJ-07) |
| Alimentos | C-21 `import-alimentos-argenfoods-usda` | ARGENFOODS (UNLu) + USDA FoodData Central, guardando la fuente de cada alimento (RN-AL-02) |

Los archivos fuente pesados no se versionan si su licencia no lo permite. Ver `knowledge-base/10_preguntas_abiertas.md` (PA-04, PA-16).
