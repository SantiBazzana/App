import { SECCIONES_NUTRICIONISTA, type Objetivo, type SeccionNutricionista } from "@app/shared";
import type { Supabase } from "@/lib/invitaciones/nucleo";

/**
 * C-55b: cómo se muestra en la ficha lo que el socio comparte de más. La base ya filtró: lo apagado no
 * llega. `firmador` es la service role y solo firma la dirección de las rutas que devolvió esa lectura.
 */

const SEGUNDOS_DE_FOTO = 600;

export type EstadoDeSeccion = "si" | "no" | "menor";

export function queComparte(secciones: readonly SeccionNutricionista[], esMenor: boolean) {
  return [
    { clave: "comidas" as const, estado: "si" as EstadoDeSeccion },
    ...SECCIONES_NUTRICIONISTA.map((clave) => ({
      clave,
      estado: (esMenor && clave === "fotos_progreso" ? "menor" : secciones.includes(clave) ? "si" : "no") as EstadoDeSeccion,
    })),
  ];
}

export function resumenDePeso(peso: readonly { fecha?: string; kg: number }[]): { ultimo: number; cambio: number | null } | null {
  const primero = peso[0];
  const ultimo = peso.at(-1);
  if (!primero || !ultimo) return null;
  return { ultimo: ultimo.kg, cambio: peso.length > 1 ? Math.round((ultimo.kg - primero.kg) * 10) / 10 : null };
}

const FIJAS = ["grasaPct", "cinturaCm", "caderaCm", "brazoCm", "piernaCm"] as const;

interface Medida extends Record<(typeof FIJAS)[number], number | null> {
  fecha: string;
  zonas: readonly { nombre: string; tipo: "perimetro" | "pliegue"; valor: number }[];
}

export type ColumnaDeMedida = { clave: (typeof FIJAS)[number] } | { clave: string; nombre: string; unidad: "cm" | "mm" };

export function columnasDeMedidas(medidas: readonly Medida[]) {
  const zonas = new Map<string, { clave: string; nombre: string; unidad: "cm" | "mm" }>();
  for (const z of medidas.flatMap((m) => m.zonas)) {
    const clave = `zona:${z.tipo}:${z.nombre}`;
    zonas.set(clave, { clave, nombre: z.nombre, unidad: z.tipo === "pliegue" ? "mm" : "cm" });
  }
  const fijas = FIJAS.filter((c) => medidas.some((m) => m[c] !== null));
  const columnas: ColumnaDeMedida[] = [...fijas.map((clave) => ({ clave })), ...zonas.values()];
  const filas = medidas.map((m) => ({
    fecha: m.fecha,
    valores: [
      ...fijas.map((c) => m[c]),
      ...[...zonas.keys()].map((k) => m.zonas.find((z) => `zona:${z.tipo}:${z.nombre}` === k)?.valor ?? null),
    ],
  }));
  return { columnas, filas };
}

export async function firmarFotosDeFicha(
  firmador: Pick<Supabase, "storage"> | null,
  ficha: { comidas: readonly { fotoRuta?: string }[]; fotosProgreso?: readonly { ruta: string }[] },
): Promise<{ comida: Record<string, string>; progreso: Record<string, string> }> {
  const firmar = async (bucket: "fotos-comida" | "fotos-progreso", rutas: string[]) => {
    const salida: Record<string, string> = {};
    if (!firmador || rutas.length === 0) return salida;
    const r = await firmador.storage.from(bucket).createSignedUrls(rutas, SEGUNDOS_DE_FOTO);
    // Si la firma falla, la ficha sale sin fotos antes que no salir.
    for (const f of r.data ?? []) if (f.path && f.signedUrl) salida[f.path] = f.signedUrl;
    return salida;
  };
  return {
    comida: await firmar("fotos-comida", ficha.comidas.flatMap((c) => (c.fotoRuta ? [c.fotoRuta] : []))),
    progreso: await firmar("fotos-progreso", (ficha.fotosProgreso ?? []).map((f) => f.ruta)),
  };
}

export function objetivosPermitidos(f: { esMenor: boolean; deficitHabilitado: boolean }): Objetivo[] | undefined {
  return f.esMenor && !f.deficitHabilitado ? ["mantener", "ganar_musculo"] : undefined;
}
