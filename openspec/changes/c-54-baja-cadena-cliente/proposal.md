# Proposal

## Why

Hoy dar de baja una cadena (C-44) solo la deja en solo lectura: no se borra nada y se puede reactivar. Cuando un gimnasio deja de ser cliente hace falta además entregarle lo suyo y borrar todo lo de esa cadena, como pide la ley 25.326 y como se acuerda en el contrato. Además, hoy la app de una cadena en baja no deja entrar a nadie, así que los socios no pueden descargar sus datos aunque las reglas digan que pueden (SU-05, PA-13).

Decisiones del usuario (2026-12-16): plazo fijo de 30 días, aviso a los socios para que exporten, el gimnasio se lleva solo lo suyo, borrado en dos pasos y una fila mínima de la cadena para auditoría.

## What Changes

- **Plazo de 30 días**: la baja guarda su fecha. Durante 30 días la cadena sigue en solo lectura y se puede reactivar; recién después se puede borrar.
- **Los socios pueden entrar durante el plazo**: la app de una cadena en baja deja iniciar sesión en solo lectura, con un aviso permanente de la fecha en que termina el servicio y un acceso a «Exportar mis datos». Después del borrado se ve lo de hoy: el servicio finalizó y no se puede entrar.
- **Aviso a los socios**: al dar la baja, cada socio recibe una notificación en la bandeja y una push con la fecha de fin, para que descargue sus datos.
- **Exportación para el gimnasio**: desde el panel de la plataforma, el superadmin genera un archivo con lo que es del gimnasio: sedes, ejercicios, máquinas, plantillas de rutinas y desafíos propios, la lista de personal y socios (nombre, email, rol, sedes y fecha de alta) y métricas agregadas. **Nunca** entrenamientos, nutrición, medidas, fotos ni nada personal de los socios (RN-TE-02, regla dura 4). El archivo se baja por un enlace que vence en 24 horas.
- **Borrado definitivo en un segundo paso**: un botón «Borrar definitivamente» que se habilita al vencer el plazo, muestra cuánto se va a borrar y pide escribir el identificador de la cadena. Borra todo lo de la cadena en tablas y archivos; las personas que no tienen otra cadena se borran también de las cuentas. Quien está en otra cadena conserva su usuario y lo de la otra cadena intacto. El superadmin nunca se borra.
- **Borrado por partes, retomable**: corre en el servidor en tandas, muestra el avance en el panel y, si se corta, sigue desde donde quedó.
- **Qué queda**: una fila de la cadena con su nombre, identificador y las fechas de alta, baja y borrado, en estado «borrada», y el registro de acciones de la plataforma (que solo tiene identificadores y cantidades). Ningún dato de personas.
- **Registro de acciones**: se suman la exportación para el gimnasio, el inicio y el fin del borrado.

## Capabilities

### New Capabilities
- `baja-de-cadena`: plazo, exportación para el gimnasio, borrado definitivo, avance retomable y qué queda después.

### Modified Capabilities
- `plataforma-superadmin`: la baja guarda su fecha y el plazo; la reactivación solo antes del borrado; la lista muestra las cadenas borradas.
- `app-de-la-cadena`: en baja se puede entrar en solo lectura hasta el borrado, con el aviso de fin y el acceso a exportar.
- `notificaciones-push`: aviso de fin del servicio a los socios de la cadena dada de baja.
- `aislamiento-entre-cadenas`: el borrado de una cadena no toca nada de las otras.

## Impact

- **Base**: columnas `baja_en` y `borrada_en` en `gimnasio`; estado nuevo `borrada` (migración propia para el enum); tabla de avance del borrado; RPC del superadmin para el resumen, la exportación y el borrado por tandas; notificación nueva `fin_de_servicio`. pgTAP: después de borrar no queda ninguna fila con ese `gimnasio_id` en ninguna tabla (la prueba recorre el esquema, así que atrapa tablas futuras), las otras cadenas quedan iguales y las personas de dos cadenas conservan su usuario.
- **Edge Functions**: `exportar-cadena` (arma el archivo en `exportaciones`) y `borrar-cadena` (archivos de los buckets, datos y cuentas, por tandas). Solo servidor, con la service role.
- **Shared**: plazo de 30 días y forma del resumen y del avance, con tests.
- **Web**: detalle de la cadena en baja con fecha de borrado, exportación, borrado y avance; insignia «Borrada» en la lista.
- **Móvil**: entrar en solo lectura con la cadena en baja, aviso de fin de servicio y acceso a exportar.
- **KB**: modelo de datos, RN-TE (fin de contrato), matriz de roles, flujo nuevo y política de privacidad.
- **Gobernanza**: CRÍTICO. No se escribe código hasta que apruebes la propuesta y los mockups.

Fuera de alcance: que el propio gimnasio descargue su archivo desde su panel, plazos distintos por contrato, borrado automático sin que el superadmin lo confirme, facturación del período de baja (C-48) y copias de seguridad de Supabase (las retiene el proveedor por su plazo; se documenta en la política de privacidad).
