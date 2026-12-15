import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import {
  DiarioProfesional,
  pestanasDe,
  type Pestana,
} from "@/componentes/profesional/DiarioProfesional";
import { textos } from "@/i18n/es-AR";
import { abrirDiario, misSocios } from "@/lib/profesional/diario";
import { clienteServidor } from "@/lib/supabase/servidor";
import { clienteDeProfesional } from "@/lib/supabase/servicio";

const t = textos.profesional;
const RANGOS = [7, 30, 90] as const;
const DIA_MS = 86_400_000;

/** El día de hoy en Argentina, que es el de quien registra (`YYYY-MM-DD`). */
const hoy = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "America/Argentina/Buenos_Aires" });
const restarDias = (iso: string, dias: number) =>
  new Date(Date.parse(iso) - dias * DIA_MS).toISOString().slice(0, 10);

/** Cada visita lee de nuevo: la base revisa el acceso en cada pedido (design D1). */
async function Diario({
  params,
  searchParams,
}: Pick<PageProps<"/profesional/socio/[accesoId]">, "params" | "searchParams">) {
  await connection();
  const { accesoId } = await params;
  const q = await searchParams;
  const supabase = await clienteServidor();
  const acceso = (await misSocios(supabase)).find((a) => a.accesoId === accesoId);
  if (!acceso) notFound();
  if (!acceso.vigente) {
    return (
      <div role="status" className="compartido-tarjeta">
        <h1>{t.accesoTerminoTitulo}</h1>
        <p className="texto-tenue">{t.accesoTerminoTexto}</p>
      </div>
    );
  }

  const pedidos = Number(Array.isArray(q.dias) ? q.dias[0] : q.dias);
  const dias = (RANGOS as readonly number[]).includes(pedidos) ? pedidos : 30;
  const hasta = hoy();
  const lectura = await abrirDiario(supabase, clienteDeProfesional(), {
    id: accesoId,
    desde: restarDias(hasta, dias - 1),
    hasta,
  });
  if (lectura.estado !== "ok") {
    return (
      <div role="status" className="compartido-tarjeta">
        <h1>{t.accesoTerminoTitulo}</h1>
        <p className="texto-tenue">{t.accesoTerminoTexto}</p>
      </div>
    );
  }

  const pedida = (Array.isArray(q.seccion) ? q.seccion[0] : q.seccion) as Pestana | undefined;
  const disponibles = pestanasDe(lectura.datos);
  const pestana = pedida && disponibles.includes(pedida) ? pedida : (disponibles[0] ?? "comidas");
  return (
    <DiarioProfesional
      accesoId={accesoId}
      datos={lectura.datos}
      informe={lectura.informe}
      fotos={lectura.fotos}
      fotosProgreso={lectura.fotosProgreso}
      pestana={pestana}
      rangos={RANGOS.map((d) => ({ dias: d, activo: d === dias }))}
    />
  );
}

export default function PaginaDiario(props: PageProps<"/profesional/socio/[accesoId]">) {
  return (
    <Suspense fallback={<p className="texto-tenue">{textos.compartido.cargando}</p>}>
      <Diario params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
