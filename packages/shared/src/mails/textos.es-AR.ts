// Textos de los mails transaccionales, en español rioplatense (regla dura 10).
export const textosMail = {
  // C-33: invitación de un socio a su profesional. Sin datos de salud en el asunto.
  invitacionProfesional: {
    asunto: (socio: string, app: string) => `${socio} te invitó a ver su registro en ${app}`,
    titulo: (socio: string) => `${socio} te invitó a ver su registro`,
    intro: (cadena: string) => `Te invitó desde la app de ${cadena}, para que la acompañes como profesional de la salud.`,
    ve: (cosas: string) => `Vas a poder ver: ${cosas}.`,
    puede: (accion: string) => `Vas a poder: ${accion}.`,
    dias: (dias: number) => `El acceso dura ${dias} días desde que lo aceptes, o menos si lo corta.`,
    paso: "Entrás con un código que te llega a este email, sin contraseña.",
    boton: "Abrir la invitación",
    vence: (fecha: string) => `El enlace sirve una sola vez y vence el ${fecha}.`,
    pie: (socio: string) => `Si no conocés a ${socio} o no esperabas este mail, ignorá este mensaje: sin tu código nadie ve nada.`,
  },
  invitacion: {
    asunto: (cadena: string, app: string) => `${cadena} te invita a ${app}`,
    saludo: (nombre: string) => `Hola, ${nombre}`,
    intro: (cadena: string, app: string) =>
      `${cadena} te invita a sumarte a ${app}, su app para registrar tus entrenamientos y comidas.`,
    paso1: (app: string) => `Descargá ${app} de tu tienda de aplicaciones.`,
    paso2: (email: string) => `Creá tu cuenta con este email: ${email}. Vas a entrar directo, sin escribir nada más.`,
    paso3: "Si ya tenés cuenta con otro email, escribí este código:",
    boton: "Ver cómo sumarme",
    vence: (fecha: string) => `El código es solo para vos y vence el ${fecha}.`,
    pie: (cadena: string) =>
      `Recibiste este mail porque ${cadena} te dio de alta como socio o socia. Si no lo esperabas, podés ignorarlo.`,
  },
  bienvenidaJefe: {
    asunto: (cadena: string) => `Ya sos Jefe de Administradores de ${cadena}`,
    saludo: (nombre: string) => `Hola, ${nombre}`,
    intro: (cadena: string) =>
      `Te sumamos como Jefe de Administradores de ${cadena}. Desde el panel vas a poder gestionar las sedes, los administradores y la marca.`,
    paso: "Para entrar, creá tu contraseña: te vamos a mandar un código a este email para confirmar que es tuyo.",
    boton: "Crear mi contraseña",
    yaTenes: "Si ya tenés contraseña, ingresá al panel con este email.",
    pie: "Si no esperabas este mail, podés ignorarlo.",
  },
  // C-52: autorización del tutor de un menor. Sin datos de salud en el asunto.
  pedidoTutor: {
    asunto: (nombre: string, app: string) => `${nombre} te pide una autorización en ${app}`,
    titulo: (nombre: string) => `${nombre} te pide una autorización`,
    intro: (nombre: string, cadena: string) =>
      `${nombre} quiere registrar sus comidas en la app de ${cadena} y, como es menor de 18 años, necesita que lo autorices. No hace falta que seas socio ni que crees una cuenta.`,
    boton: "Ver el pedido",
    vence: "El enlace vence en 72 horas y sirve una sola vez.",
    pie: (nombre: string) => `Si no conocés a ${nombre} o no sos responsable de esa persona, ignorá este mail.`,
  },
  tutorAutorizado: {
    asunto: (nombre: string) => `Autorizaste a ${nombre}`,
    titulo: "Quedó autorizado",
    intro: (nombre: string, cadena: string) => `Autorizaste a ${nombre} a registrar sus comidas en la app de ${cadena}.`,
    revocar: "Si cambiás de idea, podés revocar la autorización cuando quieras.",
    boton: "Revocar la autorización",
    pie: "Guardá este mail: el enlace de arriba es el que sirve para revocar.",
  },
  // C-36: alta de staff desde el panel del gimnasio.
  sumadoAlEquipo: {
    asunto: (cadena: string) => `Te sumaron al equipo de ${cadena}`,
    saludo: (nombre: string) => `Hola, ${nombre}`,
    roles: { entrenador: "entrenador", admin_sede: "admin de sede", nutricionista: "nutricionista" },
    intro: (cadena: string, rol: string, sede: string) => `Te sumaron al equipo de ${cadena} como ${rol} en ${sede}.`,
    pasoNueva: "Para entrar al panel, creá tu contraseña: te vamos a mandar un código a este email para confirmar que es tuyo.",
    pasoExistente: "Entrá al panel con tu email y tu contraseña de siempre.",
    botonNueva: "Crear mi contraseña",
    botonExistente: "Ir al panel",
    pie: "Si no esperabas este mail, avisale a quien administra tu gimnasio.",
  },
} as const;
