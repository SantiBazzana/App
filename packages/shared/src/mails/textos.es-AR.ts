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
} as const;
