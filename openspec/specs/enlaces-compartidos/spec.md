# enlaces-compartidos Specification

## Purpose

Define cómo un socio comparte con un profesional externo un enlace de solo lectura de sus comidas, peso y entrenamientos: qué muestra, quién puede crearlo, cuánto dura y cuándo se corta.

## Requirements

### Requirement: Creación con alcance explícito
El socio SHALL poder crear un enlace eligiendo un rango de fechas, al menos una sección (comidas, peso, entrenamientos; fotos de platos solo junto con comidas) y un vencimiento de 7, 15 o 30 días. Crear MUST exigir `compartir_profesional` vigente en la cadena activa, cadena activa y membresía activa. El rango MUST ser de hasta 366 días y no terminar en el futuro. No SHALL haber más de 5 enlaces vigentes por persona y cadena.

#### Scenario: Sin consentimiento
- **GIVEN** una socia sin «compartir con un profesional»
- **WHEN** intenta crear un enlace
- **THEN** se rechaza y la app le ofrece activar el consentimiento

#### Scenario: Sexto enlace
- **GIVEN** un socio con 5 enlaces vigentes
- **WHEN** crea otro
- **THEN** se rechaza hasta que revoque uno

### Requirement: Menores
Un socio menor de 18 años SHALL poder crear enlaces solo con la autorización de su tutor vigente. Sin fecha de nacimiento cargada no se puede saber la edad: la creación MUST rechazarse hasta que la cargue.

#### Scenario: Menor sin autorización
- **GIVEN** un socio de 16 años sin autorización
- **WHEN** intenta crear un enlace
- **THEN** se rechaza

#### Scenario: Sin fecha de nacimiento
- **GIVEN** un socio sin fecha de nacimiento cargada
- **WHEN** intenta crear un enlace
- **THEN** se rechaza y la app le pide la fecha

### Requirement: Token secreto de un solo vistazo
El enlace SHALL llevar un token aleatorio de 32 bytes; el sistema MUST guardar solo su hash. El enlace completo SHALL mostrarse una única vez, al crearlo.

#### Scenario: Perdí el enlace
- **WHEN** el socio vuelve a la lista de enlaces
- **THEN** no puede ver ni copiar la dirección; puede revocarlo y crear otro

### Requirement: Solo lo concedido
La página pública SHALL mostrar, sin cuenta y sin permitir ningún cambio, el nombre del socio, la cadena, el rango y solo las secciones elegidas, con datos de esa cadena y dentro del rango. MUST NOT mostrar email, fecha de nacimiento, notas de comidas, comentarios, fotos de progreso ni datos de otras cadenas. Las fotos de platos SHALL servirse con direcciones firmadas de vida corta.

#### Scenario: Sección no concedida
- **GIVEN** un enlace solo con entrenamientos
- **WHEN** se abre
- **THEN** la página no contiene comidas, peso ni fotos

#### Scenario: Fuera de rango
- **GIVEN** un enlace del 1 al 14 de diciembre
- **WHEN** se abre
- **THEN** no aparece nada registrado el 30 de noviembre

### Requirement: Corte inmediato
El enlace SHALL dejar de funcionar en el pedido siguiente a vencer, revocarse, retirarse el consentimiento o la autorización del tutor, o darse de baja la membresía o la cadena. Un enlace inexistente, vencido o revocado MUST responder igual, sin revelar cuál es el caso.

#### Scenario: Revocado
- **GIVEN** un profesional con la página abierta
- **WHEN** el socio revoca el enlace y el profesional recarga
- **THEN** ve «Este enlace no está disponible» y ningún dato

### Requirement: Nutrición sin consentimiento vigente
Si el socio no tiene vigente el registro nutricional, el enlace MUST NOT mostrar comidas, agua ni fotos de platos, aunque estén en su alcance.

#### Scenario: Retiro del registro nutricional
- **GIVEN** un enlace con comidas y entrenamientos
- **WHEN** el socio retira el registro nutricional y el profesional recarga
- **THEN** ve solo los entrenamientos

### Requirement: Límite de intentos
El sistema SHALL frenar la verificación desde un mismo origen después de 30 intentos fallidos en 10 minutos.

#### Scenario: Adivinar tokens
- **WHEN** un mismo origen prueba 31 tokens inexistentes en 10 minutos
- **THEN** el siguiente pedido se rechaza sin consultar el enlace

### Requirement: Control del socio
El socio SHALL ver sus enlaces de la cadena activa con secciones, rango, vencimiento, estado, cantidad de aperturas y la última, y SHALL poder revocar cualquiera. Nadie más (staff, superadministrador u otro socio) MUST poder verlos ni modificarlos desde la aplicación.

#### Scenario: Staff del gimnasio
- **WHEN** el Jefe de Administradores consulta los enlaces de una socia
- **THEN** no obtiene ninguno

### Requirement: La página no deja rastro reutilizable
La página pública MUST NOT indexarse, guardarse en caché compartida ni enviar su dirección como referente.

#### Scenario: Buscador
- **WHEN** un robot abre la página
- **THEN** recibe la indicación de no indexar
