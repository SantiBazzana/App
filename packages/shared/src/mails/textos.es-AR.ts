// Textos de los mails transaccionales, en español rioplatense (regla dura 10).
export const textosMail = {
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
  // C-36: alta de staff desde el panel del gimnasio.
  sumadoAlEquipo: {
    asunto: (cadena: string) => `Te sumaron al equipo de ${cadena}`,
    saludo: (nombre: string) => `Hola, ${nombre}`,
    roles: { entrenador: "entrenador", admin_sede: "admin de sede" },
    intro: (cadena: string, rol: string, sede: string) => `Te sumaron al equipo de ${cadena} como ${rol} en ${sede}.`,
    pasoNueva: "Para entrar al panel, creá tu contraseña: te vamos a mandar un código a este email para confirmar que es tuyo.",
    pasoExistente: "Entrá al panel con tu email y tu contraseña de siempre.",
    botonNueva: "Crear mi contraseña",
    botonExistente: "Ir al panel",
    pie: "Si no esperabas este mail, avisale a quien administra tu gimnasio.",
  },
} as const;
