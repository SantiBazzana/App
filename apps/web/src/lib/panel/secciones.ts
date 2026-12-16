import type { Database } from "@app/shared";

/** Roles que entran al panel de una cadena (design D2). Orden = precedencia para `rolPrincipal`. */
export const ROLES_DE_STAFF = ["jefe_admin", "admin_sede", "entrenador", "nutricionista"] as const;
export type RolDeStaff = (typeof ROLES_DE_STAFF)[number];

export function esRolDeStaff(rol: Database["public"]["Enums"]["rol_membresia"]): rol is RolDeStaff {
  return (ROLES_DE_STAFF as readonly string[]).includes(rol);
}

export type IdSeccion =
  | "inicio"
  | "socios"
  | "equipo"
  | "sedes"
  | "rutinas"
  | "biblioteca"
  | "desafios"
  | "metricas"
  | "avisos"
  | "marca"
  | "nutricion";

export interface Seccion {
  id: IdSeccion;
  /** Ruta relativa a `/panel/<cadena>` ("" = Inicio). */
  ruta: string;
  roles: readonly RolDeStaff[];
  /** Si ya hay páginas. Las que no, se listan con "Pronto" y sin enlace (D4). */
  disponible: boolean;
}

const TODOS: readonly RolDeStaff[] = ROLES_DE_STAFF;
// C-55: el nutricionista ve solo Inicio y Nutrición; nadie más ve Nutrición sin ese rol.
const DE_SALA: readonly RolDeStaff[] = ["jefe_admin", "admin_sede", "entrenador"];
const ADMINS: readonly RolDeStaff[] = ["jefe_admin", "admin_sede"];

/** Mapa único de secciones del panel por rol (design D4, matriz RBAC de knowledge-base/03). */
export const SECCIONES: readonly Seccion[] = [
  { id: "inicio", ruta: "", roles: TODOS, disponible: true },
  { id: "socios", ruta: "socios", roles: DE_SALA, disponible: true }, // C-36 (C-40 suma el progreso)
  { id: "equipo", ruta: "equipo", roles: ADMINS, disponible: true }, // C-36
  { id: "sedes", ruta: "sedes", roles: ADMINS, disponible: true }, // C-36
  { id: "rutinas", ruta: "rutinas", roles: DE_SALA, disponible: true }, // C-39
  { id: "biblioteca", ruta: "biblioteca", roles: ADMINS, disponible: true }, // C-38
  { id: "desafios", ruta: "desafios", roles: ADMINS, disponible: true }, // C-41
  { id: "metricas", ruta: "metricas", roles: ADMINS, disponible: true }, // C-42
  { id: "avisos", ruta: "avisos", roles: ADMINS, disponible: true }, // C-43 (el entrenador no manda avisos, PA-14)
  { id: "marca", ruta: "marca", roles: ["jefe_admin"], disponible: true }, // C-37
  { id: "nutricion", ruta: "nutricion", roles: ["nutricionista"], disponible: true }, // C-55
];

/** Secciones que ve una persona con esos roles en la cadena: la unión, en el orden del mapa. */
export function seccionesVisibles(roles: readonly RolDeStaff[]): Seccion[] {
  return SECCIONES.filter((s) => s.roles.some((r) => roles.includes(r)));
}

export function puedeVer(roles: readonly RolDeStaff[], seccion: string): boolean {
  return seccionesVisibles(roles).some((s) => s.id === seccion);
}

/** El rol que se muestra y que decide el Inicio: jefe > admin de sede > entrenador > nutricionista. */
export function rolPrincipal(roles: readonly RolDeStaff[]): RolDeStaff | null {
  return ROLES_DE_STAFF.find((r) => roles.includes(r)) ?? null;
}
