import { CLAVE_DISPOSITIVO, obtenerDispositivo, type Almacen } from "./dispositivo";

const almacenEnMemoria = (): Almacen & { datos: Map<string, string> } => {
  const datos = new Map<string, string>();
  return {
    datos,
    getItem: async (k) => datos.get(k) ?? null,
    setItem: async (k, v) => void datos.set(k, v),
  };
};

describe("Requirement: Una sesión en curso por socio en el teléfono — identificador del dispositivo (D4)", () => {
  it("se crea la primera vez y se guarda", async () => {
    const almacen = almacenEnMemoria();
    const id = await obtenerDispositivo(almacen, () => "d0000000-0000-4000-8000-000000000001");
    expect(id).toBe("d0000000-0000-4000-8000-000000000001");
    expect(almacen.datos.get(CLAVE_DISPOSITIVO)).toBe(id);
  });

  it("no cambia en las aperturas siguientes, aunque se cierre sesión", async () => {
    const almacen = almacenEnMemoria();
    let n = 0;
    const nuevoId = () => `d0000000-0000-4000-8000-00000000000${++n}`;
    const primero = await obtenerDispositivo(almacen, nuevoId);
    const segundo = await obtenerDispositivo(almacen, nuevoId);
    expect(segundo).toBe(primero);
  });
});
