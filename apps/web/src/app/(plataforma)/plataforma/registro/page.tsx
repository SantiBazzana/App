import { Suspense } from "react";
import { Cargando } from "@/componentes/plataforma/Cargando";
import type { Json } from "@app/shared";
import { textos } from "@/i18n/es-AR";
import { contextoDelPedido } from "@/lib/plataforma/contexto";
import { conVariables, fechaHora } from "@/lib/plataforma/formato";
import { obtener } from "@/lib/plataforma/paginas";
import { leerRegistro, listarCadenas, type AccionRegistrada } from "@/lib/plataforma/servicio";

const t = textos.plataforma.registro;
type Accion = keyof typeof t.acciones;
const esAccion = (a: string): a is Accion => Object.hasOwn(t.acciones, a);

const CLASE: Partial<Record<Accion, string>> = {
  alta_masiva: "i-info",
  cambiar_estado_cadena: "i-aviso",
  dar_de_baja_cadena: "i-error",
  iniciar_borrado_cadena: "i-error",
  terminar_borrado_cadena: "i-error",
  borrar_ejercicio_global: "i-error",
  borrar_alimento_global: "i-error",
  consultar_consentimientos: "i-info",
  revocar_invitacion: "i-error",
  baja_jefe_admin: "i-error",
};

function campo(detalle: Json, clave: string): string {
  if (typeof detalle !== "object" || detalle === null || Array.isArray(detalle)) return "";
  const v = detalle[clave];
  if (Array.isArray(v)) return v.map(String).join(", ");
  return v === undefined || v === null ? "" : String(v);
}

/** El detalle guarda ids y cantidades (nunca datos personales, D4); acá se muestra legible. */
function detalleLegible(a: AccionRegistrada): string {
  const d = t.detalles;
  const e = textos.plataforma.estadosCadena;
  switch (a.accion) {
    case "alta_masiva": {
      // Salteadas = las que descartó la base (ya socias, ya invitadas) + las filas con error del archivo.
      const salteadas = (Number(campo(a.detalle, "salteadas")) || 0) + (Number(campo(a.detalle, "filasConError")) || 0);
      return conVariables(d.altaMasiva, { invitadas: campo(a.detalle, "invitadas"), salteadas: String(salteadas) });
    }
    case "reenviar_invitaciones":
      return conVariables(d.reenvio, { n: campo(a.detalle, "cantidad") });
    case "cambiar_estado_cadena": {
      const de = campo(a.detalle, "de");
      const hacia = campo(a.detalle, "a");
      const nombre = (x: string) => (Object.hasOwn(e, x) ? e[x as keyof typeof e] : x);
      return conVariables(d.estado, { de: nombre(de), a: nombre(hacia) });
    }
    case "actualizar_marca": {
      const campos = campo(a.detalle, "campos")
        .split(", ")
        .filter(Boolean)
        .map((c) => (Object.hasOwn(t.campos, c) ? t.campos[c as keyof typeof t.campos] : c));
      return campos.length ? conVariables(d.campos, { campos: campos.join(", ") }) : "";
    }
    case "crear_invitacion": {
      const rol = campo(a.detalle, "rol");
      const roles = textos.plataforma.invitaciones.roles;
      const nombreRol = Object.hasOwn(roles, rol) ? roles[rol as keyof typeof roles] : rol;
      return conVariables(d.invitacion, { rol: nombreRol, usos: campo(a.detalle, "usosMax") || "∞" });
    }
    case "cambiar_ia": {
      const enc = campo(a.detalle, "a") === "true";
      return conVariables(d.ia, { de: enc ? d.apagado : d.encendido, a: enc ? d.encendido : d.apagado });
    }
    case "dar_de_baja_cadena":
    case "reactivar_cadena": {
      const nombre = (x: string) => (Object.hasOwn(e, x) ? e[x as keyof typeof e] : x);
      const estado = conVariables(d.estado, { de: nombre(campo(a.detalle, "de")), a: nombre(campo(a.detalle, "a")) });
      const avisos = campo(a.detalle, "avisos");
      return avisos ? conVariables(d.avisos, { estado, n: avisos }) : estado;
    }
    case "exportar_cadena":
      return conVariables(d.exportacion, { personas: campo(a.detalle, "personas"), sedes: campo(a.detalle, "sedes") });
    case "terminar_borrado_cadena":
      return conVariables(d.borrado, {
        personas: campo(a.detalle, "personas"),
        cuentas: campo(a.detalle, "cuentas"),
        archivos: campo(a.detalle, "archivos"),
      });
    case "consultar_consentimientos":
      return conVariables(d.resultados, { n: campo(a.detalle, "resultados") });
    case "verificar_alimento_global":
      return conVariables(d.verificado, { valor: campo(a.detalle, "verificado") === "true" ? d.si : d.no });
    case "crear_ejercicio_global":
    case "editar_ejercicio_global":
    case "borrar_ejercicio_global":
      return campo(a.detalle, "clave");
    case "crear_cadena":
      return conVariables(d.slug, { slug: campo(a.detalle, "slug") });
    default:
      return "";
  }
}

/** Registro de acciones (mockup 8): últimas 200, con filtro por cadena. */
async function PaginaRegistro({ searchParams }: PageProps<"/plataforma/registro">) {
  const { cadena } = await searchParams;
  const filtro = typeof cadena === "string" && cadena ? cadena : undefined;
  const ctx = await contextoDelPedido();
  const [acciones, cadenas] = await Promise.all([leerRegistro(ctx, filtro), listarCadenas(ctx)]).then(
    ([a, c]) => [obtener(a), obtener(c)] as const,
  );
  const col = t.columnas;

  return (
    <>
      <div className="cab">
        <div>
          <h1>{t.titulo}</h1>
          <p className="muted">{t.texto}</p>
        </div>
        <form className="grupo-botones filtro" action="/plataforma/registro">
          <select className="control" name="cadena" defaultValue={filtro ?? ""} aria-label={t.filtro}>
            <option value="">{t.todas}</option>
            {cadenas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
          <button className="btn btn-secundario" type="submit">
            {t.filtrar}
          </button>
        </form>
      </div>
      <div className="caja caja-tabla">
        {acciones.length === 0 ? (
          <p className="muted nota-tabla">{t.vacio}</p>
        ) : (
          <table className="tabla">
            <thead>
              <tr>
                <th>{col.fecha}</th>
                <th>{col.quien}</th>
                <th>{col.accion}</th>
                <th>{col.cadena}</th>
                <th>{col.detalle}</th>
              </tr>
            </thead>
            <tbody>
              {acciones.map((a) => (
                <tr key={a.id}>
                  <td className="num sm" data-l={col.fecha}>
                    {fechaHora(a.creado_en)}
                  </td>
                  <td className="principal">{a.actor ?? "—"}</td>
                  <td>
                    <span className={`insignia ${(esAccion(a.accion) && CLASE[a.accion]) || "i-neutra"}`}>
                      {esAccion(a.accion) ? t.acciones[a.accion] : a.accion}
                    </span>
                  </td>
                  <td data-l={col.cadena}>{a.gimnasio ?? "—"}</td>
                  <td className="sm muted" data-l={col.detalle}>
                    {detalleLegible(a) || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

/** Lee la sesión por pedido: va dentro de Suspense (cacheComponents). */
export default function Pagina(props: PageProps<"/plataforma/registro">) {
  return (
    <Suspense fallback={<Cargando />}>
      <PaginaRegistro {...props} />
    </Suspense>
  );
}
