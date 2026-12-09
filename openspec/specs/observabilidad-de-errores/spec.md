# observabilidad-de-errores Specification

## Purpose

Cómo la app y el panel reportan errores a Sentry sin mandar datos personales: solo con un DSN configurado, con entorno, versión y cadena, y con un filtro de privacidad compartido en `@app/shared` que deja solo el id del usuario (C-26).

## Requirements

### Requirement: Reporte de errores
La app y el panel SHALL reportar los errores no controlados a un servicio de observabilidad, identificando el entorno, la versión y la cadena. Sin configuración del servicio, MUST NOT intentar enviar nada.

#### Scenario: Error en producción
- **GIVEN** un build de producción con el servicio configurado
- **WHEN** la app tiene un error no controlado
- **THEN** el error llega al servicio con el entorno, la versión y la cadena

#### Scenario: Desarrollo sin configuración
- **WHEN** la app o el panel corren sin la configuración del servicio
- **THEN** no se envía ningún reporte

### Requirement: Reportes sin datos personales ni de salud
Los reportes SHALL identificar a la persona solo por su identificador interno y MUST NOT incluir email, nombre, cuerpos de pedidos, parámetros de URL ni datos de alimentación o de salud.

#### Scenario: Error al guardar una comida
- **WHEN** falla el guardado de una comida y se reporta el error
- **THEN** el reporte no contiene el alimento, las cantidades ni los macros
