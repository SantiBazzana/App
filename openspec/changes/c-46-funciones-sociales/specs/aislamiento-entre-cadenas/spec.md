# aislamiento-entre-cadenas

## ADDED Requirements

### Requirement: Lo social no cruza cadenas ni roles
Las tablas sociales SHALL tener RLS forzada y leerse solo por RPC. Nadie MUST leer ni escribir datos sociales de otra cadena, y el staff (entrenador, admin de sede, jefe de administración, profesional) MUST NOT leer quién sigue a quién, los bloqueos ni las publicaciones, tampoco agregados por socio. La matriz de acceso pgTAP MUST incluir las tablas sociales.

#### Scenario: Admin del gimnasio
- **WHEN** el admin de la cadena consulta las tablas sociales directamente o por cualquier RPC
- **THEN** no obtiene ninguna fila

#### Scenario: Otra cadena
- **GIVEN** un socio con perfil social en Norte y en Sur
- **WHEN** lee su feed con la cadena activa Sur
- **THEN** solo ve publicaciones de Sur
