# Proposal

## Why

La parte 1 de C-55 (PR 115) dejó al nutricionista de la cadena armando y publicando la dieta, pero el socio la tiene que cargar a mano en el diario, comida por comida, y el nutricionista solo ve comidas, agua y metas. El usuario ya decidió (2026-12-16, D0 de C-55) que el socio cargue una comida de la dieta con un toque, que el nutricionista vea peso, medidas y fotos si el socio acepta compartir cada cosa, y que pueda habilitar «bajar grasa» a un menor con el tutor ya autorizado. Esto es C-55b.

## What Changes

- **Un toque al diario.** En Mi dieta y en la tarjeta «Tu dieta de hoy», cada comida tiene «Cargar al diario». Carga los ítems de esa comida en la fecha de hoy y en ese momento, con los valores de la dieta. Los ítems quedan con origen nuevo `dieta` y se editan o borran como cualquier otro. Hay «Deshacer» y aviso si esa comida ya se cargó hoy.
- **Compartir más con el nutricionista.** El socio elige, una por una, si le comparte fotos de sus platos, peso, medidas y fotos de progreso. Todo empieza apagado. Se cambia en «Mi nutricionista» y se ofrece después de elegir. Las fotos de progreso no se ofrecen a menores (C-34), y medidas y fotos exigen el consentimiento de medidas corporales.
- **La ficha del panel muestra lo compartido:** fotos de los platos en el diario, gráfico de peso, tabla de medidas y fotos de progreso, con el mismo rango de 90 días. Las comidas cargadas desde la dieta llevan la marca «De la dieta».
- **«Bajar grasa» en menores.** El nutricionista vinculado a un socio menor con el tutor autorizado puede habilitar o quitar el déficit desde la ficha, con una declaración. Dura lo que dure el vínculo. Recién ahí puede guardar metas con ese objetivo, y el socio puede elegirlo. La autorización del tutor sigue sin alcanzar sola (RN-NU-08).
- Aviso al socio cuando el nutricionista habilita o quita «bajar grasa», sin contenido.
- Texto nuevo del consentimiento «compartir con el nutricionista» que nombra lo opcional (provisorio, revisión legal en C-49).

## Capabilities

### New Capabilities
- `dieta-al-diario`: cargar una comida de la dieta al diario con un toque, deshacer y la marca de origen.
- `seguimiento-del-nutricionista`: qué secciones opcionales comparte el socio con su nutricionista, cómo se eligen y qué ve el nutricionista de cada una.

### Modified Capabilities
- `metas-nutricionales`: el nutricionista de la cadena también puede habilitar «bajar grasa» a un menor.
- `consentimientos`: nueva versión del texto de `compartir_nutricionista`.

Los requisitos de `nutricionista-de-cadena`, `dietas` y `dieta-en-la-app` (parte 1, sin archivar) que cambian van como ADDED en este change. **Orden:** archivar `c-55-nutricionista-de-cadena-dietas` antes que este.

## Impact

- **Base**: una migración con el valor de enum `dieta` (aparte, por la transacción) y otra con `secciones` y `deficit_habilitado_en` en `vinculo_nutricionista`, RPC `cargar_comida_de_dieta`, `deshacer_carga_de_dieta`, `compartir_con_nutricionista`, `habilitar_deficit_menor_nutricionista`, cambios en `ficha_socio_nutricion`, `privado.deficit_habilitado`, cortes, exportación y borrado. pgTAP primero.
- **Shared**: esquema Zod de secciones, tipos regenerados, texto legal.
- **Web**: ficha del socio con secciones nuevas y control de déficit.
- **Móvil**: botón en Mi dieta y en la tarjeta de hoy, pantalla «Qué le compartís», objetivos del menor.
- **KB**: RN-NU-08, RN-CO-06, modelo de datos y flujos.

Fuera de alcance: porcentaje o puntaje de cumplimiento de la dieta, cargar una comida de otro día de la semana en otra fecha, entrenamientos para el nutricionista, avisos al tutor.
