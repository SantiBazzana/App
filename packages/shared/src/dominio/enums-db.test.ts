import { describe, expectTypeOf, it } from "vitest";
import type { Database } from "../database.types";
import type { Rol, Sexo, UnidadPeso } from "./enums";

type EnumsDb = Database["public"]["Enums"];

// Los enums de Postgres (C-02) y los de @app/shared (C-03) tienen que ser idénticos (design C-02, D8).
// Es un chequeo de tipos: si divergen, falla `pnpm typecheck`.
describe("enums de la base = enums del dominio", () => {
  it("roles: el dominio y la base tienen los mismos 5 roles", () => {
    expectTypeOf<EnumsDb["rol_membresia"]>().toEqualTypeOf<Rol>();
  });

  it("sexo", () => {
    expectTypeOf<EnumsDb["sexo"]>().toEqualTypeOf<Sexo>();
  });

  it("unidad de peso", () => {
    expectTypeOf<EnumsDb["unidad_peso"]>().toEqualTypeOf<UnidadPeso>();
  });
});
