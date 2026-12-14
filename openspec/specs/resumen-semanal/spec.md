# resumen-semanal Specification

## Purpose

TBD - created by archiving change c-43-push-avisos-recordatorios-resumen. Update Purpose after archive.

## Requirements

### Requirement: Aviso del resumen semanal
Cada lunes a las 9:00 de la zona horaria de la cadena, el sistema SHALL crear una notificación de resumen para cada socio activo que tuvo actividad la semana anterior (lunes a domingo): un entrenamiento que cuenta o una comida registrada. MUST crear una sola por socio, cadena y semana, aunque la tarea corra de nuevo. Con la cadena suspendida MUST NO crearse ninguna.

#### Scenario: Zona horaria de la cadena
- **GIVEN** una cadena con zona `America/Argentina/Buenos_Aires`
- **WHEN** es lunes a las 9:00 en Buenos Aires
- **THEN** sus socios con actividad reciben el aviso del resumen, y no antes

#### Scenario: Sin actividad
- **GIVEN** un socio que no entrenó ni registró comidas la semana anterior
- **WHEN** llega el lunes a las 9:00
- **THEN** no recibe el resumen

#### Scenario: La tarea corre dos veces
- **WHEN** la tarea del resumen corre dos veces en la misma hora
- **THEN** cada socio tiene una sola notificación de esa semana

### Requirement: Contenido del resumen
El resumen de una semana SHALL mostrar la cantidad de entrenamientos que cuentan y el volumen total, y, si el socio tiene el consentimiento de nutrición, el promedio diario de kcal y proteínas de los días con al menos una comida registrada, la cantidad de esos días y la meta vigente. Sin meta, MUST mostrar los promedios sin comparación. SHALL permitir ver las semanas anteriores.

#### Scenario: Promedio sobre días registrados
- **GIVEN** un socio que registró comidas 4 de los 7 días, con 8.000 kcal en total
- **WHEN** abre el resumen
- **THEN** ve 2.000 kcal de promedio en 4 días registrados

#### Scenario: Sin consentimiento de nutrición
- **WHEN** un socio sin el consentimiento de nutrición abre el resumen
- **THEN** ve entrenamientos y volumen, y nada de alimentación

### Requirement: El resumen es solo del socio
Los números del resumen SHALL calcularse al abrirlo y solo para el propio socio. MUST NO guardarse ni viajar en la push. El staff de la cadena y el superadmin MUST NO poder obtener el resumen de un socio, ni los promedios nutricionales de ninguno (RN-GI-04).

#### Scenario: Admin pide el resumen de un socio
- **WHEN** el Jefe de la cadena llama a `mi_resumen_semanal`
- **THEN** obtiene solo el suyo propio, nunca el de un socio

#### Scenario: Nada guardado
- **WHEN** se crea el aviso del resumen
- **THEN** la notificación guarda solo la semana, sin números
