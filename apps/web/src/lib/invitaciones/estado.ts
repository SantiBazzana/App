import type { EstadoHttp } from "@/lib/plataforma/errores";
import type { ReporteAlta } from "./nucleo";

/** Estado que devuelven las Server Actions de plataforma (C-08) y del panel (C-36). */
export interface EstadoAccion {
  ok: boolean | null;
  estado?: EstadoHttp;
  mensaje: string | null;
}

export interface EstadoRevision extends EstadoAccion {
  reporte: ReporteAlta | null;
}

export type AccionDeFormulario<E extends EstadoAccion = EstadoAccion> = (estado: E, datos: FormData) => Promise<E>;
