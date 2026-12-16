# Proposal

## Why

Los gimnasios que tienen nutricionista propio hoy no pueden darle un lugar en la plataforma: el único acceso profesional es el de afuera, que invita cada socio por email (C-33) y solo mira el diario y ajusta metas. El usuario pidió que los nutricionistas **de la cadena** puedan asignarle una dieta a un socio (PA-21, C-55).

## What Changes

- Rol de personal nuevo, `nutricionista`, que trabaja en una o más sedes. Lo suman y lo quitan el Jefe de Administradores y el administrador de sede, igual que a un entrenador.
- El socio elige en la app a **un** nutricionista de los que atienden en sus sedes y acepta compartirle su registro de comidas y sus metas. Puede cortarlo cuando quiera.
- Sección nueva «Nutrición» en el panel, solo para nutricionistas: sus socios, la ficha de cada uno (diario, metas y dieta) y el armador de dietas.
- La dieta es un plan de 7 días con comidas por momento, cada una con alimentos y cantidades. Se guarda como borrador y se publica; el socio ve solo lo publicado.
- El nutricionista también guarda las metas de calorías y macros del socio.
- El socio ve su dieta en Nutrición, por día de la semana, y recibe un aviso cuando se la publican o la cambian.
- Ni los administradores ni los entrenadores ven quién tiene nutricionista, ni la dieta, ni el diario (regla dura 4).
- Versión nueva de la política de privacidad.

**Segunda parte, en otro change (C-55b):** cargar una comida de la dieta al diario con un toque; que el socio comparta también fotos de platos, peso, medidas y fotos de progreso; y habilitar «bajar grasa» a un menor.

## Capabilities

### New Capabilities
- `nutricionista-de-cadena`: vínculo entre el socio y su nutricionista, qué habilita, cuándo se corta y quién no lo ve.
- `dietas`: armado, borrador, publicación, contenido y vigencia de la dieta de un socio.
- `dieta-en-la-app`: elegir nutricionista, ver la dieta y dejar de compartir desde la app.

### Modified Capabilities
- `roles-y-alcance-por-sede`: rol `nutricionista`, su alta y su baja por sede.
- `equipo-y-sedes-del-gimnasio`: sumar y quitar nutricionistas desde Equipo.
- `panel-del-gimnasio`: el nutricionista entra al panel y ve Inicio y Nutrición.
- `registro-nutricional`: el nutricionista elegido puede leer el diario y las metas.
- `metas-nutricionales`: metas cargadas por el nutricionista de la cadena.
- `consentimientos`: consentimiento separado «compartir con el nutricionista de mi gimnasio».
- `datos-del-titular`: la dieta y el vínculo entran en la exportación y el borrado.

## Impact

- **Base**: dos migraciones (valores de enum; tablas `vinculo_nutricionista`, `dieta`, `dieta_item`, RPC y cambios en funciones de equipo, metas, consentimientos, tutor, baja, exportación y borrado), con pgTAP.
- **Shared**: esquemas Zod de la dieta, totales por comida y por día, textos legales, tipos regenerados.
- **Web**: rol en el panel, Equipo, sección Nutrición.
- **Móvil**: Nutrición, elegir nutricionista, dieta, Privacidad, bandeja y push.
- **KB**: roles, matriz, modelo de datos, reglas, flujos, PA-21 resuelta.
- **Legal**: texto provisorio, a validar en C-49.

Fuera de alcance: plantillas de dieta reutilizables, turnos o agenda, chat, dietas armadas por IA, PDF de la dieta y cobro de la consulta.
