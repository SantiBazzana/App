# tokens-de-diseno Specification

## Purpose
Define cómo las apps obtienen los tokens del design system aprobado sin duplicar valores, y cómo se aplica la marca de cada gimnasio respetando el contraste.

## Requirements

### Requirement: Una sola fuente de verdad
Los tokens que consumen las apps SHALL derivarse de `design-system/tokens.css`. El control automático MUST fallar si los tokens derivados no coinciden con el archivo CSS vigente.

#### Scenario: CSS modificado sin regenerar
- **GIVEN** un cambio en un color de `tokens.css`
- **WHEN** corren los tests sin regenerar los tokens derivados
- **THEN** los tests fallan indicando que hay que regenerarlos

### Requirement: Temas oscuro y claro
El sistema SHALL exponer un juego completo de tokens para el tema oscuro (por defecto) y otro para el claro, donde el claro hereda los valores del oscuro que no redefine.

#### Scenario: Color de fondo por tema
- **WHEN** se piden los tokens de cada tema
- **THEN** el fondo es #0e0f11 en oscuro y #f5f6f8 en claro

#### Scenario: Herencia de valores
- **WHEN** se pide el radio mediano del tema claro
- **THEN** es el mismo que el del tema oscuro (10)

### Requirement: Valores utilizables en React Native
Los tokens SHALL exponer medidas como números en píxeles (los valores en rem se multiplican por 16), colores en formato que React Native acepta y duraciones en milisegundos.

#### Scenario: Espaciado numérico
- **WHEN** se pide el espaciado 4
- **THEN** el valor es el número 16

#### Scenario: Color con transparencia
- **WHEN** se pide el acento suave por defecto
- **THEN** el valor es rgba(184, 242, 58, 0.14)

### Requirement: Escala de texto ajustable
El sistema SHALL calcular los tamaños de texto a partir de los tamaños base y un factor de escala elegido por el socio (0,9; 1; 1,15; 1,3).

#### Scenario: Texto grande
- **WHEN** se piden los tamaños con escala 1,15
- **THEN** el texto medio mide 18,4 px

### Requirement: Marca del gimnasio
El sistema SHALL permitir reemplazar solo los tokens de marca (acento, hover, texto sobre acento, acento como texto y acento suave) a partir del color de acento del gimnasio. Los colores de macros, tipos de serie y estados no cambian. Un color que no sea hexadecimal válido se rechaza.

#### Scenario: Acento del gimnasio
- **WHEN** se aplica el acento #ff7a3d
- **THEN** el acento es #ff7a3d, el acento suave es rgba(255, 122, 61, 0.14) y el color de proteínas no cambia

#### Scenario: Color inválido
- **WHEN** se aplica el acento "naranja"
- **THEN** se rechaza y se mantienen los tokens de la plataforma

### Requirement: Contraste del texto sobre el acento
Al aplicar la marca de un gimnasio, el sistema SHALL elegir como texto sobre el acento el negro o el blanco de la paleta, el que tenga mayor contraste, y MUST informar si ese contraste es menor a 4,5:1.

#### Scenario: Acento claro
- **WHEN** se aplica el acento #b8f23a
- **THEN** el texto sobre el acento es el oscuro y el contraste supera 4,5:1

#### Scenario: Acento oscuro
- **WHEN** se aplica el acento #1d3a8a
- **THEN** el texto sobre el acento es el blanco
