import "server-only";
import { textos } from "@/i18n/es-AR";
import { clienteServidor } from "@/lib/supabase/servidor";
import { exigirSeccion } from "./guardas";
import { filtrosDeMetricas } from "./metricas-formato";
import { rolPrincipal } from "./secciones";
import { listarSedes } from "./sedes";
import { contextoDelPanel } from "./servidor";

const t = textos.panel.metricas;

/** Lo que comparten las dos pantallas de Métricas: guarda, sedes elegibles y filtros de la URL. */
export async function prepararMetricas(slug: string, parametros: Record<string, string | string[] | undefined>) {
  const ctx = exigirSeccion(await contextoDelPanel(slug), "metricas");
  const supabase = await clienteServidor();
  const esJefe = rolPrincipal(ctx.roles) === "jefe_admin";
  const sedes = (await listarSedes(supabase, ctx.cadena.id)).filter((s) => s.estado === "activa");
  const filtros = filtrosDeMetricas(parametros);
  // Una sede que no está en la lista no llega a la base.
  const elegida = sedes.find((s) => s.id === filtros.sedeId) ?? null;
  const unica = !esJefe && sedes.length === 1 ? (sedes[0] ?? null) : null;
  return {
    ctx,
    supabase,
    esJefe,
    elegida,
    unica,
    filtros: { ...filtros, sedeId: elegida?.id ?? null },
    /** Nombre que acompaña los textos; null = toda la cadena. */
    nombreDeSede: (elegida ?? unica)?.nombre ?? (esJefe ? null : t.tusSedes),
    selector:
      sedes.length > 1
        ? {
            nombre: "sede",
            etiqueta: t.filtroSede,
            valor: elegida?.id ?? "",
            opciones: [
              { valor: "", texto: esJefe ? t.todaLaCadena : t.todasTusSedes },
              ...sedes.map((s) => ({ valor: s.id, texto: s.nombre })),
            ],
          }
        : null,
  };
}
