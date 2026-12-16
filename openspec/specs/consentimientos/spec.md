# consentimientos Specification

## Purpose
Define cómo cada socio acepta los términos y la privacidad y decide, por separado y por gimnasio, qué usos de sus datos permite; cómo los retira; y qué efecto tiene eso en los accesos, con un historial que no se puede alterar.

## Requirements

### Requirement: Términos y privacidad obligatorios
Para usar la app de un gimnasio, la persona SHALL haber aceptado la versión vigente de los términos y de la política de privacidad en ese gimnasio. Si no los aceptó, o aceptó una versión anterior, la app MUST pedirlos antes de mostrar las pestañas.

#### Scenario: Primer ingreso
- **GIVEN** una socia recién sumada a "Cadena Norte" que nunca aceptó los términos
- **WHEN** abre la app
- **THEN** ve el onboarding con los términos y la privacidad antes de las pestañas

#### Scenario: Versión nueva
- **GIVEN** un socio que aceptó la versión 1 de los términos y ahora rige la versión 2
- **WHEN** abre la app
- **THEN** se le pide aceptar la versión 2 antes de seguir

### Requirement: Consentimientos separados y opcionales
La app SHALL ofrecer por separado los consentimientos de registro nutricional, fotos con IA, medidas corporales, compartir con el entrenador y compartir con un profesional, todos desactivados por defecto. Ninguno MUST ser condición para usar la app.

#### Scenario: Onboarding sin aceptar opcionales
- **GIVEN** una socia en el onboarding
- **WHEN** acepta términos y privacidad y deja todos los demás desactivados
- **THEN** entra a las pestañas y no tiene ningún consentimiento opcional activo

#### Scenario: Medidas corporales en Privacidad
- **WHEN** un socio abre Perfil → Privacidad
- **THEN** ve el consentimiento de medidas corporales, apagado si nunca lo dio, y lo puede activar o retirar

### Requirement: Consentimientos por gimnasio
Cada consentimiento MUST valer solo en el gimnasio donde se otorgó.

#### Scenario: Persona en dos gimnasios
- **GIVEN** una socia de "Cadena Norte" y "Cadena Sur" que dio "compartir con el entrenador" en "Cadena Norte"
- **WHEN** un entrenador de "Cadena Sur" pide sus socios visibles
- **THEN** ella no aparece

### Requirement: Retiro en cualquier momento
La persona SHALL poder retirar cualquier consentimiento opcional desde Perfil → Privacidad. El retiro MUST cortar el acceso correspondiente en la consulta siguiente.

#### Scenario: Retirar compartir con el entrenador
- **GIVEN** un socio de la sede Centro que dio "compartir con el entrenador"
- **WHEN** lo retira desde Privacidad y el entrenador de su sede vuelve a pedir sus socios visibles
- **THEN** el socio ya no aparece

### Requirement: Historial inmutable
Cada vez que se otorga o se retira un consentimiento, el sistema SHALL registrar el tipo, la versión del texto, la fecha, la IP y el dispositivo. Nadie, ni la propia persona ni el gimnasio, MUST poder editar ni borrar ese historial; el retiro solo completa su fecha de retiro.

#### Scenario: Intento de borrar
- **WHEN** un socio intenta borrar o editar uno de sus consentimientos directamente
- **THEN** la operación se rechaza

#### Scenario: Volver a otorgar
- **GIVEN** un socio que retiró "fotos con IA"
- **WHEN** lo vuelve a otorgar
- **THEN** queda un registro nuevo y el anterior sigue con su fecha de retiro

### Requirement: Consentimientos ajenos
Una persona MUST ver solo sus propios consentimientos. El staff del gimnasio no los ve; el superadministrador de la plataforma SHALL poder leerlos para auditoría.

#### Scenario: Socio consulta otro socio
- **WHEN** un socio consulta los consentimientos de otro
- **THEN** no obtiene ninguna fila

#### Scenario: Auditoría
- **WHEN** el superadministrador consulta los consentimientos de un socio
- **THEN** obtiene su historial completo

### Requirement: Alcance de compartir con el entrenador
El consentimiento "compartir con el entrenador" SHALL cubrir solo los entrenamientos. MUST NO dar acceso a medidas corporales, fotos de progreso ni nutrición (PA-03).

#### Scenario: Texto del consentimiento
- **WHEN** un socio lee el consentimiento de compartir con el entrenador
- **THEN** el texto dice que el entrenador de sus sedes ve sus entrenamientos y no sus medidas, fotos ni comidas

### Requirement: Nutrición con consentimiento
La pestaña Nutrición SHALL pedir el consentimiento de registro nutricional antes de permitir configurar objetivos o registrar comidas.

#### Scenario: Sin consentimiento
- **GIVEN** un socio adulto sin el consentimiento de registro nutricional
- **WHEN** abre Nutrición
- **THEN** ve que tiene que activarlo y un botón que lo lleva a darlo

### Requirement: Nutrición bloqueada para menores sin autorización
Si la fecha de nacimiento del perfil indica menos de 18 años y no hay autorización del tutor en ese gimnasio, la app MUST bloquear la nutrición y no permitir activar el consentimiento de registro nutricional, con un aviso de que hace falta la autorización de la madre, el padre o el tutor y la forma de pedirla (RN-AU-04).

#### Scenario: Socio menor
- **GIVEN** un socio de 15 años sin autorización del tutor
- **WHEN** abre Nutrición o intenta activar el registro nutricional en Privacidad
- **THEN** ve que necesita la autorización de su tutor, no puede activarlo y puede pedirla

### Requirement: Textos legales públicos
El panel web SHALL publicar los términos y la política de privacidad vigentes en `/terminos` y `/privacidad`, con su versión y la indicación de que son provisorios mientras no estén revisados.

#### Scenario: Páginas públicas
- **WHEN** alguien sin sesión abre `/privacidad`
- **THEN** ve la política de privacidad vigente, su versión y el aviso de texto provisorio

### Requirement: Aviso de salud visible
La app SHALL mostrar el aviso de que no reemplaza la consulta con un profesional de la salud en el alta (antes de empezar), en el paso de datos de los objetivos de Nutrición y en la sección Documentos de Privacidad, con el mismo texto en los tres lugares.

#### Scenario: Antes de calcular las metas
- **WHEN** un socio abre la pantalla de objetivos de Nutrición
- **THEN** ve el aviso de salud antes de calcular sus metas

#### Scenario: Consultarlo después del alta
- **GIVEN** un socio que ya completó el alta
- **WHEN** abre Perfil → Privacidad
- **THEN** ve el aviso de salud

### Requirement: La política de privacidad dice qué ve el gimnasio
La política de privacidad vigente SHALL decir qué datos de cada socio ve la administración del gimnasio: nombre, email, sedes, fechas de alta y baja, y la fecha del último entrenamiento. También SHALL decir para qué se usa esa fecha y qué no ve: el contenido de los entrenamientos, la alimentación, las medidas ni las fotos. Si cambia lo que el gimnasio ve de cada persona, MUST publicarse una versión nueva.

#### Scenario: Lista de socios en riesgo
- **WHEN** un socio lee la política de privacidad vigente en la app o en `/privacidad`
- **THEN** encuentra que el gimnasio ve la fecha de su último entrenamiento para acompañarlo si deja de ir, y que no ve qué entrenó ni qué come

#### Scenario: Socio que aceptó la versión anterior
- **GIVEN** un socio que aceptó la política que decía "sin datos de cada persona"
- **WHEN** abre la app después de la actualización
- **THEN** se le pide aceptar la versión nueva antes de seguir

### Requirement: Fecha de nacimiento para nutrición
La base MUST rechazar el consentimiento de registro nutricional de quien no tiene fecha de nacimiento en esa cadena. La app SHALL pedirla antes de activarlo.

#### Scenario: Perfil sin fecha
- **GIVEN** un socio sin fecha de nacimiento en su perfil
- **WHEN** quiere activar el registro nutricional
- **THEN** la app le pide la fecha y, si resulta menor, queda bloqueado

### Requirement: Privacidad de la autorización
La política de privacidad vigente SHALL decir qué datos del tutor se guardan y para qué, y que en la recepción el gimnasio ve nombre y fecha de nacimiento del menor que pide autorización.

#### Scenario: Versión nueva
- **WHEN** un socio que aceptó la versión anterior abre la app
- **THEN** se le pide aceptar la versión nueva

### Requirement: Retirar compartir con un profesional anula los enlaces
Retirar `compartir_profesional` SHALL revocar todos los enlaces de la persona en esa cadena. Volver a otorgarlo MUST NOT reactivarlos.

#### Scenario: Retiro y nuevo otorgamiento
- **GIVEN** un socio con un enlace vigente en «Cadena Norte»
- **WHEN** retira el consentimiento y lo vuelve a otorgar
- **THEN** el enlace sigue sin funcionar

### Requirement: La política de privacidad describe el informe PDF
La política de privacidad vigente SHALL decir que, con «Compartir con profesionales» activo, el socio puede generar un informe PDF de las fechas y secciones que elija, que el servidor no guarda copia del archivo y que, una vez enviado, el informe no se puede retirar. Al incorporarlo MUST publicarse una versión nueva, que se vuelve a aceptar.

#### Scenario: Lectura de la política
- **WHEN** un socio lee la política de privacidad vigente en la app o en `/privacidad`
- **THEN** encuentra qué incluye el informe PDF, que no se guarda copia en el servidor y que no se puede retirar una vez enviado

#### Scenario: Socio que aceptó la versión anterior
- **GIVEN** un socio que aceptó la versión de la política anterior al informe
- **WHEN** abre la app después de la actualización
- **THEN** se le pide aceptar la versión nueva antes de seguir

### Requirement: Medidas y fotos con consentimiento
La sección Cuerpo de Progreso SHALL pedir el consentimiento `medidas_corporales` antes de mostrar o permitir cargar medidas y fotos de progreso. El texto MUST decir que las ve solo el socio, que ni el entrenador ni el gimnasio las ven, y que las medidas se pueden compartir con un profesional invitado y las fotos nunca.

#### Scenario: Primera vez
- **GIVEN** un socio adulto sin el consentimiento de medidas corporales
- **WHEN** toca la tarjeta Cuerpo
- **THEN** ve qué se guarda y quién lo ve, y un botón para activarlo; al activarlo entra a Cuerpo

### Requirement: Medidas para menores
La base MUST rechazar el consentimiento `medidas_corporales` de quien no tiene fecha de nacimiento en esa cadena (`FALTA_FECHA_NACIMIENTO`) y de un menor de 18 sin autorización del tutor vigente (`REQUIERE_AUTORIZACION_TUTOR`), con la misma regla que el registro nutricional. Revocar la autorización del tutor MUST retirar también este consentimiento.

#### Scenario: Menor sin autorización
- **GIVEN** un socio de 15 años sin autorización del tutor
- **WHEN** intenta activar medidas corporales
- **THEN** ve que necesita la autorización de su tutor y puede pedirla

#### Scenario: Tutor revoca
- **GIVEN** una socia de 16 años con autorización del tutor y medidas corporales activo
- **WHEN** el tutor revoca la autorización
- **THEN** el consentimiento de medidas corporales queda retirado y ella deja de ver sus medidas

### Requirement: La política de privacidad describe medidas y fotos de progreso
La política de privacidad vigente SHALL decir qué son las medidas corporales y las fotos de progreso, que las ve solo el socio, que el gimnasio y el entrenador no las ven, que nunca entran en el enlace ni en el informe PDF, y que las fotos de progreso son solo para mayores de 18. Al incorporarlo MUST publicarse una versión nueva, que se vuelve a aceptar.

#### Scenario: Socio que aceptó la versión anterior
- **GIVEN** un socio que aceptó la versión de la política anterior a las medidas
- **WHEN** abre la app después de la actualización
- **THEN** se le pide aceptar la versión nueva antes de seguir

### Requirement: Retirar «compartir con profesionales» corta los accesos
Retirar `compartir_profesional` SHALL revocar de inmediato todos los accesos de profesionales e invitaciones pendientes de esa cadena, además de los enlaces. Volver a otorgarlo MUST NOT reactivarlos.

#### Scenario: Retiro
- **GIVEN** un socio con dos profesionales y una invitación pendiente
- **WHEN** retira «compartir con un profesional»
- **THEN** los dos accesos quedan revocados, la invitación cancelada, y ninguno ve datos en la siguiente solicitud

### Requirement: Retirar medidas o nutrición vacía esas secciones
Retirar `medidas_corporales` SHALL dejar a los profesionales sin medidas ni fotos de progreso, y retirar `registro_nutricional` sin comidas, agua ni fotos de platos, sin revocar el resto del acceso.

#### Scenario: Retira medidas
- **GIVEN** un profesional con medidas y comidas
- **WHEN** el socio retira `medidas_corporales`
- **THEN** el profesional sigue viendo comidas y deja de ver medidas

### Requirement: Consentimiento del perfil social
El tipo de consentimiento `perfil_social` SHALL existir, opcional y separado de los demás, válido solo en la cadena donde se otorga, con la misma historia inmutable, versión de texto y retiro inmediato que el resto. Su texto MUST decir qué ven los otros socios de la cadena (alias y lo que el socio comparta), qué nunca se comparte (nutrición, fotos, medidas, nombre real) y qué se borra al retirarlo. La política de privacidad MUST describir lo social.

#### Scenario: Otorgar y retirar
- **WHEN** el socio otorga y luego retira `perfil_social`
- **THEN** quedan dos registros en la historia (otorgado y retirado) y lo social de esa cadena se borra al retirar

#### Scenario: Otra cadena
- **GIVEN** el socio otorgó `perfil_social` en la cadena Norte
- **WHEN** abre la app de la cadena Sur
- **THEN** en Sur no tiene perfil social

### Requirement: Consentimiento para el nutricionista de la cadena
Compartir con el nutricionista del gimnasio SHALL ser un consentimiento propio (`compartir_nutricionista`), separado de compartir con el entrenador y con un profesional externo, apagado por defecto y por cadena. Su texto MUST decir qué ve, qué no ve y que los administradores no lo ven. Retirarlo, o retirar el de registro nutricional, MUST terminar el vínculo en el momento. Un menor MUST tener la autorización vigente de su tutor.

#### Scenario: No sale de otro consentimiento
- **GIVEN** un socio que comparte con el entrenador y con un profesional externo
- **WHEN** no otorgó el del nutricionista
- **THEN** ningún nutricionista de la cadena ve sus datos

#### Scenario: Tutor revoca
- **GIVEN** un menor con nutricionista
- **WHEN** el tutor revoca la autorización
- **THEN** el vínculo termina

### Requirement: La política de privacidad describe al nutricionista de la cadena
La política de privacidad SHALL describir qué ve el nutricionista elegido, qué guarda (la dieta y las metas) y cómo cortar el acceso, y los socios MUST aceptar la versión nueva.

#### Scenario: Socio que aceptó la versión anterior
- **WHEN** abre la app después del cambio
- **THEN** se le pide aceptar la versión nueva

### Requirement: El texto del nutricionista nombra lo opcional
El texto de `compartir_nutricionista` SHALL publicarse en una versión nueva que diga que, además de comidas, agua y metas, el socio puede elegir compartir fotos de platos, peso, medidas y fotos de progreso, que cada una se elige aparte, y que el nutricionista puede habilitar «bajar grasa» a un menor. Quien ya compartía con la versión anterior MUST seguir compartiendo comidas, agua y metas, y MUST aceptar la versión nueva antes de prender una sección opcional.

#### Scenario: Socio que va a elegir
- **WHEN** un socio lee el consentimiento antes de elegir nutricionista
- **THEN** ve que fotos, peso y medidas solo se comparten si los activa uno por uno

#### Scenario: Vínculo de antes del cambio
- **GIVEN** un socio que eligió nutricionista con la versión anterior
- **WHEN** prende «Peso»
- **THEN** la app le pide aceptar la versión nueva y recién después lo comparte
