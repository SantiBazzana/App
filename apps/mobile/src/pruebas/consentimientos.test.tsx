import AsyncStorage from "@react-native-async-storage/async-storage";
import { versionVigente } from "@app/shared";
import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { precargarApp, TIEMPO_PRECARGA_MS } from "./precargar-app";

// Consentimientos (C-06) con el router real. La base se simula: las RPC otorgar y retirar
// cambian las filas vigentes como lo hace la migración (sus reglas se prueban con pgTAP).

type Fila = { tipo: string; version_texto: string; otorgado_en: string };
type Escucha = (evento: string, sesion: unknown) => void;
const mockEstado: {
  sesion: unknown;
  escuchas: Set<Escucha>;
  servicio: string;
  vigentes: Fila[];
  perfil: { fecha_nacimiento: string | null; tutor_autorizado_en: string | null; entrenos_visibles_entrenador?: boolean };
  actualizaciones: { tabla: string; valores: Record<string, unknown> }[];
  rpcs: { funcion: string; args: Record<string, unknown> }[];
  errorOtorgar: string | null;
} = { sesion: null, escuchas: new Set(), servicio: "activo", vigentes: [], perfil: { fecha_nacimiento: null, tutor_autorizado_en: null }, actualizaciones: [], rpcs: [], errorOtorgar: null };

jest.mock("@/lib/supabase", () => {
  const MEMBRESIA = {
    rol: "socio",
    gimnasio: { id: "norte", slug: "cadena-norte", nombre: "Cadena Norte", nombre_app: null, color_acento: "#ff7a3d" },
    membresia_sede: [{ baja_en: null, sede: { id: "c", nombre: "Centro" } }],
  };
  const consulta = (tabla: string) => {
    const q = {
      select: () => q,
      order: () => q,
      eq: () => q,
      is: () => q,
      in: () => q,
      update: (valores: Record<string, unknown>) => {
        mockEstado.actualizaciones.push({ tabla, valores });
        return q;
      },
      maybeSingle: () =>
        Promise.resolve({
          data: tabla === "perfil_cadena" ? { nombre: "Santiago", apellido: "Socio", unidad_peso: "kg", tema: "oscuro", tamano_texto: 1, entrenos_visibles_entrenador: false, ...mockEstado.perfil } : null,
          error: null,
        }),
      then: (ok: (r: unknown) => unknown) =>
        Promise.resolve({
          data: tabla === "membresia" ? [MEMBRESIA] : tabla === "consentimiento" ? [...mockEstado.vigentes] : [],
          error: null,
        }).then(ok),
    };
    return q;
  };
  const rpc = (funcion: string, args: Record<string, unknown> = {}) => {
    mockEstado.rpcs.push({ funcion, args });
    if (funcion === "estado_servicio") return Promise.resolve({ data: mockEstado.servicio, error: null });
    if (funcion === "otorgar_consentimiento") {
      if (mockEstado.errorOtorgar) return Promise.resolve({ data: null, error: { message: mockEstado.errorOtorgar } });
      mockEstado.vigentes = mockEstado.vigentes.filter((f) => f.tipo !== args.p_tipo);
      mockEstado.vigentes.push({ tipo: String(args.p_tipo), version_texto: String(args.p_version), otorgado_en: "2026-12-01T15:00:00Z" });
    }
    if (funcion === "retirar_consentimiento") mockEstado.vigentes = mockEstado.vigentes.filter((f) => f.tipo !== args.p_tipo);
    return Promise.resolve({ data: null, error: null });
  };
  return {
    supabase: {
      from: (tabla: string) => consulta(tabla),
      rpc,
      auth: {
        getSession: () => Promise.resolve({ data: { session: mockEstado.sesion } }),
        onAuthStateChange: (cb: Escucha) => {
          mockEstado.escuchas.add(cb);
          return { data: { subscription: { unsubscribe: () => mockEstado.escuchas.delete(cb) } } };
        },
        signOut: () => Promise.resolve({ error: null }),
        refreshSession: () => Promise.resolve({ error: null }),
        startAutoRefresh: () => Promise.resolve(),
        stopAutoRefresh: () => Promise.resolve(),
      },
    },
  };
});

const fila = (tipo: "terminos" | "privacidad" | "registro_nutricional" | "compartir_entrenador", version = versionVigente(tipo)): Fila => ({
  tipo,
  version_texto: version,
  otorgado_en: "2026-11-30T15:00:00Z",
});
const legalAlDia = () => [fila("terminos"), fila("privacidad")];
const otorgados = () => mockEstado.rpcs.filter((r) => r.funcion === "otorgar_consentimiento").map((r) => r.args.p_tipo);

beforeAll(precargarApp, TIEMPO_PRECARGA_MS);

beforeEach(async () => {
  await AsyncStorage.clear();
  mockEstado.sesion = { user: { id: "u1", email: "socio.centro@ejemplo.test" } };
  mockEstado.escuchas.clear();
  mockEstado.servicio = "activo";
  mockEstado.vigentes = [];
  mockEstado.perfil = { fecha_nacimiento: "1996-01-15", tutor_autorizado_en: null };
  mockEstado.rpcs = [];
  mockEstado.errorOtorgar = null;
});

const abrir = () => renderRouter("./src/app", { initialUrl: "/" });
const irA = async (pestana: string) => fireEvent.press(await screen.findByRole("tab", { name: pestana }));

describe("Requirement: Términos y privacidad obligatorios", () => {
  it("Primer ingreso: ve el onboarding antes de las pestañas", async () => {
    await abrir();
    expect(await screen.findByTestId("antes-de-empezar")).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.getByRole("button", { name: "Empezar" }).props.accessibilityState.disabled).toBe(true);
  });

  it("Versión nueva: aceptó una anterior y se le piden de nuevo", async () => {
    mockEstado.vigentes = [fila("terminos", "v0"), fila("privacidad")];
    await abrir();
    expect(await screen.findByTestId("antes-de-empezar")).toBeTruthy();
  });

  it("Privacidad nueva (C-42): quien aceptó la anterior la tiene que aceptar de nuevo", async () => {
    mockEstado.vigentes = [fila("terminos"), fila("privacidad", "2026-12-provisorio-1")];
    await abrir();
    expect(await screen.findByTestId("antes-de-empezar")).toBeTruthy();
  });

  it("Al día: entra directo a las pestañas", async () => {
    mockEstado.vigentes = legalAlDia();
    await abrir();
    expect(await screen.findAllByRole("tab")).toHaveLength(5);
  });

  it("Cadena suspendida sin aceptar: pestañas en solo lectura (no se puede otorgar)", async () => {
    mockEstado.servicio = "suspendido";
    await abrir();
    expect(await screen.findAllByRole("tab")).toHaveLength(5);
  });

  it("Texto completo: abre los términos con la marca de provisorio y la versión", async () => {
    await abrir();
    await fireEvent.press(await screen.findByText("Términos y condiciones"));
    expect(await screen.findByText("Texto provisorio")).toBeTruthy();
    expect(screen.getByText(/Versión 2026-12-provisorio-2/)).toBeTruthy();
    expect(screen.getByText("Qué es esta app")).toBeTruthy();
    expect(screen.getByText("Rutinas que armás vos")).toBeTruthy();
  });
});

describe("Requirement: Consentimientos separados y opcionales", () => {
  it("Onboarding sin aceptar opcionales: entra con solo términos y privacidad", async () => {
    await abrir();
    await fireEvent.press(await screen.findByTestId("acepto-legal"));
    await fireEvent.press(screen.getByRole("button", { name: "Empezar" }));
    expect(await screen.findAllByRole("tab")).toHaveLength(5);
    expect(otorgados()).toEqual(["terminos", "privacidad"]);
  });

  it("Los opcionales arrancan apagados; el elegido se guarda junto con los términos", async () => {
    await abrir();
    const entrenador = await screen.findByTestId("opcional-compartir_entrenador");
    for (const tipo of ["registro_nutricional", "fotos_ia", "compartir_entrenador", "compartir_profesional"]) {
      expect(screen.getByTestId(`opcional-${tipo}`).props.value).toBe(false);
    }
    await fireEvent(entrenador, "valueChange", true);
    await fireEvent.press(screen.getByTestId("acepto-legal"));
    await fireEvent.press(screen.getByRole("button", { name: "Empezar" }));
    await screen.findAllByRole("tab");
    expect(otorgados()).toEqual(["terminos", "privacidad", "compartir_entrenador"]);
  });

  it("Error al guardar: lo muestra y se queda en el onboarding", async () => {
    mockEstado.errorOtorgar = "algo raro";
    await abrir();
    await fireEvent.press(await screen.findByTestId("acepto-legal"));
    await fireEvent.press(screen.getByRole("button", { name: "Empezar" }));
    expect(await screen.findByText(/No pudimos guardar el cambio/)).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
  });
});

describe("Requirement: Retiro en cualquier momento", () => {
  it("Retirar compartir con el entrenador: pide confirmación y lo retira", async () => {
    mockEstado.vigentes = [...legalAlDia(), fila("compartir_entrenador")];
    await abrir();
    await irA("Perfil");
    await fireEvent.press(await screen.findByTestId("ir-privacidad"));
    const interruptor = await screen.findByTestId("privacidad-compartir_entrenador");
    expect(interruptor.props.value).toBe(true);
    expect(screen.getByText(/solo entrenamientos/)).toBeTruthy();

    await fireEvent(interruptor, "valueChange", false);
    expect(await screen.findByText("¿Dejar de compartir con tu entrenador?")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("confirmar-retiro"));

    await waitFor(() => expect(screen.getByTestId("privacidad-compartir_entrenador").props.value).toBe(false));
    expect(mockEstado.rpcs).toContainEqual({ funcion: "retirar_consentimiento", args: { p_gimnasio: "norte", p_tipo: "compartir_entrenador" } });
  });

  it("Cancelar la confirmación no retira nada", async () => {
    mockEstado.vigentes = [...legalAlDia(), fila("compartir_entrenador")];
    await abrir();
    await irA("Perfil");
    await fireEvent.press(await screen.findByTestId("ir-privacidad"));
    await fireEvent(await screen.findByTestId("privacidad-compartir_entrenador"), "valueChange", false);
    await fireEvent.press(await screen.findByRole("button", { name: "Cancelar" }));
    expect(mockEstado.rpcs.some((r) => r.funcion === "retirar_consentimiento")).toBe(false);
    expect(screen.getByTestId("privacidad-compartir_entrenador").props.value).toBe(true);
  });

  it("Encender en Privacidad otorga al instante con la versión vigente", async () => {
    mockEstado.vigentes = legalAlDia();
    await abrir();
    await irA("Perfil");
    await fireEvent.press(await screen.findByTestId("ir-privacidad"));
    await fireEvent(await screen.findByTestId("privacidad-fotos_ia"), "valueChange", true);
    await waitFor(() => expect(screen.getByTestId("privacidad-fotos_ia").props.value).toBe(true));
    expect(mockEstado.rpcs).toContainEqual({
      funcion: "otorgar_consentimiento",
      args: { p_gimnasio: "norte", p_tipo: "fotos_ia", p_version: versionVigente("fotos_ia") },
    });
  });
});

describe("Requirement: Aviso de salud visible (C-26)", () => {
  it("Privacidad muestra el aviso de salud, debajo de los documentos", async () => {
    mockEstado.vigentes = legalAlDia();
    await abrir();
    await irA("Perfil");
    await fireEvent.press(await screen.findByTestId("ir-privacidad"));
    expect(await screen.findByText(/no reemplaza la consulta con un médico/)).toBeTruthy();
  });
});

describe("Requirement: Nutrición con consentimiento", () => {
  it("Sin consentimiento: ve que tiene que activarlo y lo activa ahí mismo", async () => {
    mockEstado.vigentes = legalAlDia();
    await abrir();
    await irA("Nutrición");
    expect(await screen.findByText("Activá el registro nutricional")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Activar" }));
    expect(await screen.findByRole("button", { name: "Configurar mis objetivos" })).toBeTruthy();
    expect(otorgados()).toEqual(["registro_nutricional"]);
  });
});

describe("Requirement: Nutrición bloqueada para menores sin autorización", () => {
  beforeEach(() => {
    mockEstado.vigentes = legalAlDia();
    mockEstado.perfil = { fecha_nacimiento: "2011-06-10", tutor_autorizado_en: null };
  });

  it("Socio menor: Nutrición bloqueada, sin botón para activar", async () => {
    await abrir();
    await irA("Nutrición");
    const bloqueada = await screen.findByTestId("nutricion-bloqueada");
    expect(within(bloqueada).getByText("Necesitás la autorización de tu tutor")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Activar" })).toBeNull();
  });

  it("Socio menor: en Privacidad el registro nutricional está deshabilitado, con el aviso", async () => {
    await abrir();
    await irA("Perfil");
    await fireEvent.press(await screen.findByTestId("ir-privacidad"));
    expect((await screen.findByTestId("privacidad-registro_nutricional")).props.disabled).toBe(true);
    expect(screen.getByTestId("aviso-menor")).toBeTruthy();
  });

  it("Con la autorización del tutor: puede activarlo", async () => {
    mockEstado.perfil = { fecha_nacimiento: "2011-06-10", tutor_autorizado_en: "2026-11-30T10:00:00Z" };
    await abrir();
    await irA("Nutrición");
    expect(await screen.findByRole("button", { name: "Activar" })).toBeTruthy();
  });
});

describe("Requirement: Visibilidad por defecto para el entrenador (C-17)", () => {
  const abrirPrivacidad = async () => {
    await abrir();
    await irA("Perfil");
    await fireEvent.press(await screen.findByTestId("ir-privacidad"));
  };

  it("Activar la preferencia: se guarda en el perfil de la cadena", async () => {
    mockEstado.vigentes = [...legalAlDia(), fila("compartir_entrenador")];
    await abrirPrivacidad();
    const interruptor = await screen.findByTestId("privacidad-entrenos-visibles");
    expect(interruptor.props.value).toBe(false);
    expect(interruptor.props.disabled).toBe(false);
    await fireEvent(interruptor, "valueChange", true);
    await waitFor(() => expect(screen.getByTestId("privacidad-entrenos-visibles").props.value).toBe(true));
    expect(mockEstado.actualizaciones).toContainEqual({
      tabla: "perfil_cadena",
      valores: expect.objectContaining({ entrenos_visibles_entrenador: true }),
    });
  });

  it("La preferencia guardada se ve activada", async () => {
    mockEstado.vigentes = [...legalAlDia(), fila("compartir_entrenador")];
    mockEstado.perfil = { ...mockEstado.perfil, entrenos_visibles_entrenador: true };
    await abrirPrivacidad();
    await waitFor(() => expect(screen.getByTestId("privacidad-entrenos-visibles").props.value).toBe(true));
  });

  it("Sin consentimiento: deshabilitada, con la explicación", async () => {
    mockEstado.vigentes = legalAlDia();
    mockEstado.perfil = { ...mockEstado.perfil, entrenos_visibles_entrenador: true };
    await abrirPrivacidad();
    const interruptor = await screen.findByTestId("privacidad-entrenos-visibles");
    expect(interruptor.props.disabled).toBe(true);
    expect(interruptor.props.value).toBe(false);
    expect(screen.getByText(/Activá "Compartir con mi entrenador" para usar esta opción/)).toBeTruthy();
  });
});
