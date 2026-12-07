## ADDED Requirements

### Requirement: Búsqueda de alimentos para el socio
El sistema SHALL devolver, para un texto de 2 a 60 caracteres, los alimentos globales no dados de baja y los alimentos personales del propio socio en su cadena cuyo nombre o sinónimo coincida sin importar acentos ni mayúsculas, ordenados primero por los que empiezan con el texto y después por similitud. MUST NOT devolver alimentos personales de otros socios.

#### Scenario: Sin acentos
- **WHEN** un socio busca "noquis"
- **THEN** obtiene los alimentos cuyo nombre contiene "ñoquis"

#### Scenario: Alimento dado de baja
- **WHEN** el superadmin dio de baja un alimento global y un socio lo busca
- **THEN** no aparece

#### Scenario: Personal ajeno
- **WHEN** un socio busca el nombre de un alimento personal de otro socio
- **THEN** no aparece
