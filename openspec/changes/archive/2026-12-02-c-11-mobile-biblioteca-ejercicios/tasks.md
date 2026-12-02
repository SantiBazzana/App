> Criterio de aceptación visual: los mockups aprobados en `mockups/` (ver `design.md` §UI Mockups). No empezar el apply sin `Approval: approved`.

## 1. Storage: bucket y políticas (TDD, pgTAP)

- [x] 1.1 Escribir `supabase/tests/170_ejercicios_media.test.sql` en rojo. Casos:
  - subir en la carpeta propia;
  - subir en la carpeta de otro;
  - subir en otra cadena;
  - subir con membresía de baja;
  - subir con la cadena suspendida;
  - tipo y tamaño no permitidos (se prueban con los límites del bucket);
  - leer una foto propia;
  - leer una foto ajena de un personal;
  - leer la foto de un original desde su copia;
  - borrar una foto propia y una ajena;
  - pedidos sin sesión.
- [x] 1.2 Migración `20261206120000_ejercicios_media.sql`:
  - bucket privado `ejercicios-media` (5 MB; jpeg, png y webp);
  - función `privado.puede_subir_media_ejercicio(nombre)`;
  - políticas insert, select y delete sobre `storage.objects`.
- [x] 1.3 `pnpm db:reset` y `pnpm test:db` en verde.

## 2. Dominio compartido (TDD, Vitest)

- [x] 2.1 Tests en rojo: `ejercicioPersonalizadoSchema` acepta `instrucciones` y `erroresComunes` opcionales (2000 caracteres como máximo, recortados).
- [x] 2.2 Ampliar el esquema y exportar los tipos.
- [x] 2.3 Etiqueta corta de lo que registra cada tipo de ejercicio (RN-EJ-03), en `etiquetas.es-AR.ts`, con test.

## 3. Capa de datos de la app

- [x] 3.1 Instalar `@tanstack/react-query`, `expo-image-picker` y `expo-image-manipulator` (versiones de Expo 58).
- [x] 3.2 Agregar el `QueryClientProvider` en el layout raíz.
- [x] 3.3 Tests en rojo de `lib/ejercicios.ts`:
  - mapeo de filas;
  - parámetros de `buscar_ejercicios`;
  - traducción de errores (`NOMBRE_REPETIDO`, `SIN_PERMISO`, `CADENA_SUSPENDIDA`, `SIN_CONEXION`);
  - ruta de la foto.
- [x] 3.4 Implementar `lib/ejercicios.ts`: buscar, obtener, crear, editar, duplicar, borrar, subir foto, URL firmada.
- [x] 3.5 Hooks: `useBuscarEjercicios` (infinita, con debounce), `useEjercicio`, mutaciones con invalidación.

## 4. Pantallas (Jest + RNTL)

- [x] 4.1 Textos es-AR de todas las pantallas nuevas.
- [x] 4.2 Fila "Ejercicios" en `(tabs)/entrenamiento.tsx` y stack `ejercicios/`.
- [x] 4.3 Biblioteca (`ejercicios/index.tsx`):
  - buscador;
  - chips de filtro y hojas de selección múltiple;
  - Recientes vacío y lista A–Z;
  - paginación;
  - estados de carga, sin resultados (con "Crear ejercicio") y sin conexión.
- [x] 4.4 Ficha (`ejercicios/[id].tsx`):
  - foto o marcador, chips, tipo, instrucciones y errores comunes;
  - "Tu historial" vacío;
  - acciones según el ámbito;
  - confirmación de borrado.
- [x] 4.5 Formulario (`ejercicios/nuevo.tsx` y `ejercicios/[id]/editar.tsx`):
  - validación Zod;
  - selección de primario y secundarios;
  - foto desde la galería o la cámara, comprimida;
  - error de nombre repetido.
- [x] 4.6 Cadena suspendida: aviso y acciones de escritura deshabilitadas.
- [x] 4.7 Tests de pantallas:
  - búsqueda con acentos;
  - filtros;
  - obligatorios;
  - duplicado que abre la copia (con `duplicado_de`);
  - borrar;
  - acciones según el ámbito;
  - sin conexión.

## 5. Verificación

- [x] 5.1 `pnpm test`, `pnpm lint`, `pnpm typecheck` y `pnpm test:db` en verde, con evidencia capturada.
- [x] 5.2 Comparar con los mockups en la web de Expo a 390 × 844, con Supabase local:
  - capturas en `mockups/verify/`;
  - revisar la consola y las solicitudes fallidas;
  - registrar `Visual verify` en `design.md`.
- [x] 5.3 Actualizar la KB y `CHANGES.md`:
  - el bucket en `08_arquitectura_propuesta.md` §Seguridad;
  - en `CHANGES.md`, anotar en C-26 la limpieza de fotos huérfanas.
