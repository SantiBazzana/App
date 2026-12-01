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
La app SHALL usar el color de acento de la cadena activa en botones principales, pestaña activa y elementos destacados, eligiendo texto blanco o negro sobre el acento según el contraste. Sin cadena activa o con un color inválido, MUST usar los colores de la plataforma. Los colores de macros, tipos de serie y estados no cambian con la cadena.

#### Scenario: Cadena con color propio
- **GIVEN** la cadena activa tiene acento naranja (#ff7a3d)
- **WHEN** el socio ve el botón principal de Inicio
- **THEN** el botón es naranja y su texto tiene contraste suficiente

#### Scenario: Sin cadena activa
- **GIVEN** una persona sin ninguna cadena
- **WHEN** ve la app
- **THEN** se usan los colores de la plataforma

### Requirement: Preferencias guardadas en el perfil
La unidad de peso (kg o lb), el tema y el tamaño de texto SHALL guardarse en el perfil del socio, para que se conserven en otro dispositivo, y aplicarse al instante. Si no hay conexión, el cambio MUST aplicarse localmente y guardarse cuando vuelva la conexión.

#### Scenario: Cambio de unidad
- **GIVEN** un socio que eligió libras
- **WHEN** ve un peso guardado de 100 kg
- **THEN** lo ve como 220,5 lb

#### Scenario: Otro dispositivo
- **GIVEN** un socio que eligió tema claro en su teléfono
- **WHEN** inicia sesión en otro teléfono
- **THEN** la app se ve en tema claro
