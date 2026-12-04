import { anteriorDe } from "./cache-anterior";
import { rutinasSinConexion } from "./cache-catalogo";
import { arrancarOffline } from "./arranque";
import { BANCA, contextoNuevo, USUARIO } from "./pruebas/contexto-de-prueba";
import { servidorFalso } from "./pruebas/servidor-falso";
import type { FuentesDeEventos } from "./red";
import { empezar, leerEntrenamiento, terminar } from "./sesion-local";

// Las rutinas usan el cliente de la app; acá no hace falta (y su auto-refresh dejaría un timer vivo).
jest.mock("@/lib/supabase", () => ({ supabase: {} }));

const esperarTareas = () => new Promise((r) => setImmediate(r));

function fuentesQuietas(): FuentesDeEventos & { escuchando: number } {
  const f = {
    escuchando: 0,
    escucharRed: () => {
      f.escuchando++;
      return () => void f.escuchando--;
    },
    escucharPrimerPlano: () => {
      f.escuchando++;
      return () => void f.escuchando--;
    },
  };
  return f;
}

async function preparar(hayRed = true) {
  const { ctx } = await contextoNuevo();
  const servidor = servidorFalso();
  const fuentes = fuentesQuietas();
  const alCambiar = jest.fn();
  const red = { hay: hayRed };
  const rutinas = {
    listarRutinas: jest.fn(async () => [
      {
        id: "r1",
        propietario: "socio" as const,
        gimnasioId: null,
        autorId: USUARIO,
        autorNombre: null,
        esPlantilla: false,
        carpetaId: null,
        nombre: "Torso",
        notas: null,
        orden: 0,
        origenRutinaId: null,
        asignada: false,
        asignadaEn: null,
        cantidadEjercicios: 0,
        resumen: [],
      },
    ]),
    obtenerRutinas: jest.fn(async () => [
      {
        id: "r1",
        propietario: "socio" as const,
        gimnasioId: null,
        usuarioId: USUARIO,
        carpetaId: null,
        nombre: "Torso",
        notas: null,
        esPlantilla: false,
        origenRutinaId: null,
        origenPropietario: null,
        ejercicios: [],
      },
    ]),
  };
  const deps = { servidor, fuentes, rutinas, hayRed: async () => red.hay, programar: () => 0, cancelar: () => undefined };
  return { ctx, servidor, fuentes, alCambiar, red, rutinas, deps };
}

describe("Arranque de la capa offline (D1, D9)", () => {
  it("con sesión y red: manda lo pendiente, trae Anterior y las rutinas", async () => {
    const p = await preparar();
    const id = await empezar(p.ctx, { titulo: "Torso" });
    await terminar(p.ctx, id, {});
    p.servidor.ultimas.push({
      ejercicio_id: BANCA,
      entrenamiento_id: "e9000000-0000-4000-8000-000000000001",
      inicio: "2026-12-01T18:00:00+00:00",
      series: [{ numero: 1, tipoSerie: "normal", pesoKg: 70, reps: 6, duracionS: null, distanciaM: null, rpe: null, rir: null }],
    });
    const activo = arrancarOffline(p.ctx, p.deps, p.alCambiar);
    await activo.listo;
    await esperarTareas();
    expect((await leerEntrenamiento(p.ctx, id)).estado).toBe("sincronizado");
    expect((await p.ctx.base.transaccion((tx) => anteriorDe(tx, p.ctx, BANCA)))[0]?.pesoKg).toBe(70);
    expect((await rutinasSinConexion(p.ctx)).map((r) => r.nombre)).toEqual(["Torso"]);
    expect(p.alCambiar).toHaveBeenCalled();
    activo.detener();
  });

  it("sin red: no pide nada al servidor", async () => {
    const p = await preparar(false);
    const activo = arrancarOffline(p.ctx, p.deps, p.alCambiar);
    await activo.listo;
    await esperarTareas();
    expect(p.rutinas.listarRutinas).not.toHaveBeenCalled();
    expect(p.servidor.llamadas).toHaveLength(0);
    activo.detener();
  });

  it("al cerrar sesión se detiene: deja de escuchar la red y la app", async () => {
    const p = await preparar();
    const activo = arrancarOffline(p.ctx, p.deps, p.alCambiar);
    expect(p.fuentes.escuchando).toBe(2);
    activo.detener();
    expect(p.fuentes.escuchando).toBe(0);
    await activo.listo;
  });
});
