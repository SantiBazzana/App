import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import * as Notifications from "expo-notifications";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import Inicio from "@/app/(tabs)/inicio";
import Notificaciones from "@/app/notificaciones";
import Preferencias from "@/app/notificaciones-preferencias";
import Recordatorios from "@/app/recordatorios";
import Resumen from "@/app/resumen-semanal";

// Notificaciones, preferencias, recordatorios y resumen (C-43) con el router real. Las RPC son
// dobles; sus reglas se prueban con pgTAP (560 a 580).

const N1 = "e4300000-0000-4000-8000-000000000001";
const N2 = "e4300000-0000-4000-8000-000000000002";
const N3 = "e4300000-0000-4000-8000-000000000003";
const fila = (id: string, leida: boolean, cambios: Record<string, unknown> = {}) => ({
  id,
  tipo: "aviso",
  titulo: `Aviso ${id}`,
  cuerpo: `Texto ${id}`,
  texto: null,
  autor_nombre: null,
  autor_apellido: null,
  semana: null,
  entrenamiento_id: null,
  creada_en: "2026-12-10T23:14:00Z",
  leida_en: leida ? "2026-12-11T10:00:00Z" : null,
  analisis_id: null,
  analisis_ok: null,
  ...cambios,
});

type Respuesta = { data: unknown; error: unknown };
const mockDatos: {
  lista: Respuesta;
  sinLeer: Respuesta;
  resumen: Respuesta;
  preferencias: Respuesta;
  guardadas: Record<string, unknown>[];
  leidas: string[];
} = { lista: { data: [], error: null }, sinLeer: { data: 0, error: null }, resumen: { data: null, error: null }, preferencias: { data: null, error: null }, guardadas: [], leidas: [] };

jest.mock("@/lib/supabase", () => {
  const consulta: Record<string, unknown> = {};
  consulta.select = () => consulta;
  consulta.eq = () => consulta;
  consulta.maybeSingle = async () => mockDatos.preferencias;
  return {
    supabase: {
      from: () => consulta,
      rpc: async (nombre: string, args: Record<string, unknown>) => {
        if (nombre === "mis_notificaciones") return mockDatos.lista;
        if (nombre === "notificaciones_sin_leer") return mockDatos.sinLeer;
        if (nombre === "mi_resumen_semanal") return mockDatos.resumen;
        if (nombre === "marcar_notificacion_leida") {
          mockDatos.leidas.push(args.p_id as string);
          return { data: null, error: null };
        }
        if (nombre === "guardar_preferencias_notificacion") {
          mockDatos.guardadas.push(args);
          return { data: null, error: null };
        }
        return { data: null, error: null };
      },
    },
  };
});
jest.mock("@/offline/red", () => ({
  hayRed: async () => true,
  fuentesDelSistema: { escucharRed: () => () => {}, escucharPrimerPlano: () => () => {} },
}));
jest.mock("@/estado/progreso", () => ({ useProgreso: () => ({ entrenamientos: [], origen: "servidor", reintentar: () => {} }) }));
jest.mock("@/estado/sesion-en-vivo", () => ({
  tituloSesionVacia: () => "Entrenamiento",
  useEmpezarSesion: () => ({ disponible: true, empezar: () => {}, dialogo: null }),
}));
jest.mock("@/estado/cadena-de-la-app", () => ({
  useCadenaDeLaApp: () => ({
    nombre: "Cadena Norte",
    colorAcento: "#ff7a3d",
    servicio: "activo",
    membresia: "si",
    cadena: { id: "b0000000-0000-4000-8000-000000000001", nombre: "Cadena Norte", colorAcento: null, roles: ["socio"], sedes: [], moduloMaquinas: false },
    recargar: () => {},
    avisoCanje: null,
  }),
}));
jest.mock("@/estado/sesion", () => ({
  useSesion: () => ({ sesion: { user: { id: "yo", email: "socia@ejemplo.test" } }, cargando: false, cerrarSesion: jest.fn() }),
}));
jest.mock("@/estado/preferencias", () => ({
  usePreferencias: () => ({
    preferencias: { unidadPeso: "kg", tema: "oscuro", escala: 1, entrenosVisibles: false },
    perfil: { nombre: "Martina", apellido: "González" },
    cambiar: () => {},
  }),
}));

const notif = Notifications as unknown as Record<string, jest.Mock>;

function Layout() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={cliente}>
      <Slot />
    </QueryClientProvider>
  );
}

const abrir = (url: string) =>
  renderRouter(
    {
      _layout: Layout,
      inicio: Inicio,
      notificaciones: Notificaciones,
      "notificaciones-preferencias": Preferencias,
      recordatorios: Recordatorios,
      "resumen-semanal": Resumen,
      comentarios: () => null,
      nutricion: () => null,
    },
    { initialUrl: url },
  );

beforeEach(async () => {
  jest.clearAllMocks();
  mockDatos.lista = { data: [], error: null };
  mockDatos.sinLeer = { data: 0, error: null };
  mockDatos.resumen = { data: null, error: null };
  mockDatos.preferencias = { data: null, error: null };
  mockDatos.guardadas = [];
  mockDatos.leidas = [];
  notif.getPermissionsAsync!.mockResolvedValue({ granted: true, canAskAgain: true });
  notif.getAllScheduledNotificationsAsync!.mockResolvedValue([]);
  await AsyncStorage.clear();
});

describe("Inicio", () => {
  it("la campana muestra cuántas hay sin leer y abre la bandeja", async () => {
    mockDatos.sinLeer = { data: 3, error: null };
    await abrir("/inicio");
    expect(await screen.findByTestId("campana-cantidad")).toHaveTextContent("3");
    expect(screen.getByLabelText("Notificaciones, 3 sin leer")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("campana"));
    expect(await screen.findByTestId("pantalla-notificaciones")).toBeTruthy();
  });
  it("sin notificaciones nuevas la campana no lleva número", async () => {
    await abrir("/inicio");
    expect(await screen.findByTestId("campana")).toBeTruthy();
    expect(screen.queryByTestId("campana-cantidad")).toBeNull();
  });
});

describe("Bandeja", () => {
  it("separa nuevas de anteriores y tocar una la marca leída", async () => {
    mockDatos.lista = {
      data: [
        fila(N1, false),
        fila(N2, false, { tipo: "comentario", titulo: null, cuerpo: null, texto: "Ojo con la rodilla", autor_nombre: "Diego", autor_apellido: "Esteban" }),
        fila(N3, true, { tipo: "resumen", titulo: null, cuerpo: null, semana: "2026-12-07" }),
      ],
      error: null,
    };
    await abrir("/notificaciones");
    expect(await screen.findByText(`Aviso ${N1}`)).toBeTruthy();
    expect(screen.getByText("Nuevas")).toBeTruthy();
    expect(screen.getByText("Anteriores")).toBeTruthy();
    expect(screen.getByText("Diego E.: «Ojo con la rodilla»")).toBeTruthy();
    expect(screen.getByText("Tu semana está lista")).toBeTruthy();
    expect(screen.getByTestId(`nueva-${N1}`)).toBeTruthy();
    expect(screen.queryByTestId(`nueva-${N3}`)).toBeNull();
    await fireEvent.press(screen.getByTestId(`notificacion-${N1}`));
    await waitFor(() => expect(mockDatos.leidas).toEqual([N1]));
  });

  it("vacía explica qué va a aparecer", async () => {
    await abrir("/notificaciones");
    expect(await screen.findByText("No tenés notificaciones")).toBeTruthy();
  });

  it("con error del servidor avisa y deja reintentar", async () => {
    mockDatos.lista = { data: null, error: { message: "fallo" } };
    await abrir("/notificaciones");
    expect(await screen.findByTestId("aviso-error")).toBeTruthy();
    mockDatos.lista = { data: [fila(N1, true)], error: null };
    await fireEvent.press(screen.getByTestId("reintentar"));
    expect(await screen.findByText(`Aviso ${N1}`)).toBeTruthy();
  });

  it("sin permiso ofrece activarlas y las registra", async () => {
    notif.getPermissionsAsync!.mockResolvedValue({ granted: false, canAskAgain: true });
    notif.requestPermissionsAsync!.mockResolvedValue({ granted: true, canAskAgain: true });
    await abrir("/notificaciones");
    expect(await screen.findByTestId("aviso-sin-push")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("activar-push"));
    await waitFor(() => expect(notif.requestPermissionsAsync).toHaveBeenCalled());
  });

  it("con el permiso bloqueado manda a los ajustes del teléfono", async () => {
    notif.getPermissionsAsync!.mockResolvedValue({ granted: false, canAskAgain: false });
    await abrir("/notificaciones");
    expect(await screen.findByTestId("aviso-permiso-denegado")).toBeTruthy();
    expect(screen.getByTestId("abrir-ajustes")).toBeTruthy();
  });
});

describe("Preferencias", () => {
  it("empiezan encendidas y apagar una la guarda", async () => {
    await abrir("/notificaciones-preferencias");
    const interruptor = await screen.findByTestId("pref-resumen");
    expect(interruptor.props.value).toBe(true);
    await fireEvent(interruptor, "valueChange", false);
    await waitFor(() =>
      expect(mockDatos.guardadas).toEqual([
        expect.objectContaining({ p_avisos: true, p_comentarios: true, p_resumen: false }),
      ]),
    );
  });
  it("encender algo con el permiso sin pedir lo pide en ese momento", async () => {
    notif.getPermissionsAsync!.mockResolvedValue({ granted: false, canAskAgain: true });
    mockDatos.preferencias = { data: { avisos: false, comentarios: false, resumen: false }, error: null };
    await abrir("/notificaciones-preferencias");
    const interruptor = await screen.findByTestId("pref-avisos");
    await waitFor(() => expect(screen.getByTestId("pref-avisos").props.value).toBe(false));
    await fireEvent(interruptor, "valueChange", true);
    await waitFor(() => expect(notif.requestPermissionsAsync).toHaveBeenCalled());
  });
});

describe("Recordatorios", () => {
  it("empiezan apagados; encender entrenar y guardar programa los avisos en el teléfono", async () => {
    await abrir("/recordatorios");
    const entrenar = await screen.findByTestId("recordar-entrenar");
    expect(entrenar.props.value).toBe(false);
    expect(screen.queryByTestId("hora-entrenar")).toBeNull();
    await fireEvent(entrenar, "valueChange", true);
    await fireEvent.press(await screen.findByTestId("dia-7"));
    await fireEvent.press(screen.getByTestId("guardar-recordatorios"));
    await waitFor(() => expect(notif.scheduleNotificationAsync).toHaveBeenCalled());
    const guardado = JSON.parse((await AsyncStorage.getItem("recordatorios:yo:b0000000-0000-4000-8000-000000000001")) ?? "{}");
    expect(guardado.entrenar.activo).toBe(true);
    expect(guardado.entrenar.dias).toContain(7);
  });

  it("no deja pasar de tres horarios de comida", async () => {
    await abrir("/recordatorios");
    await fireEvent(await screen.findByTestId("recordar-comidas"), "valueChange", true);
    await fireEvent.press(await screen.findByTestId("agregar-horario"));
    await fireEvent.press(screen.getByTestId("agregar-horario"));
    expect(screen.queryByTestId("agregar-horario")).toBeNull();
    expect(screen.getByTestId("horario-2")).toBeTruthy();
  });

  it("una hora inválida no se guarda", async () => {
    await abrir("/recordatorios");
    await fireEvent(await screen.findByTestId("recordar-entrenar"), "valueChange", true);
    await fireEvent.changeText(await screen.findByTestId("hora-entrenar"), "25:99");
    await fireEvent.press(screen.getByTestId("guardar-recordatorios"));
    expect(await screen.findByTestId("aviso-error")).toBeTruthy();
    expect(notif.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});

describe("Resumen de la semana", () => {
  const resumen = {
    semana: "2026-12-07",
    desde: "2026-12-07",
    hasta: "2026-12-13",
    entrenamientos: 4,
    volumenKg: 18240,
    anterior: { entrenamientos: 3, volumenKg: 16888.9 },
    nutricion: { diasRegistrados: 5, kcalPromedio: 2050, proteinasPromedio: 118, metaKcal: 2200, metaProteinasG: 110 },
  };
  it("muestra entrenamiento y alimentación con su comparación", async () => {
    mockDatos.resumen = { data: resumen, error: null };
    await abrir("/resumen-semanal");
    expect(await screen.findByTestId("resumen-entrenamientos")).toHaveTextContent("4");
    expect(screen.getByTestId("resumen-rango")).toHaveTextContent("Semana del 7/12 al 13/12");
    expect(screen.getByText("1 más que la semana anterior")).toBeTruthy();
    expect(screen.getByText("+8 % que la semana anterior")).toBeTruthy();
    expect(screen.getByText("Promedio de 5 días con comida registrada")).toBeTruthy();
    expect(screen.getByTestId("resumen-kcal-diferencia")).toHaveTextContent("150 bajo tu meta");
    expect(screen.getByTestId("resumen-proteinas-estado")).toHaveTextContent("Llegaste a tu meta");
  });
  it("sin comida registrada ofrece ir a Nutrición", async () => {
    mockDatos.resumen = { data: { ...resumen, nutricion: { diasRegistrados: 0, kcalPromedio: null, proteinasPromedio: null, metaKcal: null, metaProteinasG: null } }, error: null };
    await abrir("/resumen-semanal");
    expect(await screen.findByText("Esta semana no hay datos de alimentación")).toBeTruthy();
    expect(screen.getByTestId("ir-nutricion")).toBeTruthy();
  });
  it("sin consentimiento de nutrición no muestra números de alimentación", async () => {
    mockDatos.resumen = { data: { ...resumen, nutricion: null }, error: null };
    await abrir("/resumen-semanal");
    expect(await screen.findByTestId("resumen-sin-nutricion")).toBeTruthy();
    expect(screen.queryByTestId("resumen-kcal")).toBeNull();
  });
  it("navega a la semana anterior", async () => {
    mockDatos.resumen = { data: resumen, error: null };
    await abrir("/resumen-semanal");
    await fireEvent.press(await screen.findByTestId("semana-anterior"));
    await waitFor(() => expect(screen.getByTestId("resumen-rango")).toBeTruthy());
  });
});
