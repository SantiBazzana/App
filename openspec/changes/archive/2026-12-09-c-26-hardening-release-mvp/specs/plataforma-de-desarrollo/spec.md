## ADDED Requirements

### Requirement: Matriz de acceso por tabla, rol y cadena
El repositorio SHALL tener un test de base de datos que, para cada tabla de `public` y cada bucket de Storage, compare el acceso real de cada rol (anónimo, socio, entrenador, admin de sede, Jefe de Administradores, superadministrador) contra una matriz esperada, tanto sobre datos de otra cadena como sobre datos de otra persona de la misma cadena. Una tabla o bucket que no figure en la matriz MUST hacer fallar el test.

#### Scenario: Tabla nueva sin declarar
- **GIVEN** una migración que crea una tabla nueva en `public`
- **WHEN** se corren los tests de base de datos sin agregarla a la matriz
- **THEN** el test falla nombrando la tabla que falta

#### Scenario: Ningún rol de otra cadena accede
- **GIVEN** datos de "Cadena Norte" en todas las tablas
- **WHEN** cada rol de "Cadena Sur" intenta leer, insertar, modificar o borrar esos datos
- **THEN** no lee ninguna fila y ninguna operación afecta filas de "Cadena Norte"

#### Scenario: El personal no ve la alimentación
- **GIVEN** un socio de "Cadena Norte" con comidas, metas y agua registradas
- **WHEN** el Jefe de Administradores, un admin de sede o un entrenador de "Cadena Norte" consulta esas tablas
- **THEN** no obtiene ninguna fila

#### Scenario: Catálogo global
- **WHEN** un socio de cualquier cadena consulta un catálogo global (alimentos o ejercicios globales)
- **THEN** lo lee, pero no puede modificarlo

### Requirement: Pruebas de humo de punta a punta
El repositorio SHALL tener pruebas de punta a punta, contra la base local, de los flujos de lanzamiento: alta por invitación, sesión de entrenamiento sin conexión que se sincroniza al volver la conexión, registro manual de una comida, exportación del historial y de los datos, y borrado de la cuenta.

#### Scenario: Sesión sin conexión
- **GIVEN** un socio con sesión iniciada en la app
- **WHEN** pierde la conexión, registra un entrenamiento con series y lo termina, y después vuelve la conexión
- **THEN** el entrenamiento con todas sus series queda guardado en la base

#### Scenario: Alta por invitación
- **GIVEN** una invitación creada por el superadministrador para una cadena
- **WHEN** una persona se registra, verifica el mail y canjea el código
- **THEN** entra a la app de esa cadena como socio

#### Scenario: Borrado de la cuenta
- **GIVEN** un socio con datos en una cadena
- **WHEN** borra su cuenta en esa cadena
- **THEN** ya no puede entrar a la cadena y sus datos de esa cadena no existen

## MODIFIED Requirements

### Requirement: Control automático en cada cambio
Cada push y pull request SHALL ejecutar automáticamente lint, chequeo de tipos, tests unitarios, build, tests de base de datos (incluida la matriz de acceso), verificación de tipos generados y pruebas de humo de punta a punta, y MUST marcar el cambio como fallido si cualquiera falla.

#### Scenario: Pull request con lint roto
- **WHEN** se abre un pull request con un error de lint
- **THEN** el control automático termina en estado fallido y muestra el paso que falló

#### Scenario: Prueba de humo rota
- **WHEN** se abre un pull request que rompe uno de los flujos de lanzamiento
- **THEN** el control automático termina en estado fallido y deja disponible el reporte de la prueba
