# Tasks

## 1. Shared

- [x] 1.1 Zod de perfil social, resultados de búsqueda y publicación (dos formas cerradas), con tests primero; el alias reusa `aliasSchema`
- [x] 1.2 Textos de consentimiento `perfil_social` y política de privacidad con su versión nueva

## 2. Base

- [x] 2.1 pgTAP primero: aislamiento entre cadenas y roles, invisibilidad sin consentimiento, menores, bloqueo, retiro, revocación y vista fija
- [x] 2.2 Migración del valor `perfil_social` en `tipo_consentimiento`
- [x] 2.3 Migración: cuatro tablas, funciones de visibilidad y RPC de activar, alias, buscar, perfil, seguir, listas y bloqueo
- [x] 2.4 Migración: vista previa, publicar, borrar y feed
- [x] 2.5 Retiro de consentimiento, revocación del tutor, export y borrado de cuenta incluyen lo social; matriz de acceso y tipos regenerados

## 3. App móvil

- [x] 3.1 `lib/social.ts` con errores traducidos y tests
- [x] 3.2 Fila en Perfil, activación (aviso del alias, menor sin autorización) y desactivación
- [x] 3.3 Feed, búsqueda, perfil de otro socio, seguidores, siguiendo, bloqueados y ajustes
- [x] 3.4 «Compartir» con vista previa en logros y resumen del entrenamiento
- [x] 3.5 Tests RNTL de cada estado, incluido sin conexión

## 4. Verificación y documentación

- [x] 4.1 `pnpm test`, `test:db`, `test:funciones`, lint y typecheck en verde
- [x] 4.2 e2e: activar, seguir, compartir y verlo desde otro socio; bloquear
- [x] 4.3 Capturas a 390×844 comparadas con los mockups en `mockups/verify/`
- [x] 4.4 KB (modelo de datos, RN-MO-03, RN-GL-02, US-111, roles) y `CHANGES.md`
