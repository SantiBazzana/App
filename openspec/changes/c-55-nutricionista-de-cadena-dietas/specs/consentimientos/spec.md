# consentimientos

## ADDED Requirements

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
