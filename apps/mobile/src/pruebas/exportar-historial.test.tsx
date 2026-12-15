import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import Perfil from "@/app/(tabs)/perfil";
import ExportarHistorial from "@/app/exportar-historial";
import { compartirArchivo } from "@/lib/compartir-archivo";
import type { HistorialLocal } from "@/offline/historial-local";

// Exportar mi historial en CSV (C-19) con el router real: un test por escenario de la spec
// exportacion-del-historial que toca la app. La RPC se reemplaza por un doble; sus reglas se
// prueban con pgTAP (supabase/tests/420_series_para_exportar.test.sql).

const NORTE = "b0000000-0000-4000-8000-000000000001";
const BANCA = "f1000000-0000-4000-8000-000000000001";

const filaServidor = (entrenamiento: string, inicio: string, numero: number, cambios: Record<string, unknown> = {}) => ({
  entrenamiento_id: entrenamiento,
  inicio,
  titulo: "Torso",
  ejercicio_orden: 1,
  ejercicio_nombre: "Press de banca",
  tipo_ejercicio: "peso_reps",
  numero,
  tipo_serie: "normal",
  peso_kg: 60,
  reps: 10,
  duracion_s: null,
  distancia_m: null,
  rpe: null,
  rir: null,
  ...cambios,
});

const SERVIDOR = [
  filaServidor("e1", "2026-12-05T11:10:00Z", 1, { tipo_serie: "calentamiento", peso_kg: 40, reps: 12 }),
  filaServidor("e1", "2026-12-05T11:10:00Z", 2, { peso_kg: 100, rpe: 8.5 }),
  filaServidor("e2", "2026-12-07T21:42:00Z", 1, {
    titulo: "Cardio suave",
    ejercicio_nombre: "Cinta de correr",
    tipo_ejercicio: "distancia_duracion",
    peso_kg: null,
    reps: null,
    duracion_s: 600,
    distancia_m: "1500.00",
  }),
];

const SIN_LOCALES: HistorialLocal = { filas: [], borrados: [], pendientes: [] };

const mockDatos: {
  red: boolean;
  unidad: "kg" | "lb";
  servidor: { data: unknown; error: unknown };
  locales: HistorialLocal;
} = { red: true, unidad: "kg", servidor: { data: SERVIDOR, error: null }, locales: SIN_LOCALES };

jest.mock("@/lib/supabase", () => ({
  supabase: { rpc: async (nombre: string) => (nombre === "series_para_exportar" ? mockDatos.servidor : { data: null, error: { message: "otra" } }) },
}));
jest.mock("@/lib/compartir-archivo", () => ({ compartirArchivo: jest.fn(async () => {}) }));
jest.mock("@/offline/red", () => ({
  hayRed: async () => mockDatos.red,
  fuentesDelSistema: { escucharRed: () => () => {}, escucharPrimerPlano: () => () => {} },
}));
jest.mock("@/offline/historial-local", () => ({
  ...jest.requireActual("@/offline/historial-local"),
  seriesLocalesParaExportar: jest.fn(async () => mockDatos.locales),
}));
jest.mock("@/estado/offline", () => ({
  CLAVE_OFFLINE: "offline",
  useOffline: () => ({ ctx: { usuarioId: "yo", gimnasioId: NORTE, base: { transaccion: (fn: (tx: string) => unknown) => fn("tx") } } }),
  useCatalogoSinConexion: () => ({ data: { rutinas: [], ejercicios: [{ id: BANCA, nombre: "Press de banca" }] }, isPending: false, dataUpdatedAt: 1 }),
  useEstadoSincronizacion: () => ({ data: { pendientes: 0, rechazados: 0 } }),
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
  useSesion: () => ({ sesion: { user: { id: "yo" } }, cargando: false, cerrarSesion: jest.fn() }),
}));
jest.mock("@/estado/preferencias", () => ({
  usePreferencias: () => ({
    preferencias: { unidadPeso: mockDatos.unidad, tema: "oscuro", escala: 1, entrenosVisibles: false },
    perfil: { nombre: "Lucía", apellido: null },
    cambiar: () => {},
  }),
}));

function Layout() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={cliente}>
      <Slot />
    </QueryClientProvider>
  );
}

const abrir = (url = "/exportar-historial") =>
  renderRouter({ _layout: Layout, perfil: Perfil, "exportar-historial": ExportarHistorial }, { initialUrl: url });

const boton = (nombre: string) => screen.getByRole("button", { name: nombre });
const deshabilitado = (nombre: string) => boton(nombre).props.accessibilityState?.disabled === true;
const compartir = compartirArchivo as jest.MockedFunction<typeof compartirArchivo>;
const archivoCompartido = () => compartir.mock.calls[0]![0];

beforeEach(() => {
  mockDatos.red = true;
  mockDatos.unidad = "kg";
  mockDatos.servidor = { data: SERVIDOR, error: null };
  mockDatos.locales = SIN_LOCALES;
  compartir.mockReset();
  compartir.mockResolvedValue(undefined);
});

describe("Requirement: Una fila por serie", () => {
  it("Perfil lleva a la exportación, que resume entrenamientos y series", async () => {
    await abrir("/perfil");
    await fireEvent.press(await screen.findByTestId("ir-exportar-historial"));
    expect(await screen.findByTestId("resumen-entrenamientos")).toHaveTextContent("2");
    expect(screen.getByTestId("resumen-series")).toHaveTextContent("3");
    expect(screen.getByText("Exportar mi historial", { exact: true })).toBeTruthy();
  });
});

describe("Requirement: Compartir el archivo", () => {
  it("Exportar: comparte el CSV del día con una fila por serie, calentamiento incluido", async () => {
    await abrir();
    await screen.findByTestId("resumen-series");
    await fireEvent.press(boton("Exportar CSV"));
    await waitFor(() => expect(compartir).toHaveBeenCalledTimes(1));

    const archivo = archivoCompartido();
    expect(archivo.nombre).toMatch(/^historial-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(archivo.mimeType).toBe("text/csv");
    const lineas = String(archivo.contenido).replace("﻿", "").split("\r\n").filter(Boolean);
    expect(lineas).toHaveLength(4);
    expect(lineas[0]).toBe("Fecha;Entrenamiento;Ejercicio;Tipo de ejercicio;Serie;Tipo de serie;Peso (kg);Repeticiones;Duración (s);Distancia (m);RPE;RIR");
    expect(lineas[1]).toMatch(/;Torso;Press de banca;Peso y repeticiones;1;Calentamiento;40;12;;;;$/);
    expect(lineas[2]).toMatch(/;Torso;Press de banca;Peso y repeticiones;2;Normal;100;10;;;8,5;$/);
    expect(lineas[3]).toMatch(/;Cardio suave;Cinta de correr;Distancia y duración;1;Normal;;;600;1500;;$/);
  });

  it("Sin entrenamientos: lo dice y no deja exportar", async () => {
    mockDatos.servidor = { data: [], error: null };
    await abrir();
    expect(await screen.findByText("Todavía no hay nada para exportar")).toBeTruthy();
    expect(deshabilitado("Exportar CSV")).toBe(true);
  });

  it("Si no se puede armar el archivo, avisa y deja reintentar", async () => {
    compartir.mockRejectedValueOnce(new Error("disco lleno"));
    await abrir();
    await screen.findByTestId("resumen-series");
    await fireEvent.press(boton("Exportar CSV"));
    expect(await screen.findByTestId("error-exportar")).toBeTruthy();
    await fireEvent.press(boton("Reintentar"));
    await waitFor(() => expect(compartir).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByTestId("error-exportar")).toBeNull());
  });
});

describe("Requirement: Unidad del peso", () => {
  it("Socio que usa libras: encabezado Peso (lb) y el valor convertido", async () => {
    mockDatos.unidad = "lb";
    await abrir();
    expect(await screen.findByTestId("unidad-peso")).toHaveTextContent("El peso va en lb, como lo tenés en Preferencias.");
    expect(screen.getByText("Peso (lb)")).toBeTruthy();
    await fireEvent.press(boton("Exportar CSV"));
    await waitFor(() => expect(compartir).toHaveBeenCalledTimes(1));
    const lineas = String(archivoCompartido().contenido).split("\r\n");
    expect(lineas[0]).toContain(";Peso (lb);");
    expect(lineas[2]).toContain(";Normal;220,46;10;");
  });
});

describe("Requirement: Conexión y entrenamientos sin sincronizar", () => {
  it("Sin conexión: avisa y el botón de exportar está desactivado", async () => {
    mockDatos.red = false;
    await abrir();
    expect(await screen.findByTestId("aviso-sin-conexion")).toBeTruthy();
    await waitFor(() => expect(deshabilitado("Exportar CSV")).toBe(true));
    expect(screen.queryByTestId("resumen-series")).toBeNull();
  });

  it("Pendiente de sincronizar: avisa y sus series están en el archivo, sin duplicar", async () => {
    mockDatos.locales = {
      filas: [
        {
          entrenamientoId: "e2",
          inicio: "2026-12-07T21:42:00Z",
          titulo: "Cardio largo",
          ejercicioNombre: "Press de banca",
          tipoEjercicio: "peso_reps",
          numero: 1,
          tipoSerie: "normal",
          pesoKg: 70,
          reps: 8,
          duracionS: null,
          distanciaM: null,
          rpe: null,
          rir: 2,
        },
      ],
      borrados: [],
      pendientes: ["e2"],
    };
    await abrir();
    expect(await screen.findByText("1 entrenamiento sin sincronizar")).toBeTruthy();
    await fireEvent.press(boton("Exportar CSV"));
    await waitFor(() => expect(compartir).toHaveBeenCalledTimes(1));
    const contenido = archivoCompartido().contenido;
    expect(contenido).toContain(";Cardio largo;Press de banca;Peso y repeticiones;1;Normal;70;8;;;;2");
    expect(contenido).not.toContain("Cinta de correr");
  });

  it("Error del servidor: avisa y Reintentar vuelve a pedir", async () => {
    mockDatos.servidor = { data: null, error: { message: "caído" } };
    await abrir();
    expect(await screen.findByTestId("error-exportar")).toBeTruthy();
    mockDatos.servidor = { data: SERVIDOR, error: null };
    await fireEvent.press(boton("Reintentar"));
    expect(await screen.findByTestId("resumen-series")).toHaveTextContent("3");
    expect(screen.queryByTestId("error-exportar")).toBeNull();
  });
});
