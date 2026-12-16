import { colorDeLaApp, pantallaSegun, recargarAlVolver, servicioDeLaApp } from "./reglas-cadena-de-la-app";

const CLIENTE = "#ff7a3d";

describe("Requirement: Color de la cadena activa (color de la app)", () => {
  it("Cadena con color propio válido: usa el de la plataforma", () => {
    expect(colorDeLaApp("#4cc3ff", CLIENTE)).toBe("#4cc3ff");
  });

  it("Sin cadena activa (sin sesión): usa el color del build", () => {
    expect(colorDeLaApp(null, CLIENTE)).toBe(CLIENTE);
  });

  it("Color inválido en la plataforma: usa el color del build", () => {
    expect(colorDeLaApp("naranja", CLIENTE)).toBe(CLIENTE);
    expect(colorDeLaApp("#FFF", CLIENTE)).toBe(CLIENTE);
  });
});

describe("Qué pantalla corresponde (design D7)", () => {
  it("Mientras no se conoce el estado del servicio: cargando", () => {
    expect(pantallaSegun({ servicio: null, conSesion: false, membresia: "cargando", legal: "al-dia" })).toBe("cargando");
  });

  it("Cadena borrada: servicio finalizado, con o sin sesión", () => {
    expect(pantallaSegun({ servicio: "borrada", conSesion: false, membresia: "cargando", legal: "al-dia" })).toBe("servicio-finalizado");
    expect(pantallaSegun({ servicio: "borrada", conSesion: true, membresia: "si", legal: "al-dia" })).toBe("servicio-finalizado");
  });

  it("Cadena de baja (C-54): se puede entrar y queda en solo lectura, sin onboarding legal", () => {
    const servicio = servicioDeLaApp("baja");
    expect(servicio).toBe("suspendido");
    expect(pantallaSegun({ servicio, conSesion: false, membresia: "cargando", legal: "al-dia" })).toBe("publica");
    expect(pantallaSegun({ servicio, conSesion: true, membresia: "si", legal: "pendiente" })).toBe("pestanas");
    expect(servicioDeLaApp("activo")).toBe("activo");
    expect(servicioDeLaApp("borrada")).toBe("borrada");
    expect(servicioDeLaApp(null)).toBeNull();
  });

  it("Sin sesión: parte pública", () => {
    expect(pantallaSegun({ servicio: "activo", conSesion: false, membresia: "cargando", legal: "al-dia" })).toBe("publica");
  });

  it("Con sesión, mientras se busca la membresía: cargando", () => {
    expect(pantallaSegun({ servicio: "activo", conSesion: true, membresia: "cargando", legal: "al-dia" })).toBe("cargando");
  });

  it("Persona de otra cadena: sin membresía", () => {
    expect(pantallaSegun({ servicio: "activo", conSesion: true, membresia: "no", legal: "al-dia" })).toBe("sin-membresia");
  });

  it("Socio de la cadena, activa o suspendida: pestañas", () => {
    expect(pantallaSegun({ servicio: "activo", conSesion: true, membresia: "si", legal: "al-dia" })).toBe("pestanas");
    expect(pantallaSegun({ servicio: "suspendido", conSesion: true, membresia: "si", legal: "al-dia" })).toBe("pestanas");
  });
});

describe("Requirement: Términos y privacidad obligatorios (C-06)", () => {
  it("Mientras se cargan los consentimientos: cargando", () => {
    expect(pantallaSegun({ servicio: "activo", conSesion: true, membresia: "si", legal: "cargando" })).toBe("cargando");
  });

  it("Primer ingreso o versión nueva: onboarding legal antes de las pestañas", () => {
    expect(pantallaSegun({ servicio: "activo", conSesion: true, membresia: "si", legal: "pendiente" })).toBe("onboarding-legal");
  });

  it("Cadena suspendida: no se pueden otorgar, así que muestra las pestañas en solo lectura", () => {
    expect(pantallaSegun({ servicio: "suspendido", conSesion: true, membresia: "si", legal: "pendiente" })).toBe("pestanas");
  });

  it("Sin membresía, el estado legal no importa", () => {
    expect(pantallaSegun({ servicio: "activo", conSesion: true, membresia: "no", legal: "pendiente" })).toBe("sin-membresia");
  });
});

describe("Requirement: Marca de la cadena desde la bienvenida (recarga al volver, C-37 D8)", () => {
  it("Color cambiado con la app abierta: al volver a primer plano se recarga", () => {
    expect(recargarAlVolver("active", 0, 61_000)).toBe(true);
  });

  it("dos vueltas dentro del minuto: una sola recarga", () => {
    expect(recargarAlVolver("active", 100_000, 130_000)).toBe(false);
  });

  it("al irse a segundo plano no recarga", () => {
    expect(recargarAlVolver("background", 0, 600_000)).toBe(false);
    expect(recargarAlVolver("inactive", 0, 600_000)).toBe(false);
  });
});
