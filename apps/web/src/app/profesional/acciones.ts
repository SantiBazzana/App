"use server";

import { metaProfesionalSchema, type MetaProfesional } from "@app/shared";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { EstadoDeAccion } from "@/lib/profesional/estado";
import { aceptarInvitacion, guardarMeta, habilitarDeficit } from "@/lib/profesional/diario";
import { clienteServidor } from "@/lib/supabase/servidor";

const esGuid = (v: unknown): v is string =>
  typeof v === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

/** Acepta la invitación con la sesión de quien la abre: la base compara su email con el invitado. */
export async function aceptarAccion(formulario: FormData): Promise<void> {
  const token = String(formulario.get("token") ?? "");
  const r = await aceptarInvitacion(await clienteServidor(), token);
  redirect(
    r.estado === "ok"
      ? `/profesional/socio/${r.accesoId}`
      : `/profesional/invitacion/${encodeURIComponent(token)}?error=1`,
  );
}

export async function salirAccion(): Promise<void> {
  await (await clienteServidor()).auth.signOut();
  redirect("/profesional/ingreso");
}

const numero = (f: FormData, campo: string) => {
  const v = String(f.get(campo) ?? "")
    .replace(",", ".")
    .trim();
  return v === "" ? null : Number(v);
};

function metaDeFormulario(f: FormData): MetaProfesional {
  const dia = (prefijo: string, tipoDia: "todos" | "entreno" | "descanso") => ({
    tipoDia,
    kcal: numero(f, `${prefijo}_kcal`),
    proteinasG: numero(f, `${prefijo}_proteinasG`),
    carbohidratosG: numero(f, `${prefijo}_carbohidratosG`),
    grasasG: numero(f, `${prefijo}_grasasG`),
    aguaMl: numero(f, `${prefijo}_aguaMl`),
  });
  const distintos = f.get("distintos") === "on";
  return {
    objetivo: String(f.get("objetivo") ?? ""),
    metas: distintos
      ? [dia("entreno", "entreno"), dia("descanso", "descanso")]
      : [dia("todos", "todos")],
  } as unknown as MetaProfesional;
}

export async function guardarMetasAccion(
  _previo: EstadoDeAccion,
  formulario: FormData,
): Promise<EstadoDeAccion> {
  const accesoId = formulario.get("accesoId");
  if (!esGuid(accesoId)) return { resultado: "ERROR", codigo: "DATOS_INVALIDOS" };
  const config = metaProfesionalSchema.safeParse(metaDeFormulario(formulario));
  if (!config.success) return { resultado: "ERROR", codigo: "DATOS_INVALIDOS" };
  const codigo = await guardarMeta(await clienteServidor(), accesoId, config.data);
  if (codigo) return { resultado: "ERROR", codigo };
  revalidatePath(`/profesional/socio/${accesoId}`);
  return { resultado: "OK" };
}

export async function deficitAccion(
  _previo: EstadoDeAccion,
  formulario: FormData,
): Promise<EstadoDeAccion> {
  const accesoId = formulario.get("accesoId");
  if (!esGuid(accesoId)) return { resultado: "ERROR", codigo: "DATOS_INVALIDOS" };
  const codigo = await habilitarDeficit(
    await clienteServidor(),
    accesoId,
    formulario.get("habilitar") === "si",
  );
  if (codigo) return { resultado: "ERROR", codigo };
  revalidatePath(`/profesional/socio/${accesoId}`);
  return { resultado: "OK" };
}
