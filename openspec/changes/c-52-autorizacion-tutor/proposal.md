# Proposal

## Why

Un socio menor de 18 años hoy no puede usar Nutrición: C-06 la bloquea y la app le dice que "pronto" va a poder pedir la autorización (RN-AU-04, PA-09). Además, el bloqueo se puede saltar: la base deja que cada persona cambie su propia fecha de nacimiento, y sin fecha la trata como adulta.

## What Changes

- Pedido de autorización por **email**: el socio carga el email de su madre, padre o tutor; se le manda un enlace de un solo uso, con vencimiento, a una página pública donde autoriza o no.
- Pedido de autorización **en el gimnasio**: la app muestra un código con su QR; el Jefe de Administradores o un admin de sede lo carga en el panel y registra que el tutor firmó en la recepción.
- Al autorizar se completa `perfil_cadena.tutor_autorizado_en` y queda un consentimiento `autorizacion_tutor`. El tutor solo habilita Nutrición: no ve datos del socio ni habilita el déficit (RN-NU-08).
- Revocación: el tutor desde un enlace del mail de confirmación; el gimnasio a pedido del tutor.
- **BREAKING** La fecha de nacimiento ya cargada deja de poder cambiarla el propio socio.
- **BREAKING** Sin fecha de nacimiento no se puede activar el registro nutricional.
- Versión nueva de la política de privacidad: datos del tutor y qué ve el gimnasio en la recepción.
- La app habilita "Pedir autorización" en Nutrición y en Privacidad.

## Capabilities

### New Capabilities
- `autorizacion-del-tutor`: cómo un menor pide, y su tutor otorga o revoca, la autorización para el registro nutricional.

### Modified Capabilities
- `consentimientos`: el bloqueo alcanza a quien no tiene fecha de nacimiento y ofrece pedir la autorización; la política de privacidad describe la recepción.
- `identidad-y-perfil`: la fecha de nacimiento cargada queda fija para el socio.
- `datos-del-titular`: la exportación y el borrado incluyen los datos de la autorización.

## Impact

- **Base**: migración nueva (pedidos y autorizaciones, sin acceso directo), RPC, permiso de `fecha_nacimiento`, pgTAP.
- **Web**: página pública `/autorizar/<token>`, pantalla del panel para la recepción, ruta de servidor que manda el mail (Resend, ya configurado en C-08).
- **Móvil**: pantalla de pedido (email y código/QR), Nutrición y Privacidad; variable pública nueva con la URL del sitio.
- **Shared**: plantillas de mail, textos legales y esquemas Zod.
- **Legal**: textos provisorios, a validar antes del lanzamiento (C-49).

Fuera de alcance: verificar la identidad del tutor con documento, subir la firma en papel, edad mínima de alta y la habilitación del déficit por un profesional (C-33).
