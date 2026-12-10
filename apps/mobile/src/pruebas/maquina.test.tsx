import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen } from "@testing-library/react-native";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { useState } from "react";
import { Text } from "react-native";
import Entrenamiento from "@/app/(tabs)/entrenamiento";
import Maquina from "@/app/maquina/[codigo]";
import LayoutMaquina from "@/app/maquina/_layout";
import EscanearMaquina from "@/app/maquina/escanear";
import * as lib from "@/lib/maquinas";
import type { Escaneo } from "@/lib/maquinas";

// Escaneo de máquinas en la app (C-38, mockups 8–11). La RPC (lib/maquinas, con sus tests) se
// reemplaza por un doble; la cadena, la sesión en vivo y la capa offline, por valores fijos.

const mockContexto = { modulo: true, roles: ["socio"], sedes: [] as { id: string; nombre: string }[] };
const mockEmpezar = jest.fn();
const mockRecargar = jest.fn();

jest.mock("@/lib/supabase", () => ({ supabase: {} }));
const mockCamara = { qr: "https://panel.ejemplo.test/m/K7P2QX9MHT4W", permiso: [{ granted: true, canAskAgain: true }, async () => ({ granted: true })] as const };
jest.mock("expo-camera", () => {
  const { Pressable, Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    useCameraPermissions: () => mockCamara.permiso,
    CameraView: ({ onBarcodeScanned }: { onBarcodeScanned: (r: { data: string }) => void }) => (
      <Pressable testID="camara" onPress={() => onBarcodeScanned({ data: mockCamara.qr })}>
        <Text>cámara</Text>
      </Pressable>
    ),
  };
});
jest.mock("@/estado/cadena-de-la-app", () => ({
  useCadenaDeLaApp: () => ({
    nombre: "Cadena Norte",
    colorAcento: "#ff7a3d",
    servicio: "activo",
    membresia: "activa",
    cadena: { id: "norte", nombre: "Cadena Norte", colorAcento: null, roles: mockContexto.roles, sedes: mockContexto.sedes, moduloMaquinas: mockContexto.modulo },
    recargar: mockRecargar,
    avisoCanje: null,
  }),
}));
jest.mock("@/estado/sesion", () => ({
  useSesion: () => ({ sesion: { user: { id: "yo" } }, cargando: false, cerrarSesion: async () => {} }),
}));
jest.mock("@/estado/preferencias", () => ({
  usePreferencias: () => ({ preferencias: { unidadPeso: "kg", tema: "oscuro", escala: 1 }, perfil: { nombre: "Ana", apellido: null }, cambiar: () => {} }),
}));
jest.mock("@/estado/sesion-en-vivo", () => ({
  useEmpezarSesion: () => ({ empezar: mockEmpezar, dialogo: null, disponible: true }),
  tituloSesionVacia: () => "Entrenamiento del jueves",
  abrirSesion: jest.fn(),
}));
jest.mock("@/estado/offline", () => ({
  useSesionEnCurso: () => ({ data: null }),
  useAccionesOffline: () => null,
}));
jest.mock("@/estado/rutinas", () => ({
  useRutinas: () => ({ data: [], isPending: false, isError: false }),
  useCarpetas: () => ({ data: [] }),
  useContextoRutinas: () => ({ usuarioId: "yo", soloLectura: false }),
  useMutacionesRutina: () => ({ crearCarpeta: jest.fn(), renombrarCarpeta: jest.fn(), borrarCarpeta: jest.fn() }),
}));
jest.mock("@/lib/maquinas", () => {
  const real = jest.requireActual<typeof import("@/lib/maquinas")>("@/lib/maquinas");
  return { ...real, escanearMaquina: jest.fn(), urlDeFotoDeMaquina: () => null };
});
const mockLib = jest.mocked(lib);

const escaneo: Escaneo = {
  maquina: { id: "m1", nombre: "Banco plano 1", ubicacion: "Planta baja, al fondo", foto_path: null },
  sede: { id: "centro", nombre: "Centro" },
  ejercicios: [
    {
      id: "e1",
      nombre: "Press de banca",
      tipo: "peso_reps",
      equipamiento: "barra",
      musculo: "pecho",
      ultimo: {
        fecha: "2026-12-08T21:00:00Z",
        series: [
          { tipo_serie: "normal", peso_kg: 80, reps: 8, duracion_s: null, distancia_m: null },
          { tipo_serie: "normal", peso_kg: 80, reps: 7, duracion_s: null, distancia_m: null },
        ],
      },
    },
    { id: "e2", nombre: "Press inclinado con mancuernas", tipo: "peso_reps", equipamiento: "mancuerna", musculo: "pecho", ultimo: null },
  ],
};

function Layout() {
  const [cliente] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <QueryClientProvider client={cliente}>
      <Slot />
    </QueryClientProvider>
  );
}

const montar = (ruta: string) =>
  renderRouter(
    {
      _layout: Layout,
      "(tabs)/entrenamiento": Entrenamiento,
      "maquina/_layout": LayoutMaquina,
      "maquina/escanear": EscanearMaquina,
      "maquina/[codigo]": Maquina,
      "ejercicios/[id]/index": () => <Text>Ficha del ejercicio</Text>,
    },
    { initialUrl: ruta },
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockContexto.modulo = true;
  mockContexto.roles = ["socio"];
  mockContexto.sedes = [];
});

describe("Entrenamiento: Escanear máquina (mockup 8)", () => {
  it("aparece solo con el módulo encendido", async () => {
    await montar("/entrenamiento");
    expect(await screen.findByTestId("escanear-maquina")).toBeTruthy();
  });

  it("con el módulo apagado no hay botón", async () => {
    mockContexto.modulo = false;
    await montar("/entrenamiento");
    await screen.findByTestId("empezar-vacio");
    expect(screen.queryByTestId("escanear-maquina")).toBeNull();
  });
});

describe("Escanear: código a mano (mockup 9)", () => {
  it("un código mal formado avisa sin buscar", async () => {
    await montar("/maquina/escanear");
    await fireEvent.changeText(await screen.findByTestId("codigo-maquina"), "ABC");
    await fireEvent.press(screen.getByTestId("buscar-maquina"));
    expect(await screen.findByText("El código tiene 12 letras y números. Revisalo.")).toBeTruthy();
  });

  it("un código válido abre la máquina", async () => {
    mockLib.escanearMaquina.mockResolvedValue(escaneo);
    await montar("/maquina/escanear");
    await fireEvent.changeText(await screen.findByTestId("codigo-maquina"), "k7p2 qx9m ht4w");
    await fireEvent.press(screen.getByTestId("buscar-maquina"));
    expect(await screen.findByText("Banco plano 1")).toBeTruthy();
    expect(mockLib.escanearMaquina).toHaveBeenCalledWith("K7P2QX9MHT4W");
  });
});

describe("Escanear: cámara (mockup 9)", () => {
  it("el QR con la URL abre la máquina", async () => {
    mockLib.escanearMaquina.mockResolvedValue(escaneo);
    await montar("/maquina/escanear");
    await fireEvent.press(await screen.findByTestId("camara"));
    expect(await screen.findByText("Banco plano 1")).toBeTruthy();
    expect(mockLib.escanearMaquina).toHaveBeenCalledWith("K7P2QX9MHT4W");
  });
});

describe("Máquina (mockups 10 y 11)", () => {
  it("muestra los ejercicios con el último registro y empieza la sesión", async () => {
    mockLib.escanearMaquina.mockResolvedValue(escaneo);
    await montar("/maquina/K7P2QX9MHT4W");
    expect(await screen.findByText("Última vez: 8 dic · 80 kg × 8, 80 kg × 7")).toBeTruthy();
    expect(screen.getByText("Todavía no lo registraste")).toBeTruthy();
    expect(screen.getByText("Centro · Planta baja, al fondo")).toBeTruthy();
    expect(screen.getByText("Sumamos Centro a tus sedes habituales.")).toBeTruthy();
    expect(mockRecargar).toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("empezar-con-maquina"));
    expect(mockEmpezar).toHaveBeenCalledWith({
      titulo: "Banco plano 1",
      sedeId: "centro",
      ejercicios: [
        { ejercicioId: "e1", tipoEjercicio: "peso_reps" },
        { ejercicioId: "e2", tipoEjercicio: "peso_reps" },
      ],
    });
  });

  it("tocar un ejercicio abre su ficha", async () => {
    mockLib.escanearMaquina.mockResolvedValue(escaneo);
    await montar("/maquina/K7P2QX9MHT4W");
    await fireEvent.press(await screen.findByTestId("ejercicio-maquina-e1"));
    expect(await screen.findByText("Ficha del ejercicio")).toBeTruthy();
  });

  it("si la sede ya era habitual, o no es socio, no avisa", async () => {
    mockLib.escanearMaquina.mockResolvedValue(escaneo);
    mockContexto.sedes = [{ id: "centro", nombre: "Centro" }];
    await montar("/maquina/K7P2QX9MHT4W");
    await screen.findByText("Banco plano 1");
    expect(screen.queryByTestId("sede-sumada")).toBeNull();
    expect(mockRecargar).not.toHaveBeenCalled();
  });

  it.each([
    ["MAQUINA_INEXISTENTE", "No encontramos esa máquina en tu gimnasio"],
    ["MODULO_NO_HABILITADO", "Tu gimnasio no usa QR en las máquinas"],
    ["SIN_CONEXION", "Necesitás conexión para escanear la máquina"],
  ] as const)("error %s", async (codigo, titulo) => {
    mockLib.escanearMaquina.mockRejectedValue(new lib.ErrorDeEscaneo(codigo));
    await montar("/maquina/K7P2QX9MHT4W");
    expect(await screen.findByText(titulo)).toBeTruthy();
  });
});
