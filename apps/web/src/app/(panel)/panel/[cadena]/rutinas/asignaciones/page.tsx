import { forbidden } from "next/navigation";
import { Suspense } from "react";
import { EstadoVacio, Tabla } from "@/componentes/panel/Base";
import { Filtros } from "@/componentes/panel/Filtros";
import { CabeceraDeRutinas } from "@/componentes/panel/Rutinas";
import { textos } from "@/i18n/es-AR";
import { exigirSeccion } from "@/lib/panel/guardas";
import { asignacionesDeLaCadena, coincide, listarRutinas, misAsignaciones, pestanasDeRutinas, rutinasDePestana, type PestanaDeRutinas } from "@/lib/panel/rutinas";
import { listarSedes } from "@/lib/panel/sedes";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { fechaCorta } from "@/lib/plataforma/formato";
import { clienteServidor } from "@/lib/supabase/servidor";
import { z } from "zod";

const t = textos.panel.rutinas;
const ta = t.asignaciones;
const UUID = z.uuid();
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/**
 * Asignaciones de la cadena (mockup 8, design D3): solo lectura para el Jefe y los admins de sede, en su
 * alcance. Las asignan y desactivan los entrenadores.
 */
async function Asignaciones({ params, searchParams }: PageProps<"/panel/[cadena]/rutinas/asignaciones">) {
  const { cadena: slug } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "rutinas");
  const pestanas = pestanasDeRutinas(ctx.roles);
  if (!pestanas.includes("asignaciones")) forbidden();
  const p = await searchParams;
  const entrenadorId = UUID.safeParse(uno(p.entrenador)).success ? uno(p.entrenador) : null;
  const sedeId = UUID.safeParse(uno(p.sede)).success ? uno(p.sede) : null;
  const q = uno(p.q).trim().slice(0, 100);

  const supabase = await clienteServidor();
  const uid = ctx.persona.id;
  const entrenador = ctx.roles.includes("entrenador");
  const [todas, rutinas, propias, sedes] = await Promise.all([
    asignacionesDeLaCadena(supabase, ctx.cadena.id, {}),
    listarRutinas(supabase, ctx.cadena.id),
    entrenador ? misAsignaciones(supabase, ctx.cadena.id) : Promise.resolve([]),
    ctx.sedes === "todas" ? listarSedes(supabase, ctx.cadena.id) : Promise.resolve(ctx.sedes),
  ]);
  const filas = todas.filter(
    (a) =>
      (!entrenadorId || a.entrenadorId === entrenadorId) &&
      (!sedeId || a.sedes.some((s) => s.id === sedeId)) &&
      coincide([a.socioNombre ?? "", a.rutinaNombre], q),
  );
  const entrenadores = [...new Map(todas.map((a) => [a.entrenadorId, a.entrenadorNombre ?? ta.socioSinNombre])).entries()].sort((a, b) =>
    a[1].localeCompare(b[1], "es-AR"),
  );
  const cuentas: Partial<Record<PestanaDeRutinas, number>> = {
    mias: rutinasDePestana(rutinas, "mias", uid).length,
    gimnasio: rutinasDePestana(rutinas, "gimnasio", uid).length,
    generales: rutinasDePestana(rutinas, "generales", uid).length,
    otros: rutinasDePestana(rutinas, "otros", uid).length,
    "mis-asignaciones": propias.filter((a) => a.activa).length,
    asignaciones: todas.length,
  };

  return (
    <>
      <CabeceraDeRutinas slug={slug} roles={ctx.roles} pestanas={pestanas} actual="asignaciones" cuentas={cuentas} />
      <Filtros
        accion={`/panel/${slug}/rutinas/asignaciones`}
        busqueda={{ nombre: "q", valor: q, placeholder: ta.buscar, etiqueta: ta.buscar }}
        selectores={[
          {
            nombre: "entrenador",
            etiqueta: ta.entrenador,
            valor: entrenadorId ?? "",
            opciones: [{ valor: "", texto: ta.todosEntrenadores }, ...entrenadores.map(([id, nombre]) => ({ valor: id, texto: nombre }))],
          },
          ...(sedes.length > 1
            ? [{ nombre: "sede", etiqueta: ta.sede, valor: sedeId ?? "", opciones: [{ valor: "", texto: ta.todasSedes }, ...sedes.map((s) => ({ valor: s.id, texto: s.nombre }))] }]
            : []),
        ]}
      />
      {filas.length === 0 ? (
        <EstadoVacio icono={q ? "lupa" : "asignar"} titulo={ta.vaciaTitulo} texto={q ? t.vacia.busqueda.texto : ta.vaciaCadena} />
      ) : (
        <div className="caja caja-tabla">
          <Tabla
            titulo={t.pestanas.asignaciones}
            filas={filas}
            clave={(a) => a.asignacionId}
            columnas={[
              { clave: "socio", titulo: ta.socio, celda: (a) => <b className="sm">{a.socioNombre ?? ta.socioSinNombre}</b> },
              { clave: "rutina", titulo: ta.rutina, celda: (a) => a.rutinaNombre },
              { clave: "entrenador", titulo: ta.entrenador, celda: (a) => a.entrenadorNombre ?? "—" },
              { clave: "sede", titulo: ta.sede, celda: (a) => a.sedes.map((s) => s.nombre).join(" · ") || "—" },
              { clave: "asignada", titulo: ta.asignada, celda: (a) => <span className="num">{fechaCorta(a.asignadaEn)}</span> },
            ]}
          />
          <div className="pie-tabla">
            <span>{ta.pieCadena}</span>
            <span className="num">{ta.cuenta(filas.length, todas.length)}</span>
          </div>
        </div>
      )}
    </>
  );
}

export default function PaginaAsignaciones(props: PageProps<"/panel/[cadena]/rutinas/asignaciones">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Asignaciones {...props} />
    </Suspense>
  );
}
