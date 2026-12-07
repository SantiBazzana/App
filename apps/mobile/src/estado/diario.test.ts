jest.mock("@/lib/supabase", () => ({ supabase: {} }));
jest.mock("@/lib/diario", () => ({
  ...jest.requireActual<typeof import("@/lib/diario")>("@/lib/diario"),
  borrarItem: jest.fn(async () => ({ ok: true })),
}));

// eslint-disable-next-line import/first
import { borrarItem, type ItemDiario } from "@/lib/diario";
// eslint-disable-next-line import/first
import { deshacerBorrado, DESHACER_MS, programarBorrado, reiniciarBorrados } from "./diario";

const item = (id: string) => ({ id, nombre: id }) as ItemDiario;

describe("estado/diario — borrar con deshacer (D5)", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.mocked(borrarItem).mockClear();
    reiniciarBorrados();
  });
  afterEach(() => jest.useRealTimers());

  it("borra en la base recién a los 5 segundos", async () => {
    const alBorrar = jest.fn();
    programarBorrado({ item: item("a"), fecha: "2026-12-07" }, alBorrar);
    jest.advanceTimersByTime(DESHACER_MS - 1);
    expect(borrarItem).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    expect(borrarItem).toHaveBeenCalledWith("a");
    expect(alBorrar).toHaveBeenCalledWith({ ok: true });
  });

  it("deshacer cancela el borrado", async () => {
    programarBorrado({ item: item("a"), fecha: "2026-12-07" }, jest.fn());
    deshacerBorrado();
    await jest.advanceTimersByTimeAsync(DESHACER_MS * 2);
    expect(borrarItem).not.toHaveBeenCalled();
  });

  it("un segundo borrado confirma el anterior en el momento", async () => {
    programarBorrado({ item: item("a"), fecha: "2026-12-07" }, jest.fn());
    programarBorrado({ item: item("b"), fecha: "2026-12-07" }, jest.fn());
    await jest.advanceTimersByTimeAsync(0);
    expect(borrarItem).toHaveBeenCalledWith("a");
    expect(borrarItem).not.toHaveBeenCalledWith("b");
  });
});
