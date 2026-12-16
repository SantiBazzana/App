import AsyncStorage from "@react-native-async-storage/async-storage";
import { versionVigente } from "@app/shared";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { precargarApp, TIEMPO_PRECARGA_MS } from "./precargar-app";

// C-55 (spec dieta-en-la-app): elegir nutricionista, ver la dieta y dejar de compartir, con el router real.
// La base se simula: sus reglas se prueban con pgTAP (710 y 715).

type Fila = { tipo: string; version_texto: string; otorgado_en: string };
const NUTRI = "a5500000-0000-4000-8000-000000000001";
const mockEstado: {
  sesion: unknown;
  vigentes: Fila[];
  rpcs: { funcion: string; args: Record<string, unknown> }[];
  nutricionista: unknown;
  dieta: unknown;
} = { sesion: null, vigentes: [], rpcs: [], nutricionista: null, dieta: null };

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
      gte: () => q,
      lte: () => q,
      lt: () => q,
      limit: () => q,
      maybeSingle: () =>
        Promise.resolve({
          data: tabla === "perfil_cadena" ? { nombre: "Santiago", apellido: "Socio", unidad_peso: "kg", tema: "oscuro", tamano_texto: 1, fecha_nacimiento: "1990-01-01", tutor_autorizado_en: null } : null,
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
    if (funcion === "estado_servicio") return Promise.resolve({ data: "activo", error: null });
    if (funcion === "otorgar_consentimiento") {
      mockEstado.vigentes = mockEstado.vigentes.filter((f) => f.tipo !== args.p_tipo);
      mockEstado.vigentes.push({ tipo: String(args.p_tipo), version_texto: String(args.p_version), otorgado_en: "2026-12-16T15:00:00Z" });
    }
    if (funcion === "mi_nutricionista") return Promise.resolve({ data: structuredClone(mockEstado.nutricionista), error: null });
    if (funcion === "mi_dieta") return Promise.resolve({ data: structuredClone(mockEstado.dieta), error: null });
    if (funcion === "nutricionistas_disponibles")
      return Promise.resolve({ data: [{ usuario_id: "a5500000-0000-4000-8000-000000000001", nombre: "Lucía", apellido: "Nutrición", sedes: ["Centro"] }], error: null });
    return Promise.resolve({ data: null, error: null });
  };
  return {
    supabase: {
      from: (tabla: string) => consulta(tabla),
      rpc,
      storage: { from: () => ({ createSignedUrl: () => Promise.resolve({ data: null, error: null }) }) },
      auth: {
        getSession: () => Promise.resolve({ data: { session: mockEstado.sesion } }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
        signOut: () => Promise.resolve({ error: null }),
        startAutoRefresh: () => Promise.resolve(),
        stopAutoRefresh: () => Promise.resolve(),
      },
    },
  };
});

const consentimiento = (tipo: "terminos" | "privacidad" | "registro_nutricional"): Fila => ({
  tipo,
  version_texto: versionVigente(tipo),
  otorgado_en: "2026-12-01T15:00:00Z",
});

beforeAll(() => precargarApp(), TIEMPO_PRECARGA_MS);

beforeEach(async () => {
  await AsyncStorage.clear();
  mockEstado.sesion = { user: { id: "u1", email: "socio.centro@ejemplo.test" } };
  mockEstado.vigentes = [consentimiento("terminos"), consentimiento("privacidad"), consentimiento("registro_nutricional")];
  mockEstado.rpcs = [];
  mockEstado.nutricionista = { disponibles: 1, vinculo: null };
  mockEstado.dieta = { dieta: null, seguimiento: false };
});

const abrir = (ruta: string) => renderRouter("./src/app", { initialUrl: ruta });

describe("Requirement: Elegir nutricionista desde la app", () => {
  it("muestra qué comparte antes de aceptar y recién ahí lo elige", async () => {
    await abrir("/nutricion/nutricionista");
    await fireEvent.press(await screen.findByText("Lucía Nutrición"));
    expect(await screen.findByText("¿Compartir con Lucía?")).toBeTruthy();
    expect(screen.getByText("Fotos, peso ni medidas")).toBeTruthy();
    expect(mockEstado.rpcs.some((r) => r.funcion === "elegir_nutricionista")).toBe(false);

    await fireEvent.press(screen.getByText("Aceptar y compartir"));
    await waitFor(() =>
      expect(mockEstado.rpcs.find((r) => r.funcion === "elegir_nutricionista")?.args).toEqual({ p_gimnasio: "norte", p_nutricionista: NUTRI }),
    );
    expect(mockEstado.vigentes.map((v) => v.tipo)).toContain("compartir_nutricionista");
  });
});

describe("Requirement: Ver la dieta por día", () => {
  it("muestra un día, avisa si está vacío y marca que ya no hay seguimiento", async () => {
    mockEstado.dieta = {
      seguimiento: false,
      dieta: {
        nombre: "Plan diciembre",
        indicaciones: "Tomá agua",
        publicadaEn: "2026-12-16T10:00:00+00:00",
        autor: "Lucía Nutrición",
        items: [
          {
            dia: 1, momento: "desayuno", alimentoId: null, porcionId: null, porcionNombre: null, porcionGramos: null,
            cantidadPorciones: null, gramos: null, cantidadTexto: "a gusto", nombre: "Ensalada de fruta", kcal: null,
            proteinasG: null, carbohidratosG: null, grasasG: null, nota: null,
          },
        ],
      },
    };
    await abrir("/nutricion/mi-dieta");
    expect(await screen.findByText("Plan diciembre")).toBeTruthy();
    expect(screen.getByTestId("sin-seguimiento")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("dia-dieta-1"));
    expect(screen.getByText("Ensalada de fruta")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("dia-dieta-7"));
    expect(screen.getByText("No hay comidas cargadas para este día.")).toBeTruthy();
  });
});

describe("Requirement: Mi nutricionista", () => {
  it("deja de compartir con confirmación", async () => {
    mockEstado.nutricionista = {
      disponibles: 1,
      vinculo: { nutricionistaId: NUTRI, nombre: "Lucía", apellido: "Nutrición", sedes: ["Centro"], desde: "2026-11-20T12:00:00Z", ultimoAcceso: null, atiende: true },
    };
    await abrir("/nutricion/nutricionista");
    await fireEvent.press(await screen.findByTestId("dejar-de-compartir"));
    expect(await screen.findByText("¿Dejar de compartir con Lucía?")).toBeTruthy();
    await fireEvent.press(screen.getAllByText("Dejar de compartir").at(-1)!);
    await waitFor(() =>
      expect(mockEstado.rpcs.find((r) => r.funcion === "retirar_consentimiento")?.args).toEqual({ p_gimnasio: "norte", p_tipo: "compartir_nutricionista" }),
    );
  });
});
