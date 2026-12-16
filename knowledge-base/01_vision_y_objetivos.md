# Visión y Objetivos

> Fuente: `prompt_app_gimnasios.md` (raíz del repo).

## Propósito del sistema

Un SaaS multi-gimnasio para que los socios registren su entrenamiento y su alimentación y les resulte más fácil cumplir sus metas.

El producto se vende a gimnasios por suscripción. Cada gimnasio lo ofrece a sus socios con su propia marca (marca blanca): logo, colores y nombre de la app. Del lado del socio hay una app móvil (iOS y Android) para registrar entrenamientos y comidas. Del lado del gimnasio hay un panel web donde administradores y entrenadores gestionan socios, rutinas, ejercicios, desafíos y métricas de uso. Los datos de cada gimnasio están aislados de los de los demás.

Referencias de producto (solo la lógica de uso; no se copian textos, ilustraciones ni marcas):
- Entrenamiento: Hevy (rutinas, series, peso y repeticiones, columna "Anterior").
- Nutrición: Cal AI (foto del plato y estimación con IA) y MacroFactor (registro manual rápido).

## Objetivos por actor

| Actor | Objetivo principal | Objetivos secundarios |
|---|---|---|
| Socio | Registrar entrenamientos y comidas rápido, incluso sin señal | Ver su progreso, cumplir metas de calorías y macros, compartir datos con su entrenador o su nutricionista |
| Entrenador | Armar rutinas y asignarlas a sus socios | Seguir el progreso de los socios que lo autorizaron y dejarles comentarios |
| Administrador del gimnasio | Retener socios y dar valor agregado con una app propia | Gestionar socios, entrenadores, marca, ejercicios, máquinas y desafíos; detectar socios en riesgo de abandono |
| Profesional externo | Ver el diario del socio para acompañarlo | Ajustar metas de macros, siempre con permiso del socio (ver IN-01) |
| Superadministrador (dueño de la plataforma) | Vender y operar el SaaS | Alta y baja de gimnasios, planes, facturación, base global de ejercicios y alimentos |

## Alcance v1.0 (Fases 1 a 4)

**Fase 1 (MVP)**
- Registro, login (email y contraseña, Google, Apple) y alta al gimnasio por invitación (código o QR).
- Biblioteca de al menos 300 ejercicios, ejercicios personalizados, rutinas y carpetas.
- Sesión de entrenamiento en vivo con columna "Anterior", que funciona sin conexión.
- Historial y gráficos básicos de progreso.
- Registro manual de comidas con base de alimentos y alimentos personalizados.

**Fase 2**
- Foto del plato analizada con IA, con confirmación obligatoria.
- Galería "Mis comidas".
- Informe PDF y enlace de solo lectura para profesionales.
- Medidas corporales.

**Fase 3**
- Panel web del gimnasio, entrenadores, marca blanca, desafíos y métricas de retención.
- QR de máquinas como **módulo opcional** por cadena (RN-EJ-09).

**Fase 4**
- Lector de código de barras (Open Food Facts) y funciones sociales.
- ~~Integración con Apple Salud y Google Health Connect.~~ Descartado por el usuario el 2026-12-16 (C-47).
- Cobro de suscripciones a gimnasios: postergado para después del lanzamiento, con factura manual mientras tanto (C-48, 2026-12-16).

## Fuera de alcance

- Venta directa al consumidor final sin gimnasio (B2C). Se asume que todo socio pertenece a un gimnasio (ver SU-02).
- Gestión administrativa del gimnasio: cuotas de socios, control de acceso a la sede, turnos de clases.
- Prescripción médica o nutricional automática. La app no reemplaza la consulta con un profesional de la salud.
- Apple Salud, Google Health Connect y wearables (C-47 descartado, 2026-12-16).
- Chat en tiempo real entre socio y entrenador. Solo hay comentarios y avisos.
- Copiar contenido, imágenes o marcas de Hevy, Cal AI o MacroFactor.

## Métricas de éxito

- Socios activos por semana / socios dados de alta en el gimnasio.
- Entrenamientos registrados por socio activo por semana.
- Retención a 30, 60 y 90 días desde el alta.
- Porcentaje de sesiones creadas offline que se sincronizan sin perder series (objetivo: 100 %).
- Tiempo mediano para registrar una serie en la sesión en vivo (objetivo: menos de 3 segundos con una mano).
- Gimnasios clientes activos y churn mensual de gimnasios.
