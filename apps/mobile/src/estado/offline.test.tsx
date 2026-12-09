import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react-native";
import { Text } from "react-native";
import type { BaseLocal } from "@/offline/base/base-local";
import { crearBaseLocal } from "@/offline/base/base-local";
import { migrar } from "@/offline/base/migraciones";
import { abrirMotorSqlJs } from "@/offline/base/motor-sqljs";
import type { DependenciasOffline } from "@/offline/arranque";
import { servidorFalso } from "@/offline/pruebas/servidor-falso";
import { OfflineProvider, useAccionesOffline, useEstadoSincronizacion, useOffline, useSesionEnCurso } from "./offline";

// Proveedor de la capa offline (C-15, tarea 8.1): arranca con sesión y cadena, se detiene al cerrar
// sesión. Sesión y cadena son valores fijos; la base es el mismo SQLite en memoria.

const mockEstado: { usuarioId: string | null } = { usuarioId: "a0000000-0000-4000-8000-000000000001" };

jest.mock("@/lib/supabase", () => ({ supabase: {} }));
jest.mock("@/estado/sesion", () => ({
  useSesion: () => ({ sesion: mockEstado.usuarioId ? { user: { id: mockEstado.usuarioId } } : null }),
}));
jest.mock("@/estado/cadena-de-la-app", () => ({
  useCadenaDeLaApp: () => ({ cadena: { id: "b0000000-0000-4000-8000-000000000001" } }),
}));

function Estado() {
  const offline = useOffline();
  const estado = useEstadoSincronizacion();
  const enCurso = useSesionEnCurso();
  const acciones = useAccionesOffline();
  return (
    <>
      <Text testID="activa">{offline ? "sí" : "no"}</Text>
      <Text testID="pendientes">{estado.data ? String(estado.data.pendientes) : "-"}</Text>
      <Text testID="en-curso">{enCurso.data?.titulo ?? "ninguna"}</Text>
      <Text
        testID="entrenar"
        onPress={async () => {
          const id = await acciones!.empezar({ titulo: "Torso" });
          await acciones!.terminar(id, {});
        }}
      >
        entrenar
      </Text>
      <Text testID="empezar" onPress={() => void acciones!.empezar({ titulo: "Piernas" })}>
        empezar
      </Text>
    </>
  );
}

async function montar(hayRed: boolean) {
  const base: BaseLocal = crearBaseLocal(await abrirMotorSqlJs());
  await migrar(base);
  const servidor = servidorFalso();
  const escuchando = { n: 0 };
  const red = { hay: hayRed };
  const dependencias: DependenciasOffline = {
    servidor,
    hayRed: async () => red.hay,
    fuentes: {
      escucharRed: () => (escuchando.n++, () => void escuchando.n--),
      escucharPrimerPlano: () => (escuchando.n++, () => void escuchando.n--),
    },
    rutinas: { listarRutinas: async () => [], obtenerRutinas: async () => [] },
  };
  // gcTime infinito: al desmontar, las consultas inactivas no dejan un timer de 5 min que cuelga a Jest.
  const consultas = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const arbol = () => (
    <QueryClientProvider client={consultas}>
      <OfflineProvider abrir={async () => base} dependencias={dependencias} archivos={{ guardar: async (o) => o, borrar: async () => undefined }}>
        <Estado />
      </OfflineProvider>
    </QueryClientProvider>
  );
  const vista = await render(arbol());
  return { vista, arbol, servidor, escuchando, red };
}

describe("Proveedor de la capa offline", () => {
  beforeEach(() => {
    mockEstado.usuarioId = "a0000000-0000-4000-8000-000000000001";
  });

  it("con sesión y cadena arranca, y un entreno terminado se manda", async () => {
    const { servidor, escuchando } = await montar(true);
    await waitFor(() => expect(screen.getByTestId("activa")).toHaveTextContent("sí"));
    expect(escuchando.n).toBe(2);
    await act(async () => {
      screen.getByTestId("entrenar").props.onPress();
    });
    await waitFor(() => expect(servidor.guardados.size).toBe(1));
    await waitFor(() => expect(screen.getByTestId("pendientes")).toHaveTextContent("0"));
  });

  it("sin red el entreno queda pendiente, y la sesión en curso se ve", async () => {
    await montar(false);
    await waitFor(() => expect(screen.getByTestId("activa")).toHaveTextContent("sí"));
    await act(async () => {
      screen.getByTestId("entrenar").props.onPress();
    });
    await waitFor(() => expect(screen.getByTestId("pendientes")).toHaveTextContent("1"));
    await act(async () => {
      screen.getByTestId("empezar").props.onPress();
    });
    await waitFor(() => expect(screen.getByTestId("en-curso")).toHaveTextContent("Piernas"));
  });

  // C-26: las consultas leen la base del teléfono, no la red. Si TanStack Query cree que no hay
  // conexión (el navegador sin red, o NetInfo conectado a onlineManager), igual tienen que refrescarse.
  it("con TanStack Query sin conexión la sesión en curso igual se actualiza", async () => {
    onlineManager.setOnline(false);
    try {
      await montar(false);
      await waitFor(() => expect(screen.getByTestId("activa")).toHaveTextContent("sí"));
      await act(async () => {
        screen.getByTestId("empezar").props.onPress();
      });
      await waitFor(() => expect(screen.getByTestId("en-curso")).toHaveTextContent("Piernas"));
    } finally {
      onlineManager.setOnline(true);
    }
  });

  it("al cerrar sesión se detiene", async () => {
    const { vista, arbol, escuchando } = await montar(true);
    await waitFor(() => expect(escuchando.n).toBe(2));
    mockEstado.usuarioId = null;
    await vista.rerender(arbol());
    await waitFor(() => expect(screen.getByTestId("activa")).toHaveTextContent("no"));
    expect(escuchando.n).toBe(0);
  });
});
