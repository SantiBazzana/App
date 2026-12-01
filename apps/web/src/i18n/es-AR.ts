// Textos del panel web en español rioplatense (regla dura 10).
// El módulo de i18n completo llega con el panel (C-35).
export const textos = {
  app: {
    titulo: "Panel del gimnasio",
    descripcion: "Panel web para administradores y entrenadores.",
    logoProvisorio: "Logo provisorio de la plataforma",
  },
  acceso: {
    email: "Email",
    contrasena: "Contraseña",
    mostrar: "Mostrar",
    ocultar: "Ocultar",
    ingresoTitulo: "Ingresá al panel",
    ingresar: "Ingresar",
    ingresando: "Ingresando…",
    olvide: "Olvidé mi contraseña",
    recuperarTitulo: "Recuperá tu contraseña",
    recuperarTexto: "Escribí tu email y te mandamos un código para crear una contraseña nueva.",
    mandarCodigo: "Mandarme un código",
    enviando: "Enviando…",
    siRegistrado: "Si el email está registrado, te mandamos un código.",
    codigo: "Código de 6 dígitos",
    contrasenaNueva: "Contraseña nueva",
    cambiarContrasena: "Cambiar contraseña",
    cambiando: "Cambiando…",
    volverAlIngreso: "Volver al ingreso",
  },
  erroresAuth: {
    credenciales: "El email o la contraseña no son correctos.",
    "sin-verificar": "Te falta confirmar tu email. Confirmalo desde la app de tu gimnasio y volvé a ingresar.",
    codigo: "El código no es válido o venció. Pedí uno nuevo.",
    limite: "Demasiados intentos. Esperá unos minutos y probá de nuevo.",
    "contrasena-debil": "La contraseña necesita 8 o más caracteres, con letras y números.",
    red: "No hay conexión. Revisá tu internet y probá de nuevo.",
    desconocido: "Algo salió mal. Probá de nuevo en un rato.",
    cancelado: "",
  },
  panel: {
    cerrarSesion: "Cerrar sesión",
    prontoTitulo: "El panel llega pronto",
    prontoTexto: "Ya podés ingresar. La gestión de socios, rutinas y desafíos se suma en las próximas versiones.",
  },
} as const;
