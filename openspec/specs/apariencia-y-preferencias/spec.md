# apariencia-y-preferencias Specification

## Purpose
Define cómo se ve la app del socio (tema, tamaño de texto y color de la cadena activa) y cómo el socio cambia y conserva sus preferencias de presentación.

## Requirements

### Requirement: Tema oscuro por defecto y claro opcional
La app SHALL usar el tema oscuro por defecto y permitir elegir el claro. El cambio MUST aplicarse al instante en todas las pantallas, sin reiniciar la app.

#### Scenario: Primer uso
- **WHEN** un socio nuevo abre la app
- **THEN** la ve en tema oscuro

#### Scenario: Cambio a tema claro
- **WHEN** el socio elige "Claro" en Perfil
- **THEN** todas las pantallas pasan al tema claro en ese momento

### Requirement: Tamaño de texto ajustable
La app SHALL ofrecer cuatro tamaños de texto (chico, normal, grande, muy grande), que escalan todos los textos con los tamaños base del design system.

#### Scenario: Texto grande
- **WHEN** el socio elige "Grande"
- **THEN** los textos de tamaño normal pasan de 16 a 18,4 puntos

### Requirement: Color de la cadena activa
La app SHALL usar el color de acento de su cadena en botones principales, pestaña activa y elementos destacados, eligiendo texto blanco o negro sobre el acento según el contraste. Con un color inválido, MUST usar el color configurado en el build de la app. Los colores de macros, tipos de serie y estados no cambian con la cadena.

#### Scenario: Cadena con color propio
- **GIVEN** la cadena de la app tiene acento naranja (#ff7a3d)
- **WHEN** el socio ve el botón principal de Inicio
- **THEN** el botón es naranja y su texto tiene contraste suficiente

#### Scenario: Sin cadena activa
- **GIVEN** una persona que todavía no inició sesión
- **WHEN** ve la bienvenida de la app
- **THEN** se usa el color configurado en el build de la app, no los colores de la plataforma

#### Scenario: Color inválido en la plataforma
- **GIVEN** la cadena de la app tiene un color inválido cargado en la plataforma
- **WHEN** el socio ve la app
- **THEN** se usa el color configurado en el build de la app

### Requirement: Preferencias guardadas en el perfil
La unidad de peso (kg o lb), el tema y el tamaño de texto SHALL guardarse en el perfil del socio en la cadena de la app, para que se conserven en otro dispositivo, y aplicarse al instante. Si no hay conexión, el cambio MUST aplicarse localmente y guardarse cuando vuelva la conexión. Las preferencias de una cadena no cambian las de otra.

#### Scenario: Cambio de unidad
- **GIVEN** un socio que eligió libras
- **WHEN** ve un peso guardado de 100 kg
- **THEN** lo ve como 220,5 lb

#### Scenario: Otro dispositivo
- **GIVEN** un socio que eligió tema claro en la app de su gimnasio en su teléfono
- **WHEN** inicia sesión en la app de ese gimnasio en otro teléfono
- **THEN** la app se ve en tema claro

#### Scenario: Preferencias independientes entre apps
- **GIVEN** una socia que eligió tema claro en la app de "Cadena Norte"
- **WHEN** abre la app de "Cadena Sur"
- **THEN** la ve con las preferencias de su perfil en "Cadena Sur"

### Requirement: Visibilidad por defecto para el entrenador
El socio SHALL poder elegir en su perfil "Mis entrenamientos visibles para mi entrenador por defecto". La preferencia está apagada de entrada y se guarda por cadena, como las demás. MUST aplicarse solo mientras el consentimiento "compartir con el entrenador" esté vigente. Sin él, la opción SHALL verse deshabilitada, con un acceso a Privacidad.

#### Scenario: Activar la preferencia
- **GIVEN** un socio con el consentimiento "compartir con el entrenador" vigente
- **WHEN** activa la preferencia en su perfil
- **THEN** los entrenamientos que termine después empiezan como visibles para su entrenador

#### Scenario: Sin consentimiento
- **GIVEN** un socio sin el consentimiento "compartir con el entrenador"
- **WHEN** abre la preferencia en su perfil
- **THEN** la ve deshabilitada, con una explicación y un acceso a Privacidad

#### Scenario: Retira el consentimiento
- **GIVEN** un socio con la preferencia activada
- **WHEN** retira el consentimiento "compartir con el entrenador" y termina una sesión
- **THEN** el entrenamiento queda privado

#### Scenario: Preferencia por cadena
- **GIVEN** una socia con la preferencia activada en "Cadena Norte"
- **WHEN** termina una sesión en la app de "Cadena Sur"
- **THEN** se usa su preferencia de "Cadena Sur", que está apagada

#### Scenario: Nadie más cambia la preferencia
- **WHEN** otro usuario intenta cambiar la preferencia de un socio
- **THEN** el servidor lo rechaza
