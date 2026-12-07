import { calcularMetasDelCuestionario, leerDatos, leerValores, numeroTipeado, sumaTipeada, valoresDeMeta, valoresIniciales } from "./formulario-metas";

const HOY = "2026-12-06";

describe("numeroTipeado", () => {
  it("acepta coma o punto decimal", () => {
    expect(numeroTipeado("79,8")).toBe(79.8);
    expect(numeroTipeado("79.8")).toBe(79.8);
    expect(numeroTipeado(" 60 ")).toBe(60);
  });

  it("vacío o con letras no es un número", () => {
    expect(numeroTipeado("")).toBeNull();
    expect(numeroTipeado("abc")).toBeNull();
  });
});

describe("Requirement: Cuestionario inicial — tus datos", () => {
  const base = { sexo: "femenino" as const, fechaNacimiento: "2001-03-15", alturaCm: "165", peso: "60" };

  it("datos completos en kilos", () => {
    expect(leerDatos(base, "kg", HOY)).toEqual({ ok: true, datos: { sexo: "femenino", fechaNacimiento: "2001-03-15", alturaCm: 165, pesoKg: 60 } });
  });

  it("Requirement: Peso en la unidad del socio — 176 lb son 79,8 kg", () => {
    const r = leerDatos({ ...base, peso: "176" }, "lb", HOY);
    expect(r.ok && r.datos.pesoKg).toBeCloseTo(79.83, 2);
  });

  it("marca la altura fuera de rango y la falta de fecha", () => {
    const r = leerDatos({ ...base, alturaCm: "90", fechaNacimiento: null }, "kg", HOY);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errores).sort()).toEqual(["alturaCm", "fechaNacimiento"]);
  });

  it("marca el peso fuera de rango y el sexo sin elegir", () => {
    const r = leerDatos({ ...base, sexo: null, peso: "10" }, "kg", HOY);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errores).sort()).toEqual(["peso", "sexo"]);
  });

  it("una fecha futura no vale", () => {
    const r = leerDatos({ ...base, fechaNacimiento: "2027-01-01" }, "kg", HOY);
    expect(r.ok).toBe(false);
  });
});

describe("Requirement: Resultado editable — cálculo", () => {
  it("mujer, 60 kg, 165 cm, 25 años, ligero, mantener: 1850 kcal, 108 P, 240 C, 51 G", () => {
    const r = calcularMetasDelCuestionario(
      { sexo: "femenino", fechaNacimiento: "2001-03-15", alturaCm: 165, pesoKg: 60 },
      "ligero",
      "mantener",
      HOY,
    );
    expect(r?.metas).toEqual({ kcal: 1850, proteinasG: 108, carbohidratosG: 240, grasasG: 51 });
    expect(r?.parametros).toEqual({ version: 1, sexo: "femenino", edad: 25, pesoKg: 60, alturaCm: 165, nivelActividad: "ligero" });
  });

  it("un menor no puede calcular bajar grasa", () => {
    expect(
      calcularMetasDelCuestionario({ sexo: "masculino", fechaNacimiento: "2010-01-01", alturaCm: 170, pesoKg: 60 }, "ligero", "bajar_grasa", HOY),
    ).toBeNull();
  });
});

describe("Valores editables", () => {
  it("pasa una meta a texto, con el agua vacía si no hay", () => {
    expect(valoresDeMeta({ kcal: 1850, proteinasG: 108, carbohidratosG: 240, grasasG: 51, aguaMl: null })).toEqual({
      kcal: "1850",
      proteinasG: "108",
      carbohidratosG: "240",
      grasasG: "51",
      aguaMl: "",
    });
  });

  it("lee los valores válidos; el agua vacía es null", () => {
    const r = leerValores({ kcal: "1850", proteinasG: "108", carbohidratosG: "240", grasasG: "51,5", aguaMl: "" });
    expect(r).toEqual({ ok: true, meta: { kcal: 1850, proteinasG: 108, carbohidratosG: 240, grasasG: 51.5, aguaMl: null } });
  });

  it("Requirement: Límites de los valores editados — marca cada campo fuera de rango", () => {
    const r = leerValores({ kcal: "300", proteinasG: "1200", carbohidratosG: "", grasasG: "51", aguaMl: "20000" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errores).sort()).toEqual(["aguaMl", "carbohidratosG", "kcal", "proteinasG"]);
  });

  it("Requirement: Aviso de macros — suma lo tipeado (vacío cuenta 0)", () => {
    expect(sumaTipeada({ kcal: "2000", proteinasG: "108", carbohidratosG: "240", grasasG: "51", aguaMl: "" })).toBe(1851);
    expect(sumaTipeada({ kcal: "2000", proteinasG: "100", carbohidratosG: "", grasasG: "", aguaMl: "" })).toBe(400);
  });
});

describe("valoresIniciales", () => {
  const fila = (tipoDia: "todos" | "entreno" | "descanso", kcal: number, aguaMl: number | null = null) => ({ tipoDia, kcal, proteinasG: 100, carbohidratosG: 200, grasasG: 50, aguaMl });

  it("sin metas guardadas, el cálculo en todas y sin agua", () => {
    const v = valoresIniciales([], { kcal: 1850, proteinasG: 108, carbohidratosG: 240, grasasG: 51 });
    expect(v.distintas).toBe(false);
    expect(v.todos.kcal).toBe("1850");
    expect(v.descanso.kcal).toBe("1850");
    expect(v.todos.aguaMl).toBe("");
  });

  it("con el par guardado, edita cada una y conserva su agua", () => {
    const v = valoresIniciales([fila("entreno", 2200, 2500), fila("descanso", 1900, 2000)], null);
    expect(v.distintas).toBe(true);
    expect([v.entreno.kcal, v.entreno.aguaMl, v.descanso.kcal, v.descanso.aguaMl]).toEqual(["2200", "2500", "1900", "2000"]);
  });

  it("al volver a calcular, pisa los valores pero conserva el agua y el par", () => {
    const v = valoresIniciales([fila("entreno", 2200, 2500), fila("descanso", 1900)], { kcal: 2000, proteinasG: 120, carbohidratosG: 250, grasasG: 56 });
    expect([v.entreno.kcal, v.entreno.aguaMl, v.descanso.kcal]).toEqual(["2000", "2500", "2000"]);
    expect(v.distintas).toBe(true);
  });
});
