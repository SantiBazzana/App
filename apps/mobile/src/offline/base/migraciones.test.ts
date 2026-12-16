import { baseDePrueba } from "../pruebas/base-de-prueba";
import { numero, texto } from "./base-local";
import { MIGRACIONES, migrar } from "./migraciones";

const U = "a0000000-0000-4000-8000-000000000001";
const G = "b0000000-0000-4000-8000-000000000001";

const insertarEnCurso = (base: Awaited<ReturnType<typeof baseDePrueba>>["base"], id: string, usuario = U) =>
  base.ejecutar(
    `insert into entrenamiento_local (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, estado, actualizado_en)
     values (?, ?, ?, 'telefono-1', 'Torso', '2026-12-03T18:00:00.000Z', 'en_curso', '2026-12-03T18:00:00.000Z')`,
    [id, usuario, G],
  );

describe("Esquema local (C-15, D3)", () => {
  it("una base vacía llega a la última versión con todas las tablas", async () => {
    const { base } = await baseDePrueba(undefined, { migrada: false });
    await migrar(base);
    const version = await base.primero("PRAGMA user_version");
    expect(numero(version!, "user_version")).toBe(MIGRACIONES.length);
    const tablas = (await base.consultar("select name from sqlite_master where type = 'table' order by name")).map((f) =>
      texto(f, "name"),
    );
    expect(tablas).toEqual(
      expect.arrayContaining([
        "anterior_por_ejercicio",
        "cache_catalogo",
        "dieta_local",
        "ejercicio_local",
        "entrenamiento_local",
        "foto_pendiente",
        "outbox",
        "serie_local",
      ]),
    );
  });

  it("correr las migraciones dos veces no hace nada", async () => {
    const { base } = await baseDePrueba();
    await expect(migrar(base)).resolves.toBe(0);
  });

  it("no permite dos sesiones en curso del mismo socio y cadena (RN-EN-11)", async () => {
    const { base } = await baseDePrueba();
    await insertarEnCurso(base, "e0000000-0000-4000-8000-000000000001");
    await expect(insertarEnCurso(base, "e0000000-0000-4000-8000-000000000002")).rejects.toThrow(/UNIQUE/);
    await expect(
      insertarEnCurso(base, "e0000000-0000-4000-8000-000000000003", "a0000000-0000-4000-8000-000000000002"),
    ).resolves.toBeUndefined();
  });

  it("borrar un entrenamiento borra sus ejercicios y series", async () => {
    const { base } = await baseDePrueba();
    const e = "e0000000-0000-4000-8000-000000000001";
    await insertarEnCurso(base, e);
    await base.ejecutar(
      `insert into ejercicio_local (id, entrenamiento_id, ejercicio_id, tipo_ejercicio, orden) values ('x1', ?, 'ej', 'peso_reps', 1)`,
      [e],
    );
    await base.ejecutar(`insert into serie_local (id, ejercicio_local_id, numero, tipo_serie) values ('s1', 'x1', 1, 'normal')`);
    await base.ejecutar("delete from entrenamiento_local where id = ?", [e]);
    expect(await base.consultar("select id from serie_local")).toEqual([]);
  });

  it("una transacción que falla no deja nada escrito", async () => {
    const { base } = await baseDePrueba();
    await expect(
      base.transaccion(async (tx) => {
        await tx.ejecutar(
          `insert into entrenamiento_local (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, estado, actualizado_en)
           values ('e1', ?, ?, 'telefono-1', 'Torso', 'x', 'en_curso', 'x')`,
          [U, G],
        );
        throw new Error("falla a mitad");
      }),
    ).rejects.toThrow("falla a mitad");
    expect(await base.consultar("select id from entrenamiento_local")).toEqual([]);
  });
});
