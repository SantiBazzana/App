import AsyncStorage from "@react-native-async-storage/async-storage";
import { diaDeSemana, versionVigente } from "@app/shared";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { hoyIso } from "@/lib/fecha";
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
  cargas: { data: unknown; error: unknown }[];
  nacimiento: string;
} = { sesion: null, vigentes: [], rpcs: [], nutricionista: null, dieta: null, cargas: [], nacimiento: "1990-01-01" };

jest.mock("@/offline/red", () => ({
  ...jest.requireActual<typeof import("@/offline/red")>("@/offline/red"),
  hayRed: () => Promise.resolve(true),
}));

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
          data: tabla === "perfil_cadena" ? { nombre: "Santiago", apellido: "Socio", unidad_peso: "kg", tema: "oscuro", tamano_texto: 1, fecha_nacimiento: mockEstado.nacimiento, tutor_autorizado_en: null } : null,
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
    if (funcion === "cargar_comida_de_dieta") return Promise.resolve(mockEstado.cargas.shift() ?? { data: null, error: { code: "", message: "TypeError: Network request failed" } });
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
  mockEstado.cargas = [];
  mockEstado.nacimiento = "1990-01-01";
});

const abrir = (ruta: string) => renderRouter("./src/app", { initialUrl: ruta });

describe("Requirement: Elegir nutricionista desde la app", () => {
  it("muestra qué comparte antes de aceptar y recién ahí lo elige", async () => {
    await abrir("/nutricion/nutricionista");
    await fireEvent.press(await screen.findByText("Lucía Nutrición"));
    expect(await screen.findByText("¿Compartir con Lucía?")).toBeTruthy();
    expect(screen.getByText("Fotos, peso ni medidas, salvo que después los actives")).toBeTruthy();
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

const CARGA = "a5500000-0000-4000-8000-0000000000c1";
const delCatalogo = (nombre: string, extra: object = {}) => ({
  dia: diaDeSemana(hoyIso()), momento: "almuerzo", alimentoId: "a5500000-0000-4000-8000-0000000000a1", porcionId: null, porcionNombre: null,
  porcionGramos: null, cantidadPorciones: null, gramos: 180, cantidadTexto: null, nombre, kcal: 300, proteinasG: 30, carbohidratosG: 0,
  grasasG: 8, nota: null, ...extra,
});
const conDieta = (items: unknown[]) => {
  mockEstado.dieta = { seguimiento: true, dieta: { nombre: "Plan diciembre", indicaciones: null, publicadaEn: "2026-12-16T10:00:00+00:00", autor: "Lucía Nutrición", items } };
};
const cargasPedidas = () => mockEstado.rpcs.filter((r) => r.funcion === "cargar_comida_de_dieta").map((r) => r.args);
const ok = { data: { resultado: "OK", cargaId: CARGA, cargados: 1, salteados: ["Ensalada"] }, error: null };
const pedido = () => ({ p_gimnasio: "norte", p_dia: diaDeSemana(hoyIso()), p_momento: "almuerzo", p_repetir: false });

describe("Requirement: Cargar una comida de la dieta con un toque", () => {
  const libre = delCatalogo("Ensalada", { alimentoId: null, gramos: null, cantidadTexto: "a gusto", kcal: null });

  it("carga, avisa lo que quedó afuera y deja deshacer", async () => {
    conDieta([delCatalogo("Pollo"), libre]);
    mockEstado.cargas = [ok];
    await abrir("/nutricion/mi-dieta");
    await fireEvent.press(await screen.findByTestId("cargar-almuerzo"));
    expect(await screen.findByText("Almuerzo cargado")).toBeTruthy();
    expect(screen.getByText("No se cargó: Ensalada. Los ítems escritos a mano no van al diario.")).toBeTruthy();
    expect(cargasPedidas()).toEqual([pedido()]);
    await fireEvent.press(screen.getByTestId("deshacer-carga"));
    await waitFor(() => expect(mockEstado.rpcs.find((r) => r.funcion === "deshacer_carga_de_dieta")?.args).toEqual({ p_carga: CARGA }));
  });

  it("si ya estaba cargado pide confirmar antes de repetir", async () => {
    conDieta([delCatalogo("Pollo")]);
    mockEstado.cargas = [{ data: { resultado: "YA_CARGADA", cargadaEn: "2026-12-16T16:10:00Z" }, error: null }, ok];
    await abrir("/nutricion/mi-dieta");
    await fireEvent.press(await screen.findByTestId("cargar-almuerzo"));
    expect(await screen.findByText("¿Cargar el almuerzo otra vez?")).toBeTruthy();
    await fireEvent.press(screen.getByText("Cargar otra vez"));
    await waitFor(() => expect(cargasPedidas()).toEqual([pedido(), { ...pedido(), p_repetir: true }]));
  });

  it("sin conexión lo dice y no carga", async () => {
    conDieta([delCatalogo("Pollo")]);
    await abrir("/nutricion/mi-dieta");
    await fireEvent.press(await screen.findByTestId("cargar-almuerzo"));
    expect(await screen.findByText("Necesitás conexión para cargar al diario.")).toBeTruthy();
  });

  it("una comida solo de ítems libres no tiene botón", async () => {
    conDieta([libre]);
    await abrir("/nutricion/mi-dieta");
    expect(await screen.findByText("Plan diciembre")).toBeTruthy();
    expect(screen.queryByTestId("cargar-almuerzo")).toBeNull();
  });
});

describe("Requirement: El socio comparte cada cosa por separado", () => {
  const vinculo = (extra: object = {}) => ({
    disponibles: 1,
    vinculo: { nutricionistaId: NUTRI, nombre: "Lucía", apellido: "Nutrición", sedes: ["Centro"], desde: "2026-11-20T12:00:00Z", ultimoAcceso: null, atiende: true, secciones: [], deficitHabilitadoEn: null, ...extra },
  });
  const guardadas = () => mockEstado.rpcs.filter((r) => r.funcion === "compartir_con_nutricionista").map((r) => r.args.p_secciones);

  it("empieza apagado y guarda cada cambio; lo del cuerpo pide su consentimiento", async () => {
    mockEstado.nutricionista = vinculo();
    await abrir("/nutricion/nutricionista");
    const peso = await screen.findByTestId("compartir-peso");
    expect(peso.props.accessibilityState).toMatchObject({ checked: false, disabled: false });
    expect(screen.getByTestId("compartir-medidas").props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByTestId("compartir-fotos_progreso").props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent(peso, "valueChange", true);
    await waitFor(() => expect(guardadas()).toEqual([["peso"]]));
  });

  it("a un menor no le ofrece las fotos de progreso", async () => {
    mockEstado.nacimiento = "2010-05-05";
    mockEstado.nutricionista = vinculo();
    await abrir("/nutricion/nutricionista");
    expect(await screen.findByTestId("compartir-peso")).toBeTruthy();
    expect(await screen.findByText("Las fotos de progreso no se comparten en menores de 18.")).toBeTruthy();
    expect(screen.queryByTestId("compartir-fotos_progreso")).toBeNull();
  });

  it("después de elegir ofrece sumar más, con todo apagado", async () => {
    await abrir("/nutricion/nutricionista");
    await fireEvent.press(await screen.findByText("Lucía Nutrición"));
    mockEstado.nutricionista = vinculo();
    await fireEvent.press(screen.getByText("Aceptar y compartir"));
    expect(await screen.findByText("Ya compartís con Lucía")).toBeTruthy();
    await fireEvent(screen.getByTestId("compartir-fotos"), "valueChange", true);
    await fireEvent.press(screen.getByText("Guardar"));
    await waitFor(() => expect(guardadas()).toEqual([["fotos"]]));
  });
});
