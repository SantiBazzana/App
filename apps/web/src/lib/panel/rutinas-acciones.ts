import type { Database } from "@app/shared";
import type { RolDeStaff } from "./secciones";

/**
 * Qué puede hacer cada rol del panel con cada rutina (C-39, design D5). Lo usan la interfaz, para
 * mostrar u ocultar botones, y las acciones del servidor, para no llamar a la base en vano. La base
 * vuelve a validar todo (D1). Sin dependencias del servidor: se importa también desde componentes cliente.
 */

export type PropietarioRutina = Database["public"]["Enums"]["propietario_rutina"];

export interface RutinaParaAcciones {
  propietario: PropietarioRutina;
  esPlantilla: boolean;
  usuarioId: string | null;
}

export type TipoDeRutina = "general" | "plantilla_gimnasio" | "plantilla_entrenador" | "para_asignar";

export interface AccionesDeRutina {
  editar: boolean;
  borrar: boolean;
  duplicar: boolean;
  asignar: boolean;
}

export function tipoDeRutina(r: RutinaParaAcciones): TipoDeRutina | null {
  switch (r.propietario) {
    case "plataforma":
      return "general";
    case "gimnasio":
      return "plantilla_gimnasio";
    case "entrenador":
      return r.esPlantilla ? "plantilla_entrenador" : "para_asignar";
    default:
      return null;
  }
}

const NINGUNA: AccionesDeRutina = { editar: false, borrar: false, duplicar: false, asignar: false };

export function accionesDeRutina(r: RutinaParaAcciones, roles: readonly RolDeStaff[], uid: string): AccionesDeRutina {
  const admin = roles.includes("jefe_admin") || roles.includes("admin_sede");
  const entrenador = roles.includes("entrenador");
  const propia = entrenador && r.usuarioId === uid;

  switch (tipoDeRutina(r)) {
    case "general":
      return { editar: false, borrar: false, duplicar: admin || entrenador, asignar: entrenador };
    case "plantilla_gimnasio":
      return { editar: admin, borrar: admin, duplicar: admin || entrenador, asignar: entrenador };
    case "plantilla_entrenador":
      return { editar: propia, borrar: propia, duplicar: admin || entrenador, asignar: entrenador };
    case "para_asignar":
      // Solo la ve su entrenador; la administración la ve en "Asignaciones", sin acciones.
      return propia ? { editar: true, borrar: true, duplicar: true, asignar: true } : NINGUNA;
    default:
      return NINGUNA;
  }
}

/** Quién crea cada tipo: plantillas del gimnasio la administración; el resto, el entrenador (design D6). */
export function puedeCrear(tipo: Exclude<TipoDeRutina, "general">, roles: readonly RolDeStaff[]): boolean {
  if (tipo === "plantilla_gimnasio") return roles.includes("jefe_admin") || roles.includes("admin_sede");
  return roles.includes("entrenador");
}

/** Solo el entrenador asigna (decisión del usuario del 2026-12-11). */
export const puedeAsignar = (roles: readonly RolDeStaff[]) => roles.includes("entrenador");

export const PESTANAS_DE_RUTINAS = ["mias", "gimnasio", "generales", "otros", "mis-asignaciones", "asignaciones"] as const;
export type PestanaDeRutinas = (typeof PESTANAS_DE_RUTINAS)[number];

const SOLO_ENTRENADOR: readonly PestanaDeRutinas[] = ["mias", "otros", "mis-asignaciones"];

/** Pestañas de la sección según los roles: la unión, en un orden fijo (D5). */
export function pestanasDeRutinas(roles: readonly RolDeStaff[]): PestanaDeRutinas[] {
  const admin = roles.includes("jefe_admin") || roles.includes("admin_sede");
  const entrenador = roles.includes("entrenador");
  return PESTANAS_DE_RUTINAS.filter((p) => {
    if (SOLO_ENTRENADOR.includes(p)) return entrenador;
    if (p === "asignaciones") return admin;
    return true;
  });
}

/**
 * "Santiago P.": nombre y la inicial del apellido, como `privado.nombre_visible` (C-39 D2). Lo usa la
 * vista previa de los nombres que va a crear la asignación; el nombre definitivo lo pone la base.
 */
export function nombreVisible(nombre: string | null, apellido: string | null): string | null {
  const n = nombre?.trim();
  if (!n) return null;
  const inicial = apellido?.trim().charAt(0).toLocaleUpperCase("es-AR");
  return inicial ? `${n} ${inicial}.` : n;
}

/** "Santiago P." → "SP", para el avatar. */
export function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toLocaleUpperCase("es-AR"))
    .join("");
}

const normalizar = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es-AR");

/** Si alguno de los textos contiene la búsqueda, sin acentos ni mayúsculas. Sin búsqueda, todo coincide. */
export function coincide(textos: string | readonly string[], busqueda: string): boolean {
  const q = normalizar(busqueda.trim());
  if (!q) return true;
  return (typeof textos === "string" ? [textos] : textos).some((t) => normalizar(t).includes(q));
}
