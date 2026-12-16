# Tasks

## 1. Shared

- [x] 1.1 `DIAS_ANTES_DE_BORRAR_CADENA = 30`, Zod del resumen y del avance del borrado, con tests primero
- [x] 1.2 Textos del aviso de fin de servicio y política de privacidad (fin de contrato y copias de seguridad) con versión nueva

## 2. Base

- [x] 2.1 pgTAP primero: plazo, reactivación, confirmación, permisos, tabla de avance cerrada, sin rastros (recorre todas las tablas con `gimnasio_id`), otras cadenas intactas, persona de dos cadenas, aviso a los socios
- [x] 2.2 Migraciones de enum: estado `borrada` y notificación `fin_de_servicio`
- [x] 2.3 Migración: `baja_en`, `borrada_en`, `borrado_cadena`, baja con fecha y aviso, reactivar con `BORRADO_INICIADO`, resumen, iniciar, etapas y `privado.borrar_persona_en_cadena`; paridad del plazo; tipos regenerados
- [x] 2.4 Estado público del servicio con la fecha de fin (`fin_de_servicio`); verificar que el export del socio funcione en baja

## 3. Edge Functions

- [x] 3.1 `exportar-cadena` (ZIP de CSV, `application/zip` en el bucket) con tests contra la base local
- [x] 3.2 `borrar-cadena` por tandas y etapas, idempotente, con tests: sin rastros en tablas y buckets, cuentas de dos cadenas intactas, retomar después de un corte

## 4. Web

- [x] 4.1 Detalle en baja: fecha de borrado, días que faltan, exportar, reactivar y borrar
- [x] 4.2 Confirmación con cantidades, avance con etapas y «Continuar»; insignia «Borrada» y detalle mínimo
- [x] 4.3 Tests del panel: el panel web no tiene tests de componentes; se cubre con `e2e/panel/plataforma-c54.spec.ts` contra la base local

## 5. Móvil

- [x] 5.1 Entrar en solo lectura con la cadena en baja, aviso de fin con la fecha y acceso a exportar; pantalla final con `borrada`
- [x] 5.2 Notificación `fin_de_servicio` en la bandeja; tests RNTL

## 6. Verificación y documentación

- [x] 6.1 `pnpm test`, `test:db`, `test:funciones`, lint y typecheck en verde
- [x] 6.2 e2e: baja, exportación, borrado y socio de dos cadenas
- [x] 6.3 Capturas comparadas con los mockups en `mockups/verify/`
- [x] 6.4 KB (modelo de datos, RN-TE, roles, flujo, privacidad) y `CHANGES.md`
