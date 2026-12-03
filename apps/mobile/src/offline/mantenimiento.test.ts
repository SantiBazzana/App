import type { DetalleRutina, ResumenRutina } from "@/lib/rutinas";
import { rutinasSinConexion } from "./cache-catalogo";
import { DIAS_CONSERVADOS, limpiarViejos, refrescarCatalogo } from "./mantenimiento";
import { contextoNuevo, USUARIO } from "./pruebas/contexto-de-prueba";
import { empezar, leerEntrenamiento, terminar } from "./sesion-local";

// Las rutinas usan el cliente de la app; acá no hace falta (y su auto-refresh dejaría un timer vivo).
jest.mock("@/lib/supabase", () => ({ supabase: {} }));

const DIA = 24 * 3600_000;

describe("Limpieza de la base local (Risks)", () => {
  it(`borra los sincronizados de más de ${DIAS_CONSERVADOS} días; nunca los pendientes ni los rechazados`, async () => {
    const { ctx } = await contextoNuevo({ inicio: "2026-08-01T18:00:00.000Z" });
    const ids: string[] = [];
    for (const titulo of ["Viejo sincronizado", "Viejo pendiente", "Viejo rechazado"]) {
      const id = await empezar(ctx, { titulo });
      await terminar(ctx, id, {});
      ids.push(id);
    }
    await ctx.base.ejecutar("update entrenamiento_local set estado = 'sincronizado' where id = ?", [ids[0]!]);
    await ctx.base.ejecutar("update entrenamiento_local set estado = 'rechazado' where id = ?", [ids[2]!]);
    ctx.avanzar(DIAS_CONSERVADOS * DIA + DIA);
    const reciente = await empezar(ctx, { titulo: "Reciente" });
    await terminar(ctx, reciente, {});
    await ctx.base.ejecutar("update entrenamiento_local set estado = 'sincronizado' where id = ?", [reciente]);

    await expect(limpiarViejos(ctx.base, ctx.ahora())).resolves.toBe(1);
    await expect(leerEntrenamiento(ctx, ids[0]!)).rejects.toThrow("NO_ENCONTRADO");
    for (const id of [ids[1]!, ids[2]!, reciente]) await expect(leerEntrenamiento(ctx, id)).resolves.toBeTruthy();
  });
});

describe("Refresco de rutinas para entrenar sin conexión (D12)", () => {
  const resumen = (id: string, extra: Partial<ResumenRutina>): ResumenRutina => ({
    id,
    propietario: "socio",
    gimnasioId: null,
    autorId: USUARIO,
    autorNombre: null,
    esPlantilla: false,
    carpetaId: null,
    nombre: id,
    notas: null,
    orden: 0,
    origenRutinaId: null,
    asignada: false,
    asignadaEn: null,
    cantidadEjercicios: 0,
    resumen: [],
    ...extra,
  });
  const detalle = (r: ResumenRutina): DetalleRutina => ({
    id: r.id,
    propietario: r.propietario,
    gimnasioId: null,
    usuarioId: null,
    carpetaId: null,
    nombre: r.nombre,
    notas: null,
    esPlantilla: r.esPlantilla,
    origenRutinaId: null,
    origenPropietario: null,
    ejercicios: [],
  });

  it("guarda las propias y las asignadas, no las plantillas", async () => {
    const { ctx } = await contextoNuevo();
    const lista = [
      resumen("propia", {}),
      resumen("asignada", { propietario: "entrenador", autorId: "otro", asignada: true }),
      resumen("plantilla", { propietario: "gimnasio", autorId: null, esPlantilla: true }),
    ];
    const pedidas: string[][] = [];
    await refrescarCatalogo(ctx, {
      listarRutinas: async () => lista,
      obtenerRutinas: async (ids) => {
        pedidas.push([...ids]);
        return lista.filter((r) => ids.includes(r.id)).map(detalle);
      },
    });
    expect(pedidas).toEqual([["propia", "asignada"]]);
    expect((await rutinasSinConexion(ctx)).map((r) => r.id).sort()).toEqual(["asignada", "propia"]);
  });
});
