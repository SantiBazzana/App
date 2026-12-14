## ADDED Requirements

### Requirement: Notificaciones en la exportación y el borrado
La exportación de los datos del socio en una cadena SHALL incluir sus preferencias de notificaciones, sus dispositivos (plataforma y fechas, sin el token completo) y sus notificaciones. El borrado de la cuenta en una cadena MUST borrar sus dispositivos, preferencias y notificaciones de esa cadena. Los avisos los escribe el gimnasio y MUST quedar; si quien lo escribió borra su cuenta, el aviso MUST quedar sin autor.

#### Scenario: Exportar
- **WHEN** un socio con dos dispositivos exporta sus datos
- **THEN** el archivo trae sus preferencias, sus dos dispositivos sin el token completo y sus notificaciones

#### Scenario: Borrar la cuenta
- **WHEN** un socio borra su cuenta en "Cadena Norte"
- **THEN** no queda ningún dispositivo, preferencia ni notificación suya en esa cadena, y sus datos de "Cadena Sur" siguen

#### Scenario: Borra su cuenta quien mandó un aviso
- **WHEN** una administradora que mandó un aviso borra su cuenta
- **THEN** el aviso sigue en el historial, sin autor
