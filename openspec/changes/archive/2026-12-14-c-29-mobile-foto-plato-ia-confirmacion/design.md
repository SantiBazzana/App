# Design

## Context

- `foto_comida` + bucket privado (C-27) y `analizar-foto` (C-28) ya existen. `resultadoAnalisisIaSchema` define la propuesta que lee la app.
- La política `item_registro_comida_insert` exige `origen <> 'ia'`: el teléfono no puede crear ítems de IA.
- `foto_comida` no guarda a qué día ni momento iba la foto.
- `mis_notificaciones` excluye `analisis_ia` hasta este change (C-28, D9).
- `gimnasio.ia_habilitada` es legible por los miembros. `mi_cuota_ia.habilitada` es falso también sin `fotos_ia`, así que no sirve para decidir si mostrar el acceso.
- Governance MEDIO. La migración toca datos de nutrición: se revisa con las decisiones de abajo.

## Goals / Non-Goals

**Goals:** US-060 completa sin dependencias nuevas; nada se guarda sin confirmar.
**Non-Goals:** galería (C-30), benchmark (C-28b), sacar fotos sin conexión, editar la foto.

## Decisions

### D1 · Entrada desde "Agregar"
Botón principal "Foto del plato" arriba de la pantalla "Agregar" de un momento, que ya trae fecha y momento. *Alternativa:* un botón en cada momento del diario; suma ruido a la pantalla más usada.

### D2 · Flujo y rutas
`nutricion/foto` (elegir, vista previa, analizando) → `nutricion/foto-resultado?fotoId=` (resultado y estados). El consentimiento usa `otorgar(["fotos_ia"])` y muestra el texto versionado de `packages/shared/src/legal`, sin reescribirlo. Compresión con `expo-image-manipulator` usando `LADO_MAXIMO_FOTO_IA_PX` y `CALIDAD_JPEG_FOTO_IA`. Orden: insertar `foto_comida` (id del teléfono) → subir → `analizar-foto`. Si la subida falla, se borra la fila.

### D3 · Día y momento de la foto en la base
`foto_comida.fecha_local` y `foto_comida.momento` (opcionales, con grant de insert). Permiten retomar el análisis después, también tras cerrar la app. *Alternativa:* guardarlo en el teléfono; se pierde al reinstalar o cambiar de equipo.

### D4 · `confirmar_comida_ia`
RPC `security definer` `(p_foto, p_fecha, p_momento, p_items)`. Valida: foto propia, sin vincular, análisis `ok`, `puede_escribir_nutricion`. Crea o reutiliza la comida del momento, inserta los ítems y vincula la foto en una transacción. Ítems con `alimentoId`: el trigger de C-20 calcula nombre y valores desde la base. Ítems sin alimento: nombre y valores del teléfono (como la carga rápida), con `origen = 'ia'` y `confianza_ia`. La política RLS no cambia.
*Alternativa:* que el servidor recalcule los estimados desde `respuesta_json`; más estricto, pero duplica en SQL el cálculo por gramos (regla dura 6) para datos que solo ve su dueño y que igual puede cargar a mano.

### D5 · Momento que ya tiene foto
`foto_comida` admite una foto por comida. Si el momento ya tiene una, los ítems se suman y la foto nueva queda marcada como descartada (`descartada_en`) y el teléfono borra su archivo con la respuesta de la RPC; la fila la borra la limpieza de 24 h, para que no se devuelva la cuota. La app lo avisa antes de guardar. *Alternativa:* permitir varias fotos por comida cambia C-27 y la exportación; queda para C-30 si hace falta.

### D6 · Preguntas por lo invisible
Obligatorias (tres respuestas "No" / "Sí"). "Sí" abre el buscador con "aceite", "mayonesa" o "azúcar" ya escrito; el socio elige alimento y cantidad. *Alternativa:* cantidades típicas con un toque; más rápido, pero requiere definir y mantener qué alimento y cuántos gramos son "típicos".

### D7 · "Fotos por revisar" y bandeja
RPC `fotos_por_revisar(p_gimnasio)` (propias, sin vincular, último análisis no `error`, 24 h: el mismo plazo de la limpieza de C-27). Tarjeta arriba del diario. La bandeja deja de excluir `analisis_ia`; texto desde i18n según el estado.

### D8 · Borrador
Las ediciones del resultado viven en memoria de la pantalla. Al salir y volver se parte otra vez de la propuesta.

### D9 · Cálculos
`packages/shared/src/ia-fotos/confirmacion.ts`: escalar valores por gramos, totales, ítems para la RPC. Con tests.

## Risks / Trade-offs

- La cámara y la compresión no se prueban en CI → la lógica queda pura y probada; prueba manual en el teléfono con el proveedor `simulado`.
- Sin modelo real hasta C-28b → en producción la app recibe `IA_NO_CONFIGURADA` y ofrece carga manual.
- Expo Go contra Supabase local necesita la IP de la PC → ya se usó en C-16 y C-22.

## Migration Plan

Una migración aditiva; los tipos se regeneran con `pnpm db:types`. Volver atrás es revertir la app: las columnas y RPC nuevas no molestan.

## Open Questions

Ninguna. El usuario aprobó los mockups y D1, D3–D8 el 2026-12-14.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-14)
- Mockups: `mockups/`
- Approval: approved (2026-12-14, by user)
- Preview: rendered (2026-12-14, `mockups/previews/`)
- Visual verify: passed (2026-12-14, `mockups/verify/`, web exportada contra Supabase local). Vistas a 390×844: agregar, consentimiento, elegir, vista previa, resultado, preguntas, sumar, momento con foto, reintentando, sin alimentos, error, límite, por revisar y bandeja; a 1440×900: agregar, resultado y por revisar. Sin ver: analizando, sin conexión y hoja de gramos (cubierta por tests la última). Diferencias menores: el aviso del momento dice "Almuerzo: ya hay una foto" y la carga rápida conserva su etiqueta anterior.
