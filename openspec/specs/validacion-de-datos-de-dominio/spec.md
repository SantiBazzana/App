# validacion-de-datos-de-dominio Specification

## Purpose
Define los valores permitidos del dominio, cómo se validan los datos que carga el usuario (ejercicios, series, alimentos, recetas y perfil nutricional) y cómo se convierten las unidades de presentación, con las mismas reglas en la app, el panel y el servidor.

## Requirements

### Requirement: Valores permitidos del dominio
El sistema SHALL aceptar solo los valores definidos en la base de conocimiento para: equipamiento (RN-EJ-02), músculos (RN-EJ-02), tipos de ejercicio (los 8 de RN-EJ-03), tipos de serie (calentamiento, normal, al fallo, drop set), roles (socio, entrenador, admin, profesional), tipos de consentimiento, momentos de comida, objetivos, niveles de actividad y sexo.

#### Scenario: Valor fuera de la lista
- **WHEN** se valida un ejercicio con equipamiento "Kettlebell gigante"
- **THEN** la validación falla indicando el campo equipamiento

#### Scenario: Lista completa de tipos de ejercicio
- **WHEN** se consultan los tipos de ejercicio disponibles
- **THEN** son exactamente 8 y coinciden con la tabla de RN-EJ-03

### Requirement: Ejercicio personalizado
El sistema SHALL exigir nombre (1 a 80 caracteres, sin espacios sobrantes en los extremos), equipamiento, músculo primario y tipo de ejercicio. Los músculos secundarios son opcionales, no pueden repetirse ni incluir el músculo primario.

#### Scenario: Ejercicio válido
- **WHEN** se valida "Remo con Mancuerna a 1 Brazo", mancuerna, dorsales, peso y repeticiones, secundarios bíceps
- **THEN** la validación pasa

#### Scenario: Falta un obligatorio
- **WHEN** se valida un ejercicio sin músculo primario
- **THEN** la validación falla indicando el campo músculo primario

#### Scenario: Secundario igual al primario
- **WHEN** se valida un ejercicio con primario dorsales y secundarios dorsales y bíceps
- **THEN** la validación falla indicando el campo músculos secundarios

### Requirement: Valores de una serie según el tipo de ejercicio
El sistema SHALL exigir para cada serie exactamente los campos de su tipo de ejercicio (RN-EJ-03), con valores no negativos, y rechazar campos que el tipo no usa. RPE (1 a 10, en pasos de 0,5) y RIR (entero de 0 a 10) son opcionales y excluyentes.

#### Scenario: Peso y repeticiones válida
- **WHEN** se valida una serie de "peso y repeticiones" con 60 kg y 10 reps
- **THEN** la validación pasa

#### Scenario: Falta un campo del tipo
- **WHEN** se valida una serie de "peso y distancia" con 50 kg y sin metros
- **THEN** la validación falla indicando el campo distancia

#### Scenario: Campo que el tipo no usa
- **WHEN** se valida una serie de "duración" que incluye kilos
- **THEN** la validación falla indicando el campo kilos

#### Scenario: RPE y RIR juntos
- **WHEN** se valida una serie con RPE 8 y RIR 2
- **THEN** la validación falla indicando que RPE y RIR son excluyentes

### Requirement: Alimento personalizado
El sistema SHALL exigir nombre, porción de referencia en gramos (mayor a 0), kcal, proteínas, carbohidratos y grasas (no negativos); marca, fibra, azúcares y sodio son opcionales.

#### Scenario: Alimento válido
- **WHEN** se valida "Barrita casera", porción de 40 g, 180 kcal, 6 g de proteínas, 22 g de carbohidratos y 7 g de grasas
- **THEN** la validación pasa

#### Scenario: Macro negativo
- **WHEN** se valida un alimento con −2 g de grasas
- **THEN** la validación falla indicando el campo grasas

### Requirement: Advertencia de calorías contra macros
El sistema SHALL advertir, sin bloquear, cuando las kcal cargadas se alejan más de un 15 % de proteínas × 4 + carbohidratos × 4 + grasas × 9. Si los macros suman 0 kcal, advierte cuando las kcal cargadas son mayores a 0.

#### Scenario: Dentro del margen
- **WHEN** se revisa un alimento con 20 g de proteínas, 30 g de carbohidratos, 10 g de grasas y 300 kcal (esperadas 290)
- **THEN** no hay advertencia

#### Scenario: Fuera del margen
- **WHEN** se revisa el mismo alimento con 350 kcal
- **THEN** hay advertencia y se informa una diferencia del 20,7 %

#### Scenario: Macros en cero
- **WHEN** se revisa un alimento con macros en 0 y 50 kcal
- **THEN** hay advertencia

### Requirement: Recetas
El sistema SHALL calcular los valores de una receta sumando los de cada ingrediente según sus gramos y dividiendo por la cantidad de porciones (entero mayor o igual a 1), con un decimal.

#### Scenario: Receta de dos porciones
- **GIVEN** 200 g de un alimento de 130 kcal cada 100 g y 100 g de otro de 165 kcal cada 100 g
- **WHEN** se calcula la receta para 2 porciones
- **THEN** cada porción tiene 212,5 kcal

#### Scenario: Porciones inválidas
- **WHEN** se valida una receta con 0 porciones
- **THEN** la validación falla indicando el campo porciones

### Requirement: Datos del cuestionario nutricional
El sistema SHALL validar el cuestionario inicial: fecha de nacimiento no futura, peso entre 25 y 350 kg, altura entre 100 y 250 cm, sexo, nivel de actividad y objetivo dentro de sus listas.

#### Scenario: Peso fuera de rango
- **WHEN** se valida un cuestionario con 12 kg de peso
- **THEN** la validación falla indicando el campo peso

#### Scenario: Fecha futura
- **WHEN** se valida un cuestionario con fecha de nacimiento posterior a hoy
- **THEN** la validación falla indicando el campo fecha de nacimiento

### Requirement: Conversión de unidades de presentación
El sistema SHALL guardar pesos en kilos y distancias en metros, y convertir solo para mostrar: 1 lb = 0,45359237 kg y 1 km = 1000 m. Los valores mostrados se redondean a un decimal; el valor guardado no se redondea.

#### Scenario: Mostrar kilos en libras
- **WHEN** se muestran 100 kg a un socio que eligió libras
- **THEN** se ve 220,5 lb

#### Scenario: Cargar en libras
- **WHEN** un socio que eligió libras carga 135 lb
- **THEN** se guarda el equivalente exacto en kilos (61,23496995 kg) y se muestra 61,2 kg a quien usa kilos

#### Scenario: Ida y vuelta sin pérdida
- **WHEN** se convierten 61,23496995 kg a libras sin redondear
- **THEN** el resultado es 135 lb
