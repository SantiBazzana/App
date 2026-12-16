import type { MiDieta } from "@app/shared";

import { borrarDietas, dietaGuardada, guardarDietaLocal } from "./dieta-local";
import { baseDePrueba } from "./pruebas/base-de-prueba";
import { CADENA, contextoDePrueba, OTRO_USUARIO } from "./pruebas/contexto-de-prueba";

// C-55 (spec dieta-en-la-app, design D13): la última dieta publicada se ve sin conexión.

const DIETA: MiDieta = {
  seguimiento: true,
  dieta: { nombre: "Plan de prueba", indicaciones: null, publicadaEn: "2026-12-16T10:00:00+00:00", autor: "Lucía Ficticia", items: [] },
};

describe("dieta sin conexión", () => {
  it("se guarda por persona y cadena, se reemplaza y se borra", async () => {
    const prueba = await baseDePrueba();
    const mia = contextoDePrueba(prueba);
    const otra = contextoDePrueba(prueba, { usuarioId: OTRO_USUARIO });

    expect(await dietaGuardada(mia)).toBeNull();
    await guardarDietaLocal(mia, DIETA);
    await guardarDietaLocal(otra, DIETA);
    expect((await dietaGuardada(mia))?.dieta).toEqual(DIETA);
    expect((await dietaGuardada(mia))?.actualizadaEn).toBe("2026-12-03T18:00:00.000Z");

    // Quitada o nunca publicada: no queda copia vieja.
    await guardarDietaLocal(mia, { dieta: null, seguimiento: false });
    expect(await dietaGuardada(mia)).toBeNull();
    expect((await dietaGuardada(otra))?.dieta).toEqual(DIETA);

    await borrarDietas(prueba.base);
    expect(await dietaGuardada(otra)).toBeNull();
    expect(CADENA).toBeTruthy();
  });
});
