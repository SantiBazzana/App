# dietas Specification

## Purpose

Armado, borrador y publicación de las dietas que el nutricionista de la cadena asigna a un socio desde el panel.

## Requirements

### Requirement: Contenido de la dieta
Una dieta SHALL tener nombre (1 a 80 caracteres), indicaciones opcionales (hasta 1000) y, para cada día de lunes a domingo, los momentos desayuno, almuerzo, merienda, cena y colación, con 0 a 15 ítems cada uno y hasta 300 en total. Cada ítem SHALL ser un alimento del catálogo global con su cantidad (gramos o porción) o un ítem libre con nombre y, si se cargan, sus valores; y SHALL admitir una aclaración de hasta 140 caracteres.

#### Scenario: Alimento con porción
- **WHEN** la nutricionista agrega 2 rodajas de pan integral al desayuno del lunes
- **THEN** el ítem guarda los gramos de esas rodajas y sus valores

#### Scenario: Alimento personal ajeno
- **WHEN** se manda un ítem con un alimento personal de un socio
- **THEN** se rechaza con `ALIMENTO_NO_PERMITIDO`

### Requirement: Valores congelados y totales
La base MUST calcular y congelar nombre, kcal y macros de cada ítem del catálogo al guardar, sin confiar en lo que mande el cliente. El panel y la app SHALL mostrar totales por comida y por día. Un ítem libre sin valores MUST NO sumarse y el total del día SHALL avisar que hay ítems sin valores.

#### Scenario: Corrección del catálogo
- **GIVEN** una dieta publicada con un alimento
- **WHEN** se corrigen las kcal de ese alimento en el catálogo
- **THEN** la dieta publicada no cambia

#### Scenario: Ítem libre sin valores
- **GIVEN** un día con 1.800 kcal del catálogo y «Ensalada a gusto» sin valores
- **WHEN** se mira el día
- **THEN** muestra 1.800 kcal y que hay 1 ítem sin valores

### Requirement: Borrador y publicación
Cada socio SHALL tener como máximo un borrador y una dieta publicada. Guardar MUST NO cambiar lo que ve el socio; publicar reemplaza la dieta vigente y archiva la anterior. Publicar MUST exigir al menos un ítem. Si la dieta cambió desde que se abrió el editor, guardar o publicar MUST rechazarse con `DIETA_CAMBIADA`.

#### Scenario: Guardar sin publicar
- **GIVEN** un socio con una dieta publicada
- **WHEN** la nutricionista cambia el almuerzo del martes y guarda el borrador
- **THEN** el socio sigue viendo la dieta anterior

#### Scenario: Dos pestañas
- **GIVEN** la misma dieta abierta en dos pestañas
- **WHEN** se guarda en una y después en la otra
- **THEN** la segunda se rechaza con `DIETA_CAMBIADA`

### Requirement: Copiar días
El editor SHALL permitir copiar un día a uno o más días, reemplazando su contenido después de confirmar si tenían algo.

#### Scenario: El mismo plan toda la semana
- **GIVEN** el lunes armado y el resto vacío
- **WHEN** la nutricionista copia el lunes a los otros seis días
- **THEN** los siete días quedan iguales

### Requirement: Quitar la dieta
El nutricionista vinculado SHALL poder quitar la dieta vigente y el socio SHALL poder quitar la suya en cualquier momento, con confirmación. Si el vínculo termina, la dieta publicada MUST seguir visible para el socio con la marca de que ya no tiene seguimiento, y el borrador MUST borrarse.

#### Scenario: Deja de compartir
- **GIVEN** un socio con dieta publicada
- **WHEN** deja de compartir con su nutricionista
- **THEN** sigue viendo la dieta, marcada «sin seguimiento», y el nutricionista ya no la ve

### Requirement: Aviso al socio
Publicar una dieta, quitarla o cambiar las metas SHALL avisar al socio en la bandeja y por push si lo tiene activado. El aviso MUST NO incluir alimentos, calorías ni el nombre de la dieta.

#### Scenario: Publicación
- **WHEN** la nutricionista publica la dieta
- **THEN** el socio recibe «Tu nutricionista actualizó tu dieta» y al tocarlo llega a la dieta
