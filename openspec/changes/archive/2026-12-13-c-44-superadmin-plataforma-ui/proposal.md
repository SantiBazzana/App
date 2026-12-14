# Proposal

## Why

La sección `(plataforma)` que dejó C-08 alcanza para dar de alta un cliente, pero el dueño de la plataforma todavía no puede operar el negocio sin tocar la base: no puede decir qué cadenas tienen análisis de comidas con IA, no puede dar de baja una cadena de forma controlada, no puede corregir un ejercicio o un alimento de la base global, y no tiene dónde mirar los consentimientos de los socios (US-090, US-091, RN-TE-04). C-44 completa esa sección.

El modelo comercial es el del usuario (2026-12-13): no hay planes elegibles ni límite de socios. El dueño le construye a cada cadena la app a medida, y lo único que cambia entre clientes es si la app tiene o no análisis de fotos con IA. Eso reemplaza la idea de "planes y límites" de PA-18, que se cierra con esta decisión.

## What Changes

- **IA por cadena**: un interruptor "Análisis de comidas con IA" en el detalle de la cadena, igual que el de máquinas. Encendido, cada socio puede analizar hasta 3 fotos por día (tope fijo y común a todas las cadenas). El alta de una cadena, por pantalla y por comando, también lo pide. Desaparecen el selector de plan, el plan de la lista y el campo `limite_ia_diario`.
- **Baja de una cadena**: además de suspender y reactivar, el superadmin puede dar de baja una cadena. La baja deja la cadena en solo lectura y no borra nada; se confirma escribiendo el identificador (slug) y se puede revertir. El borrado real queda en C-54. Las cadenas dadas de baja se ocultan de la lista detrás de un filtro.
- **Estado de cadenas con reglas**: hoy la base acepta cualquier cambio de estado. Pasa a aceptar solo activo ⇄ suspendido; la baja y su reversión tienen operaciones propias.
- **Base global de ejercicios** (US-091): pantalla para crear, editar y borrar de forma lógica (`borrado_en`) los ejercicios globales. Lo que se edita en la plataforma queda marcado y el importador de C-10 ya no lo pisa.
- **Base global de alimentos** (US-091): lo mismo para los alimentos globales (fuente `plataforma`, macros y porciones), con la marca de "verificado". El importador de C-21 respeta lo editado.
- **Auditoría de consentimientos**, solo lectura: totales por cadena (vigentes y retirados por tipo y versión del texto) y búsqueda de una persona por su email exacto, con su historial completo, incluidos IP y navegador, que son la prueba. Cada búsqueda queda en el registro de acciones, sin guardar el email.
- Todas las acciones nuevas quedan en el registro de acciones de la plataforma.
- Fuera de alcance: cobro y precios (C-48; el precio por socio lo maneja el dueño por contrato), la cuota diaria de IA y el análisis en sí (C-27, C-28), el borrado real de una cadena (C-54), imágenes de ejercicios (PA-04), importar archivos desde la pantalla (siguen los comandos `tools:`).

## Capabilities

### New Capabilities
- `catalogo-global`: ABM de los ejercicios y alimentos globales desde la plataforma y su relación con los importadores.
- `auditoria-de-consentimientos`: lectura de consentimientos por cadena y por persona, con registro de cada consulta.

### Modified Capabilities
- `plataforma-superadmin`: alta y estado de cadenas (sin plan, con IA, con baja), interruptor de IA, baja reversible y navegación nueva.

## Impact

- **Base**: una migración. Columnas `gimnasio.ia_habilitada` y `editado_en_plataforma` en `ejercicio` y `alimento`; se elimina `gimnasio.limite_ia_diario`; se amplía el check de `accion_plataforma`; RPC de IA, baja y reactivación, ABM de ejercicios y alimentos globales y auditoría. `admin_plataforma_crear_cadena` cambia de firma (sin plan, con IA) y `admin_plataforma_cambiar_plan` se elimina. Los importadores `importar_ejercicios` e `importar_alimentos` saltean lo marcado. Las tablas `plan` y `gimnasio.plan_id` quedan sin uso, sin migración destructiva. pgTAP de acceso cruzado entre roles y de solo lectura de una cadena dada de baja.
- **Web** (`apps/web`, sección `(plataforma)`): lista con filtro de bajas, detalle con interruptor de IA y baja, pantallas Ejercicios, Alimentos y Consentimientos, navegación lateral. Se quitan el selector de plan de `FormMarca` y `FormNuevaCadena`.
- **CLI** `tools/crear-gimnasio.ts`: se quita `--plan` y se suma `--ia`.
- **`packages/shared`**: esquemas Zod de los formularios, el tope de 3 análisis por día como constante, tipos regenerados.
- **Governance**: ALTO (datos personales de consentimientos, configuración que afecta datos de usuarios). Visual: mockups aprobados antes de `apply`.
- Cierra PA-18 con la decisión de arriba y avisa a C-27 que el tope es 3 y que se enciende por cadena.
