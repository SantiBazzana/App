// pnpm tools:crear-gimnasio — alta de una cadena desde la terminal (design C-08 D11).
//
// Ingresa como superadmin (SUPERADMIN_EMAIL / SUPERADMIN_CLAVE) y usa el mismo servicio que el panel:
// mismas RPC, mismo control de permisos y mismo registro de acciones. La service role
// (SUPABASE_SERVICE_ROLE_KEY) se usa solo para crear la cuenta de un Jefe que todavía no existe.
//
// Ejemplo:
//   pnpm tools:crear-gimnasio --nombre "Cadena Ejemplo" --slug cadena-ejemplo --plan Demo \
//     --sede Centro --sede Norte --jefe-email jefe@ejemplo.test --jefe-nombre Ana --jefe-apellido Ejemplo \
//     --invitacion-socios 100
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@app/shared";
import { configurarEnviador, urlDelSitio, type Entorno } from "../apps/web/src/lib/mails-config";
import { crearCuentaSinContrasena } from "../apps/web/src/lib/supabase/cuenta-jefe";
import * as plataforma from "../apps/web/src/lib/plataforma/servicio";

const URL_LOCAL = "http://127.0.0.1:54321";
const CLAVE_PUBLICA_LOCAL = "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";

export interface Resumen {
  cadenaId: string;
  sedes: { nombre: string; id: string }[];
  jefe: { email: string; cuentaNueva: boolean; mailEnviado: boolean; errorMail?: string } | null;
  invitacion: { codigo: string; url: string } | null;
}

/** Error con el código estable del servicio (`SIN_PERMISO`, `SLUG_EN_USO`…) para la salida y los tests. */
export class ErrorDeAlta extends Error {
  readonly codigo: string;
  constructor(codigo: string, paso: string) {
    super(`${paso}: ${codigo}`);
    this.codigo = codigo;
  }
}

function valor<T>(r: plataforma.Respuesta<T>, paso: string): T {
  if (!r.ok) throw new ErrorDeAlta(r.error, paso);
  return r.valor;
}

export async function crearGimnasio(argumentos: string[], entorno: Entorno): Promise<Resumen> {
  const { values: a } = parseArgs({
    args: argumentos,
    options: {
      nombre: { type: "string" },
      slug: { type: "string" },
      plan: { type: "string" },
      sede: { type: "string", multiple: true },
      "jefe-email": { type: "string" },
      "jefe-nombre": { type: "string" },
      "jefe-apellido": { type: "string" },
      "invitacion-socios": { type: "string" },
    },
    strict: true,
  });
  if (!a.nombre || !a.slug || !a.plan) throw new ErrorDeAlta("FALTAN_ARGUMENTOS", "argumentos (--nombre, --slug y --plan)");
  if (!entorno.SUPERADMIN_EMAIL || !entorno.SUPERADMIN_CLAVE) throw new ErrorDeAlta("FALTAN_CREDENCIALES", "entorno (SUPERADMIN_EMAIL y SUPERADMIN_CLAVE)");

  const url = entorno.NEXT_PUBLIC_SUPABASE_URL ?? URL_LOCAL;
  const supabase = createClient<Database>(url, entorno.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? CLAVE_PUBLICA_LOCAL, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const ingreso = await supabase.auth.signInWithPassword({ email: entorno.SUPERADMIN_EMAIL, password: entorno.SUPERADMIN_CLAVE });
  if (ingreso.error) throw new ErrorDeAlta("CREDENCIALES_INVALIDAS", "ingreso");

  const ctx: plataforma.Contexto = {
    supabase,
    enviador: () => configurarEnviador(entorno),
    crearUsuario: (datos) => {
      const claveServicio = entorno.SUPABASE_SERVICE_ROLE_KEY;
      if (!claveServicio) throw new ErrorDeAlta("SERVICIO_SIN_CONFIGURAR", "cuenta del Jefe");
      return crearCuentaSinContrasena({ url, claveServicio }, datos);
    },
    sitioUrl: urlDelSitio(entorno),
  };

  const planes = valor(await plataforma.listarPlanes(ctx), "planes");
  const buscado = a.plan.trim().toLowerCase();
  const plan = planes.find((p) => p.id === a.plan || p.nombre.toLowerCase() === buscado);
  if (!plan) throw new ErrorDeAlta("PLAN_INEXISTENTE", `plan "${a.plan}" (hay: ${planes.map((p) => p.nombre).join(", ")})`);

  const cadenaId = valor(await plataforma.crearCadena(ctx, { nombre: a.nombre, slug: a.slug, planId: plan.id }), "cadena");

  const sedes: Resumen["sedes"] = [];
  for (const nombre of a.sede ?? []) {
    sedes.push({ nombre, id: valor(await plataforma.crearSede(ctx, cadenaId, { nombre, direccion: "" }), `sede "${nombre}"`) });
  }

  let jefe: Resumen["jefe"] = null;
  if (a["jefe-email"]) {
    const datos = { email: a["jefe-email"], nombre: a["jefe-nombre"] ?? "", apellido: a["jefe-apellido"] ?? "" };
    const r = valor(await plataforma.sumarJefe(ctx, cadenaId, datos), "Jefe");
    jefe = { email: datos.email, cuentaNueva: r.cuentaNueva, mailEnviado: r.mailEnviado, errorMail: r.errorMail };
  }

  let invitacion: Resumen["invitacion"] = null;
  if (a["invitacion-socios"]) {
    const sede = sedes[0];
    if (!sede) throw new ErrorDeAlta("SEDE_REQUERIDA", "invitación (hace falta al menos una --sede)");
    const inv = valor(
      await plataforma.crearInvitacion(ctx, cadenaId, { rol: "socio", sedeId: sede.id, usos: a["invitacion-socios"], dias: 30 }),
      "invitación",
    );
    invitacion = { codigo: inv.codigo, url: plataforma.urlDeInvitacion(ctx.sitioUrl, inv.codigo) };
  }

  await supabase.auth.signOut();
  return { cadenaId, sedes, jefe, invitacion };
}

if (import.meta.main) {
  try {
    const r = await crearGimnasio(process.argv.slice(2), process.env);
    console.log(`Cadena creada: ${r.cadenaId}`);
    for (const s of r.sedes) console.log(`  Sede ${s.nombre}: ${s.id}`);
    if (r.jefe) {
      const cuenta = r.jefe.cuentaNueva ? "cuenta nueva" : "cuenta existente";
      const mail = r.jefe.mailEnviado ? "enviado" : `SIN ENVIAR: ${r.jefe.errorMail ?? "sin detalle"}`;
      console.log(`  Jefe ${r.jefe.email} (${cuenta}, mail ${mail})`);
    }
    if (r.invitacion) console.log(`  Invitación de socios: ${r.invitacion.codigo} — ${r.invitacion.url}`);
  } catch (error) {
    const codigo = error instanceof ErrorDeAlta ? error.codigo : "DESCONOCIDO";
    console.error(`No se pudo crear el gimnasio. ${error instanceof Error ? error.message : String(error)}`);
    console.error(`CODIGO=${codigo}`);
    process.exitCode = 1;
  }
}
