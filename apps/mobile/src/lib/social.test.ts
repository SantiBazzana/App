import { activarSocial, listaSocial, textoDeErrorSocial } from "./social";

const mockRpc = jest.fn(async (): Promise<{ data: unknown; error: unknown }> => ({ data: [], error: null }));
jest.mock("./supabase", () => ({ supabase: { rpc: (...args: unknown[]) => mockRpc(...(args as [])) } }));

beforeEach(() => mockRpc.mockClear());

it("activa con la versión del texto aceptado", async () => {
  await activarSocial("g1", "Sofi");
  expect(mockRpc).toHaveBeenCalledWith("activar_perfil_social", { p_gimnasio: "g1", p_alias: "Sofi", p_version: expect.any(String) });
});

it("los bloqueados tienen su propia función", async () => {
  await listaSocial("g1", "bloqueados");
  await listaSocial("g1", "seguidos");
  expect(mockRpc).toHaveBeenNthCalledWith(1, "listar_bloqueados_social", { p_gimnasio: "g1" });
  expect(mockRpc).toHaveBeenNthCalledWith(2, "listar_seguimiento_social", { p_gimnasio: "g1", p_lado: "seguidos" });
});

it("tira el error de la base para que se traduzca", async () => {
  mockRpc.mockResolvedValueOnce({ data: null, error: { message: "ALIAS_EN_USO" } });
  await expect(activarSocial("g1", "Sofi")).rejects.toEqual({ message: "ALIAS_EN_USO" });
  expect(textoDeErrorSocial({ message: "ALIAS_EN_USO" })).toBe("Ese alias ya lo usa otro socio. Probá con otro.");
  expect(textoDeErrorSocial(new Error("cualquier cosa"))).toBe("No pudimos hacerlo. Probá de nuevo.");
});
