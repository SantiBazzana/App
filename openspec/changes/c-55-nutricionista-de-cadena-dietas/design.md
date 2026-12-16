# Design

## Context

- El rol `profesional` (C-33) es de afuera: lo invita el socio por email, entra a `/profesional` con un código y no es personal de la cadena. Acá hace falta personal, con alta, baja y sedes como el entrenador (C-36).
- Las tablas de nutrición tienen RLS de solo el titular y nadie del gimnasio las lee (regla dura 4, RN-GI-04).
- PA-21 ya proponía que el socio confirme el vínculo y elija qué comparte.
- Governance **CRÍTICO** (rol nuevo, datos de salud): nada de código hasta que el usuario apruebe D1–D13, P1–P2 y los mockups.

## Goals / Non-Goals

**Goals:** que un nutricionista de la cadena arme y publique una dieta para un socio que lo eligió, y que el socio la vea; mínimo acceso y corte inmediato.
**Non-Goals (C-55b):** pasar una comida de la dieta al diario; compartir fotos, peso y medidas; habilitar déficit en menores. **Fuera:** plantillas, agenda, chat, dietas con IA, PDF.

## Decisions

### D0 Producto (usuario, 2026-12-16)

1. Dieta = plan de comidas por momento, con alimentos y gramos, más metas. 2. Distinta por día de la semana, con opción de repetir. 3. El socio la ve y carga una comida con un toque (C-55b). 4. El nutricionista ve diario y metas, y peso, medidas y fotos si el socio lo acepta (C-55b). 5. Atiende a socios de sus sedes. 6. Lo suman el jefe y el admin de sede. 7. Puede habilitar el déficit a menores con tutor (C-55b). 8. Entra antes del lanzamiento, en dos partes.

### Confirmadas por el usuario el 2026-12-16 (opción recomendada en las dos; D1–D13 aprobadas)

- **P1 ¿Todos los nutricionistas de la sede o solo el elegido?** Recomendado: el socio **elige a uno** de los que atienden en sus sedes y solo ese lo ve. Cumple el punto 5 y lo que pedía PA-21. Alternativa: con aceptar una vez lo ven todos los de su sede, como los entrenadores; más simple, pero comparte datos de salud con gente que no lo atiende.
- **P2 ¿Qué pasa con la dieta si deja de compartir?** Recomendado: el socio la conserva, marcada «sin seguimiento», y la quita cuando quiera. Alternativa: desaparece con el vínculo.

### Técnicas

- **D1 Rol de personal.** Valor nuevo `nutricionista` en `rol_membresia`, con `membresia_sede` de origen `asignada`. Va en una migración propia: Postgres no deja usar un valor de enum en la transacción que lo crea. `sumar_al_equipo`, `equipo_de_mi_alcance` y las funciones de alta y baja por sede lo tratan como al entrenador. No se reusa `profesional`: ese rol no tiene sedes y su acceso vence.
- **D2 Consentimiento propio.** `compartir_nutricionista` en `tipo_consentimiento`. Reusar `compartir_profesional` mezclaría a quien ya aceptó por un externo.
- **D3 Vínculo.** `vinculo_nutricionista` (id, socio_id, gimnasio_id, nutricionista_id, creado_en, terminado_en, motivo_fin, aperturas, ultimo_acceso_en). Índice único parcial por socio y cadena con `terminado_en is null`. No vence: es personal de la cadena y el socio corta cuando quiere. `motivo_fin` es para soporte y no lo ve nadie del gimnasio.
- **D4 Una sola puerta.** `privado.vinculo_valido(v)` revisa todo lo de la spec en cada pedido; ninguna RPC del nutricionista arma su propia condición. Fallo = `null` o `SIN_PERMISO`, sin distinguir «no existe» de «no te eligió».
- **D5 RPC, sin políticas RLS nuevas para el staff.** Igual que C-33 D1. RLS forzada en las tres tablas; el socio lee las suyas (sin borradores) y el nutricionista solo por RPC `security definer`.
- **D6 Modelo de la dieta.** `dieta` (id, socio_id, gimnasio_id, autor_id nullable, nombre, indicaciones, estado `borrador | publicada | archivada`, version, publicada_en, creada_en, actualizada_en) y `dieta_item` (id, dieta_id, dia 1–7, momento, orden, alimento_id nullable, porcion_id nullable, cantidad_porciones, gramos, nombre, kcal, proteinas_g, carbohidratos_g, grasas_g, nota). Índices únicos parciales: un borrador y una publicada por socio y cadena. Tablas y no jsonb: se validan con restricciones y se exportan.
- **D7 Guardado entero.** `guardar_dieta(socio, dieta jsonb, version)` reemplaza los ítems en una transacción y `publicar_dieta(socio, version)` archiva la anterior. `version` detecta dos pestañas (`DIETA_CAMBIADA`). Editar una publicada crea un borrador a partir de ella.
- **D8 Valores.** La base congela kcal y macros reusando la función del registro de comidas (RN-NU-06), sin fórmulas nuevas. Los totales por comida y día salen de `packages/shared`, con tests (regla dura 6).
- **D9 Metas.** `guardar_meta_nutricionista` comparte el cuerpo con `guardar_meta_profesional` y usa `origen = 'profesional'` con `editada_por`. No se derivan de la dieta: el editor muestra el total del día contra la meta y el nutricionista decide.
- **D10 Cortes.** Retirar cualquiera de los dos consentimientos, revocar el tutor, la baja del socio y la baja de la membresía de nutricionista terminan el vínculo y borran el borrador. Quitar una sede en común no lo termina: bloquea el acceso mientras no compartan sede.
- **D11 Avisos.** Tipos nuevos en `notificacion`, sin contenido (RN de push). El texto lo arma la app.
- **D12 Nada para el gimnasio.** Las métricas, Socios y Equipo no cuentan vínculos ni dietas. La confirmación de baja avisa sin número.
- **D13 Sin conexión.** La app guarda en SQLite la última dieta publicada, por usuario y cadena, y la borra al cerrar sesión o borrar la cuenta. Ver, no editar.

## Risks / Trade-offs

- [La nutricionista copia datos fuera de la app] → inevitable; aviso al elegir y en la ficha.
- [Agregar un rol rompe un `case` o una lista de roles] → revisar todos los usos de `rol_membresia` en SQL, web y móvil; pgTAP por rol.
- [Dieta con valores distintos del diario por correcciones del catálogo] → esperado, valores congelados; cada guardado recalcula.
- [Consejo de salud a través de la app] → el texto dice que la dieta la define el nutricionista, no la plataforma; revisión legal en C-49.
- [Armar 7 días es lento] → copiar día a otros y copiar comida; plantillas en un change futuro si lo piden.

## Migration Plan

Dos migraciones aditivas (enums; tablas, RPC y cambios de funciones). Sin datos previos. Vuelta atrás: quitar tablas y RPC y restaurar funciones; los valores de enum quedan sin uso.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-16)
- Mockups: `mockups/`
- Approval: approved (2026-12-16, by user)
- Preview: rendered (2026-12-16, `mockups/previews/`)
- Visual verify: passed (2026-12-16): capturas en mockups/verify/; diferencias menores: el buscador de alimentos se cierra al agregar (el mockup lo dejaba abierto con «Listo»)
