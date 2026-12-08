# Tasks

> Governance CRÍTICO: plan aprobado por el usuario el 2026-12-08. Visual: no empezar las secciones 4 y 5 hasta que el mockup esté aprobado.

## 1. Base (TDD con pgTAP)

- [x] 1.1 Tests pgTAP en rojo:
  - `exportar_datos_titular`: una clave por tabla del titular, con lo dado de baja; nada de otra cadena ni de otros socios; incluye comidas con el consentimiento retirado;
  - `borrar_datos_titular`: ninguna fila del titular en la cadena; otra cadena y otros socios intactos; devuelve las rutas de las fotos; todo o nada;
  - cobertura: falla si una tabla pública con `usuario_id` no está en las dos funciones;
  - permisos: `authenticated` y `anon` no pueden ejecutarlas.
- [x] 1.2 Migración hasta verde:
  - las dos funciones;
  - el bucket `exportaciones`;
  - `pg_cron`, `pg_net` y la tarea de limpieza.

  Después, `pnpm test:db` completo.

## 2. Edge Functions (TDD con tests por HTTP contra las funciones servidas)

- [x] 2.1 Infraestructura:
  - `supabase/functions/_compartido/`;
  - esquemas de entrada en `@app/shared`, con tests en Vitest;
  - `pnpm test:funciones` y CI.
- [x] 2.2 `borrar-mi-cuenta`, con tests:
  - sin sesión;
  - sin "BORRAR";
  - reingreso viejo;
  - personal;
  - borrado con fotos;
  - última cadena borra el usuario de Auth;
  - con otra cadena, el usuario sigue;
  - repetir el pedido completa lo que faltaba.
- [x] 2.3 `exportar-mis-datos` y `limpiar-exportaciones`, con tests:
  - archivo y enlace que vence;
  - fotos firmadas;
  - límite de una cada 5 minutos;
  - limpieza de los archivos de más de 24 h;
  - limpieza sin clave rechazada.

## 3. Mockup

- [x] 3.1 Mockup a 390 × 844 y 1440 × 900, con capturas en `mockups/previews/`. Pantallas:
  - Privacidad con "Tus datos";
  - exportar: listo, pendientes sin sincronizar, error;
  - borrar: explicación, bloqueo por rol de personal, reingreso con email y con Google, escribir "BORRAR", borrando, listo en la bienvenida;
  - sin conexión.
- [x] 3.2 Registrar la aprobación del usuario en `design.md`.

## 4. App (después del mockup aprobado)

- [x] 4.1 Servicio, `borrarDatosLocales(base, usuarioId)` y estado, con tests.
- [x] 4.2 Pantallas según el mockup, con tests de cada escenario de `datos-del-titular`.
- [x] 4.3 Verificar contra Supabase local con las funciones servidas: exportar, abrir el archivo, borrar la cuenta y comprobar en la base y en Storage que no quedó nada.

## 5. Documentación y verificación

- [x] 5.1 Documentación:
  - `CHANGES.md`: el estado de C-25, y la baja de una cadena cliente como change nuevo;
  - KB: PA-15 resuelta, US-100, US-101 y Flujo 7;
  - guía de Edge Functions y `pg_cron` para correrlas localmente.
- [x] 5.2 Verificación visual contra el mockup aprobado, con capturas en `mockups/verify/`.
- [x] 5.3 En verde:
  - `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:db && pnpm test:funciones`;
  - `openspec validate c-25-exportar-datos-borrar-cuenta --strict`.
