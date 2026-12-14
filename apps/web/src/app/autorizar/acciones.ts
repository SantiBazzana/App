"use server";

import { respuestaTutorSchema } from "@app/shared";
import { headers } from "next/headers";
import { baseDelTutor } from "@/lib/tutor/base";
import type { EstadoRespuesta, EstadoRevocacion } from "@/lib/tutor/estado";
import { responderPedido, revocarPorTutor } from "@/lib/tutor/servicio";

/**
 * Server Actions públicas del tutor (C-52). No hay sesión: lo que autoriza es el token del enlace,
 * que la base valida en cada llamada. Abrir la página nunca autoriza: solo enviar el formulario.
 */

const campo = (fd: FormData, nombre: string) => {
  const v = fd.get(nombre);
  return typeof v === "string" ? v : "";
};

export async function responderAccion(_: EstadoRespuesta, fd: FormData): Promise<EstadoRespuesta> {
  const autoriza = campo(fd, "decision") !== "no";
  const escrito = { nombre: campo(fd, "nombre"), vinculo: campo(fd, "vinculo") };
  const datos = respuestaTutorSchema.safeParse({ ...escrito, declara: campo(fd, "declara") === "on" });
  if (autoriza && !datos.success) {
    const falta = datos.error.issues.some((i) => i.path[0] === "declara");
    return { resultado: falta ? "FALTA_DECLARACION" : "DATOS_INVALIDOS", ...escrito };
  }
  const base = baseDelTutor();
  if (!base) return { resultado: "ERROR", ...escrito };
  try {
    const h = await headers();
    const r = await responderPedido(base, campo(fd, "token"), {
      autoriza,
      nombre: datos.data?.nombre ?? "",
      vinculo: datos.data?.vinculo ?? "",
      declara: datos.data?.declara ?? false,
      ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
      userAgent: h.get("user-agent")?.slice(0, 500) ?? null,
    });
    return r.resultado === "AUTORIZADO"
      ? { resultado: r.resultado, mailEnviado: r.mailEnviado, urlRevocar: r.urlRevocar }
      : { resultado: r.resultado, ...escrito };
  } catch {
    // Sin el detalle: podría llevar el token o datos del tutor.
    console.error("[tutor] no se pudo guardar la respuesta");
    return { resultado: "ERROR", ...escrito };
  }
}

export async function revocarAccion(_: EstadoRevocacion, fd: FormData): Promise<EstadoRevocacion> {
  const base = baseDelTutor();
  if (!base) return { resultado: "ERROR" };
  try {
    return { resultado: (await revocarPorTutor(base, campo(fd, "token"))) ? "REVOCADA" : "ENLACE_INVALIDO" };
  } catch {
    console.error("[tutor] no se pudo revocar");
    return { resultado: "ERROR" };
  }
}
