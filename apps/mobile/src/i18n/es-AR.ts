// Textos de la app del socio en español rioplatense (regla dura 10).
// Las etiquetas de valores del dominio (roles, objetivos, unidades) vienen de @app/shared.
export const textos = {
  app: {
    cargando: "Cargando…",
  },
  bienvenida: {
    titulo: "Entrená y comé mejor, con tu gimnasio",
    subtitulo:
      "Registrá tus entrenamientos y tus comidas, seguí tu progreso y compartilo con tu entrenador.",
    ingresar: "Ingresar",
    tengoCodigo: "Tengo un código de invitación",
    legal: "Al continuar aceptás los términos y la política de privacidad.",
    logoProvisorio: "Logo provisorio de la plataforma",
  },
  ingresoDesarrollo: {
    titulo: "Ingreso de desarrollo",
    aviso: "Solo en builds de desarrollo, con los usuarios ficticios del seed. El login real llega en C-05.",
    email: "Email",
    contrasena: "Contraseña",
    ingresar: "Ingresar",
    error: "No pudimos ingresar. Revisá el email y la contraseña.",
  },
  unidades: {
    kg: "kg",
    lb: "lb",
  },
  pestanas: {
    inicio: "Inicio",
    entrenamiento: "Entrenamiento",
    nutricion: "Nutrición",
    perfil: "Perfil",
  },
  inicio: {
    saludo: "Hola, {nombre}",
    saludoSinNombre: "Hola",
    estaSemana: "Esta semana",
    entrenamientos: "entrenamientos",
    semanasDeRacha: "semanas de racha",
    volumen: "volumen",
    vacioTitulo: "Todavía no entrenaste esta semana",
    vacioTexto: "Cuando registres tus entrenamientos vas a ver acá tu semana, tu racha y tus récords.",
    empezar: "Empezar entrenamiento",
  },
  entrenamiento: {
    titulo: "Entrenamiento",
    empezarVacio: "+ Empezar entrenamiento vacío",
    misRutinas: "Mis rutinas",
    vacioTitulo: "Todavía no tenés rutinas",
    vacioTexto:
      "Armá la tuya o elegí una plantilla de tu gimnasio. Las que te asigne tu entrenador también van a aparecer acá.",
    crearRutina: "Crear rutina",
    explorar: "Explorar plantillas",
  },
  nutricion: {
    titulo: "Nutrición",
    vacioTitulo: "Configurá tus objetivos",
    vacioTexto:
      "Respondé 6 preguntas y calculamos cuántas calorías y macros necesitás por día. Después las podés ajustar.",
    configurar: "Configurar mis objetivos",
    avisoProfesional: "Esta app no reemplaza la consulta con un profesional de la salud.",
  },
  perfil: {
    miGimnasio: "Mi gimnasio",
    cambiarGimnasio: "Cambiar de gimnasio",
    misSedes: "Mis sedes",
    sinSedes: "Sin sedes todavía",
    sinGimnasio: "Todavía no sos parte de ningún gimnasio",
    preferencias: "Preferencias",
    unidadPeso: "Unidad de peso",
    tema: "Tema",
    temaOscuro: "Oscuro",
    temaClaro: "Claro",
    tamanoTexto: "Tamaño de texto",
    tamanos: { chico: "A−", normal: "A", grande: "A+", muyGrande: "A++" },
    tamanosAccesibles: { chico: "Chico", normal: "Normal", grande: "Grande", muyGrande: "Muy grande" },
    privacidad: "Privacidad y consentimientos",
    cerrarSesion: "Cerrar sesión",
  },
  cambiarGimnasio: {
    titulo: "Cambiar de gimnasio",
    aviso:
      "Tus entrenamientos, comidas y medidas te acompañan en todos tus gimnasios. Las rutinas y desafíos son de cada gimnasio.",
    sedesDe: "{rol} · {sedes}",
  },
} as const;
