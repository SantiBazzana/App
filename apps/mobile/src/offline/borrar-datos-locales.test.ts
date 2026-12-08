import { borrarDatosLocales } from "./borrar-datos-locales";
import { adjuntarFoto, type ArchivosFoto } from "./foto";
import { CADENA, contextoDePrueba, OTRO_USUARIO, USUARIO } from "./pruebas/contexto-de-prueba";
import { baseDePrueba } from "./pruebas/base-de-prueba";
import { empezar, terminar } from "./sesion-local";

function archivosFalsos(): ArchivosFoto & { existentes: Set<string> } {
  const existentes = new Set<string>();
  return {
    existentes,
    async guardar(_origen, entrenamientoId) {
      const uri = `file:///fotos/${entrenamientoId}.jpg`;
      existentes.add(uri);
      return uri;
    },
    async borrar(uri) {
      existentes.delete(uri);
    },
  };
}

const TABLAS = [
  "entrenamiento_local",
  "outbox",
  "foto_pendiente",
  "anterior_por_ejercicio",
  "cache_catalogo",
  "ejercicio_local",
] as const;

describe("Borrar los datos locales del socio (C-25, D7)", () => {
  it("borra lo del socio en esa cadena, con sus fotos, y deja lo de otra persona", async () => {
    const prueba = await baseDePrueba();
    const archivos = archivosFalsos();
    const socio = contextoDePrueba(prueba);
    const otro = contextoDePrueba(prueba, { usuarioId: OTRO_USUARIO, prefijo: "c1000000" });

    for (const ctx of [socio, otro]) {
      const id = await empezar(ctx, {
        titulo: "Pecho",
        ejercicios: [{ ejercicioId: "f1000000-0000-4000-8000-000000000001", tipoEjercicio: "peso_reps" }],
      });
      await adjuntarFoto(ctx, archivos, id, "file:///galeria/foto.jpg");
      await terminar(ctx, id, {});
      await ctx.base.ejecutar(
        "insert into anterior_por_ejercicio values (?, ?, 'f1000000-0000-4000-8000-000000000001', ?, ?, '[]')",
        [ctx.usuarioId, ctx.gimnasioId, id, ctx.ahora().toISOString()],
      );
      await ctx.base.ejecutar("insert into cache_catalogo values (?, ?, 'rutina', ?, '{}', ?)", [
        ctx.usuarioId,
        ctx.gimnasioId,
        id,
        ctx.ahora().toISOString(),
      ]);
    }
    expect(archivos.existentes.size).toBe(2);

    await borrarDatosLocales(prueba.base, archivos, USUARIO, CADENA);

    for (const tabla of TABLAS) {
      const columna = ["outbox", "foto_pendiente", "ejercicio_local"].includes(tabla)
        ? `(select count(*) from ${tabla} t join entrenamiento_local e on e.id = t.entrenamiento_id where e.usuario_id = ?)`
        : `(select count(*) from ${tabla} where usuario_id = ?)`;
      const suyas = await prueba.base.primero(`select ${columna} as n`, [USUARIO]);
      expect([tabla, suyas?.n]).toEqual([tabla, 0]);
    }
    const restantes = await prueba.base.primero("select count(*) as n from entrenamiento_local where usuario_id = ?", [
      OTRO_USUARIO,
    ]);
    expect(restantes?.n).toBe(1);
    expect(await prueba.base.primero("select count(*) as n from outbox")).toEqual({ n: 1 });
    expect([...archivos.existentes]).toHaveLength(1);
  });

  it("si un archivo no se puede borrar, igual limpia la base", async () => {
    const prueba = await baseDePrueba();
    const archivos = archivosFalsos();
    const socio = contextoDePrueba(prueba);
    const id = await empezar(socio, { titulo: "Piernas" });
    await adjuntarFoto(socio, archivos, id, "file:///galeria/foto.jpg");
    archivos.borrar = async () => {
      throw new Error("sin permiso");
    };

    await borrarDatosLocales(prueba.base, archivos, USUARIO, CADENA);
    expect(await prueba.base.primero("select count(*) as n from entrenamiento_local")).toEqual({ n: 0 });
  });
});
