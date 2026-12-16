import { Suspense } from "react";
import Link from "next/link";
import { borrableDesde } from "@app/shared";
import { tokensOscuro } from "@app/ui-tokens";
import { AvanceBorrado } from "@/componentes/plataforma/AvanceBorrado";
import { CabeceraCadena } from "@/componentes/plataforma/Cadena";
import { CadenaEnBaja } from "@/componentes/plataforma/CadenaEnBaja";
import { Cargando } from "@/componentes/plataforma/Cargando";
import { FormMarca } from "@/componentes/plataforma/FormMarca";
import { ModuloIa } from "@/componentes/plataforma/ModuloIa";
import { ModuloMaquinas } from "@/componentes/plataforma/ModuloMaquinas";
import { ZonaBaja } from "@/componentes/plataforma/ZonaBaja";
import { textos } from "@/i18n/es-AR";
import { contextoDelPedido } from "@/lib/plataforma/contexto";
import { fechaCorta, fechaDiaMes, fechaHora } from "@/lib/plataforma/formato";
import { obtener } from "@/lib/plataforma/paginas";
import { avanceBorrado, leerCadena, leerRegistro, listarCadenas, resumenBorrado } from "@/lib/plataforma/servicio";

/**
 * Detalle de una cadena: datos, marca (mockup 3 de C-08) y módulos (mockup 7 de C-38). Si está en
 * baja, borrándose o borrada, lo de C-54.
 */
async function PaginaMarca({ params }: PageProps<"/plataforma/cadenas/[id]">) {
  const { id } = await params;
  const ctx = await contextoDelPedido();
  const cadena = obtener(await leerCadena(ctx, id));
  const g = cadena.gimnasio;

  if (g.estado === "baja" || g.estado === "borrada") {
    const avance = obtener(await avanceBorrado(ctx, id));
    // Las cuentas se borran después de que la cadena ya figura como borrada: el avance manda.
    if (avance && avance.etapa !== "terminado") {
      return (
        <>
          <div className="miga">
            <Link href="/plataforma">{textos.plataforma.cadenas.titulo}</Link> / {g.nombre}
          </div>
          <AvanceBorrado gimnasioId={g.id} cadena={g.nombre} inicial={avance} empezo={fechaHora(avance.iniciadoEn)} />
        </>
      );
    }
    if (g.estado === "borrada") {
      const t = textos.plataforma.borrado;
      return (
        <>
          <CabeceraCadena cadena={cadena} />
          <div className="caja caja-angosta">
            <table className="tabla">
              <tbody>
                {(
                  [
                    [t.fechas.alta, g.creado_en],
                    [t.fechas.baja, g.baja_en],
                    [t.fechas.borrada, g.borrada_en],
                  ] as const
                ).map(([nombre, fecha]) => (
                  <tr key={nombre}>
                    <td className="principal">{nombre}</td>
                    <td className="der num">{fecha ? fechaCorta(fecha) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="sm muted arriba">{t.sinDatos}</p>
          </div>
        </>
      );
    }
    const resumen = obtener(await resumenBorrado(ctx, id));
    const ultima = obtener(await leerRegistro(ctx, id)).find((a) => a.accion === "exportar_cadena");
    return <CadenaEnBaja cadena={cadena} resumen={resumen} generadoEl={ultima ? fechaDiaMes(ultima.creado_en) : null} />;
  }

  const socios = obtener(await listarCadenas(ctx)).find((c) => c.id === g.id)?.socios ?? 0;
  return (
    <>
      <CabeceraCadena cadena={cadena} />
      <FormMarca
        datos={{
          gimnasioId: g.id,
          nombre: g.nombre,
          nombreApp: g.nombre_app ?? "",
          colorAcento: g.color_acento ?? tokensOscuro.brandAccent,
          logoUrl: cadena.logoUrl,
          logoNombre: g.logo_path ? (g.logo_path.split("/").pop() ?? null) : null,
        }}
      />
      <ModuloIa gimnasioId={g.id} cadena={g.nombre} activo={g.ia_habilitada} editable />
      <ModuloMaquinas gimnasioId={g.id} cadena={g.nombre} activo={g.modulo_qr_maquinas} />
      <ZonaBaja gimnasioId={g.id} cadena={g.nombre} slug={g.slug} socios={socios} fin={fechaDiaMes(borrableDesde(new Date()))} />
    </>
  );
}

/** Lee la sesión por pedido: va dentro de Suspense (cacheComponents). */
export default function Pagina(props: PageProps<"/plataforma/cadenas/[id]">) {
  return (
    <Suspense fallback={<Cargando />}>
      <PaginaMarca {...props} />
    </Suspense>
  );
}
