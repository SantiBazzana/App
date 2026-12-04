import { adjuntarFoto, procesarFotos, quitarFoto, rutaDeFotoEntreno, type ArchivosFoto } from "./foto";
import { BANCA, contextoNuevo, USUARIO } from "./pruebas/contexto-de-prueba";
import { servidorFalso } from "./pruebas/servidor-falso";
import { descartar, empezar, leerEntrenamiento, terminar } from "./sesion-local";
import { procesarCola } from "./sincronizador";

function archivosFalsos(): ArchivosFoto & { existentes: Set<string> } {
  const existentes = new Set<string>();
  let n = 0;
  return {
    existentes,
    async guardar(_origen, entrenamientoId) {
      const uri = `file:///docs/fotos-entreno/${entrenamientoId}-${++n}.jpg`;
      existentes.add(uri);
      return uri;
    },
    async borrar(uri) {
      existentes.delete(uri);
    },
  };
}

async function preparar() {
  const { ctx } = await contextoNuevo();
  const servidor = servidorFalso();
  const archivos = archivosFalsos();
  const red = { hay: true };
  const opciones = { servidor, hayRed: async () => red.hay, azar: () => 0.5 };
  const id = await empezar(ctx, { titulo: "Torso", ejercicios: [{ ejercicioId: BANCA, tipoEjercicio: "peso_reps" }] });
  await terminar(ctx, id, {});
  return { ctx, servidor, archivos, red, opciones, id };
}

describe("Requirement: Foto del entrenamiento con subida diferida", () => {
  it("se copia a la carpeta de la app y queda pendiente de subir", async () => {
    const { ctx, archivos, id } = await preparar();
    await adjuntarFoto(ctx, archivos, id, "file:///cache/picker/abc.jpg");
    expect((await leerEntrenamiento(ctx, id)).fotoLocal).toBe(`file:///docs/fotos-entreno/${id}-1.jpg`);
    expect(await ctx.base.primero("select count(*) as n from foto_pendiente")).toEqual({ n: 1 });
  });

  it("sin conexión: al volver la red, se sube a la carpeta del socio y el entrenamiento se sincroniza con la ruta", async () => {
    const { ctx, servidor, archivos, red, opciones, id } = await preparar();
    red.hay = false;
    await adjuntarFoto(ctx, archivos, id, "file:///cache/picker/abc.jpg");
    await procesarFotos(ctx, opciones);
    expect(servidor.fotos.size).toBe(0);

    red.hay = true;
    await procesarFotos(ctx, opciones);
    const ruta = rutaDeFotoEntreno(USUARIO, id, `file:///docs/fotos-entreno/${id}-1.jpg`);
    expect(ruta).toBe(`${USUARIO}/${id}/${id}-1.jpg`);
    expect(servidor.fotos.get(ruta)).toBe(`file:///docs/fotos-entreno/${id}-1.jpg`);
    await procesarCola(ctx, opciones);
    expect(servidor.guardados.get(id)!.fotoPath).toBe(ruta);
    expect(await leerEntrenamiento(ctx, id)).toMatchObject({ fotoPath: ruta, estado: "sincronizado" });
    expect(await ctx.base.primero("select count(*) as n from foto_pendiente")).toEqual({ n: 0 });
  });

  it("si la subida falla, el entrenamiento se sincroniza igual y la foto se reintenta", async () => {
    const { ctx, servidor, archivos, opciones, id } = await preparar();
    await adjuntarFoto(ctx, archivos, id, "file:///cache/picker/abc.jpg");
    servidor.fallarFotos(1);
    const r = await procesarFotos(ctx, opciones);
    await procesarCola(ctx, opciones);
    expect(servidor.guardados.get(id)!.fotoPath).toBeNull();
    expect(r.proximoIntento).toBe(new Date(ctx.ahora().getTime() + 5_000).toISOString());
    ctx.avanzar(5_000);
    await procesarFotos(ctx, opciones);
    await procesarCola(ctx, opciones);
    expect(servidor.guardados.get(id)!.fotoPath).not.toBeNull();
    expect(servidor.guardados.get(id)!.version).toBe(2);
  });

  it("cambiar la foto borra la copia anterior; quitarla borra la copia y la ruta", async () => {
    const { ctx, archivos, opciones, id } = await preparar();
    await adjuntarFoto(ctx, archivos, id, "file:///cache/a.jpg");
    await adjuntarFoto(ctx, archivos, id, "file:///cache/b.jpg");
    expect([...archivos.existentes]).toEqual([`file:///docs/fotos-entreno/${id}-2.jpg`]);
    await procesarFotos(ctx, opciones);
    await quitarFoto(ctx, archivos, id);
    expect(archivos.existentes.size).toBe(0);
    const e = await leerEntrenamiento(ctx, id);
    expect(e).toMatchObject({ fotoLocal: null, fotoPath: null, estado: "pendiente" });
  });

  it("descartar una sesión con foto borra la copia local", async () => {
    const { ctx } = await contextoNuevo();
    const archivos = archivosFalsos();
    const id = await empezar(ctx, { titulo: "Torso" });
    await adjuntarFoto(ctx, archivos, id, "file:///cache/a.jpg");
    const { fotoLocal } = await descartar(ctx, id);
    if (fotoLocal) await archivos.borrar(fotoLocal);
    expect(archivos.existentes.size).toBe(0);
  });
});
