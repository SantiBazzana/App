# invitaciones-a-la-cadena Specification

## Purpose
Define quién puede generar invitaciones para sumar personas a una cadena, con qué rol y sede, y quién puede verlas. El canje de una invitación se especifica en C-07.

## Requirements

### Requirement: Creación de invitaciones según el rol
El sistema SHALL permitir crear invitaciones (rol, sede opcional, usos y vencimiento) solo dentro del alcance de quien la crea: el Jefe de Administradores para socios, entrenadores y admins de sede de su cadena; el admin de sede para socios y entrenadores de sus sedes; el superadministrador para cualquier rol. MUST rechazar cualquier otra combinación. Los entrenadores no invitan (RN-AU-05).

#### Scenario: Admin de sede invita socios
- **WHEN** el administrador de la sede Centro crea una invitación de socio para la sede Centro con 50 usos y 30 días de vigencia
- **THEN** la invitación queda creada con un código único y legible

#### Scenario: Admin de sede intenta invitar a un administrador
- **WHEN** el administrador de la sede Centro crea una invitación con rol de administrador de sede
- **THEN** la operación se rechaza con el código `SIN_PERMISO`

#### Scenario: Entrenador intenta invitar
- **WHEN** un entrenador intenta crear una invitación de socio
- **THEN** la operación se rechaza con el código `SIN_PERMISO`

#### Scenario: Sede ajena
- **WHEN** el administrador de la sede Centro crea una invitación para la sede Norte
- **THEN** la operación se rechaza con el código `SIN_PERMISO`

### Requirement: Invitación individual atada a un email
El sistema SHALL permitir crear una invitación de un solo uso asociada a un email, para la carga inicial de socios (RN-AU-06). Su código MUST ser único y distinto del de cualquier otra invitación. Validar que solo la canjee esa cuenta queda para C-07.

#### Scenario: Invitación por persona
- **WHEN** el Jefe de Administradores crea una invitación de socio para "socia.prueba@ejemplo.test" con un uso
- **THEN** la invitación queda creada con ese email, un uso máximo y un código propio

#### Scenario: Varias personas, códigos distintos
- **WHEN** se crean invitaciones individuales para tres emails distintos
- **THEN** se generan tres códigos distintos entre sí

### Requirement: Visibilidad de invitaciones
Las invitaciones de una cadena SHALL ser visibles solo para quienes pueden crearlas en ese alcance. MUST NO ser visibles para socios, entrenadores ni miembros de otras cadenas.

#### Scenario: Socio consulta invitaciones
- **WHEN** un socio de "Cadena Norte" consulta las invitaciones
- **THEN** no obtiene ninguna fila

#### Scenario: Admin de sede ve las de su sede
- **WHEN** el administrador de la sede Centro consulta las invitaciones
- **THEN** obtiene las de la sede Centro y no las de la sede Norte
