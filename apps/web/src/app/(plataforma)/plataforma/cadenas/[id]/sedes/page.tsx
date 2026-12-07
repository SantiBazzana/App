import { Suspense } from "react";
import { Cargando } from "@/componentes/plataforma/Cargando";
import { CabeceraCadena } from "@/componentes/plataforma/Cadena";
import { BotonEnviar, FormularioAccion } from "@/componentes/plataforma/FormularioAccion";
import { textos } from "@/i18n/es-AR";
import { contextoDelPedido } from "@/lib/plataforma/contexto";
import { obtener } from "@/lib/plataforma/paginas";
import { leerCadena, listarJefes, listarSedes } from "@/lib/plataforma/servicio";
import {
  bajaJefeAccion,
  cerrarSedeAccion,
  crearSedeAccion,
  reabrirSedeAccion,
  reenviarMailJefeAccion,
  sumarJefeAccion,
} from "../../../acciones";

const t = textos.plataforma;

/** Sedes y Jefes de Administradores (mockup 4). */
async function PaginaSedes({ params }: PageProps<"/plataforma/cadenas/[id]/sedes">) {
  const { id } = await params;
  const ctx = await contextoDelPedido();
  const [cadena, sedes, jefes] = await Promise.all([leerCadena(ctx, id), listarSedes(ctx, id), listarJefes(ctx, id)]).then(
    ([c, s, j]) => [obtener(c), obtener(s), obtener(j)] as const,
  );
  const unSoloJefe = jefes.length <= 1;

  return (
    <>
      <CabeceraCadena cadena={cadena} />
      <div className="dos-col">
        <div className="caja">
          <div className="caja-cab">
            <h2>{t.sedes.titulo}</h2>
          </div>
          {sedes.length === 0 ? (
            <p className="sm muted">{t.sedes.vacio}</p>
          ) : (
            <table className="tabla">
              <thead>
                <tr>
                  <th>{t.sedes.columnaSede}</th>
                  <th>{t.sedes.columnaEstado}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sedes.map((s) => (
                  <tr key={s.id}>
                    <td className="principal">
                      <b>{s.nombre}</b>
                      {s.direccion ? <div className="xs muted">{s.direccion}</div> : null}
                    </td>
                    <td>
                      <span className={s.estado === "activa" ? "insignia i-ok" : "insignia i-neutra"}>
                        {s.estado === "activa" ? t.sedes.activa : t.sedes.cerrada}
                      </span>
                    </td>
                    <td className="der acciones">
                      {s.estado === "activa" ? (
                        <FormularioAccion accion={cerrarSedeAccion} ocultos={{ sedeId: s.id }} confirmar={t.sedes.confirmarCerrar}>
                          <BotonEnviar className="btn btn-secundario btn-chico">{t.sedes.cerrar}</BotonEnviar>
                        </FormularioAccion>
                      ) : (
                        <FormularioAccion accion={reabrirSedeAccion} ocultos={{ sedeId: s.id }}>
                          <BotonEnviar className="btn btn-secundario btn-chico">{t.sedes.reabrir}</BotonEnviar>
                        </FormularioAccion>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <FormularioAccion accion={crearSedeAccion} ocultos={{ gimnasioId: id }} className="form form-separado">
            <h3>{t.sedes.agregar}</h3>
            <div className="form form-2">
              <div className="campo-p">
                <label htmlFor="s-n">{t.sedes.nombre}</label>
                <input className="control" id="s-n" name="nombre" placeholder={t.sedes.nombreEjemplo} maxLength={80} required />
              </div>
              <div className="campo-p">
                <label htmlFor="s-d">{t.sedes.direccion}</label>
                <input className="control" id="s-d" name="direccion" maxLength={200} />
              </div>
            </div>
            <div>
              <BotonEnviar enviando={t.guardando}>{t.sedes.agregar}</BotonEnviar>
            </div>
          </FormularioAccion>
        </div>

        <div className="caja">
          <div className="caja-cab">
            <h2>{t.jefes.titulo}</h2>
          </div>
          {jefes.length === 0 ? (
            <p className="sm muted">{t.jefes.vacio}</p>
          ) : (
            // Filas flex y no tabla: el resultado de cada acción baja a una línea propia a todo el ancho
            // en vez de apretarse en la columna de los botones.
            <ul className="filas">
              {jefes.map((j) => (
                <li key={j.usuario_id} className="fila">
                  <div className="principal">
                    <b>{[j.nombre, j.apellido].filter(Boolean).join(" ") || j.email}</b>
                    <div className="xs muted">{j.email}</div>
                    <span className={`insignia bajo-nombre ${j.con_contrasena ? "i-ok" : "i-info"}`}>
                      {j.con_contrasena ? t.jefes.activo : t.jefes.faltaContrasena}
                    </span>
                  </div>
                  {!j.con_contrasena ? (
                    <FormularioAccion
                      accion={reenviarMailJefeAccion}
                      ocultos={{ gimnasioId: id, usuarioId: j.usuario_id }}
                      className="fila-accion"
                    >
                      <BotonEnviar className="btn btn-secundario btn-chico">{t.jefes.reenviarMail}</BotonEnviar>
                    </FormularioAccion>
                  ) : null}
                  <FormularioAccion
                    accion={bajaJefeAccion}
                    ocultos={{ gimnasioId: id, usuarioId: j.usuario_id }}
                    confirmar={t.jefes.confirmarBaja}
                    className="fila-accion"
                  >
                    <BotonEnviar
                      className="btn btn-secundario btn-chico"
                      disabled={unSoloJefe}
                      title={unSoloJefe ? t.jefes.ultimoJefe : undefined}
                    >
                      {t.jefes.darDeBaja}
                    </BotonEnviar>
                  </FormularioAccion>
                </li>
              ))}
            </ul>
          )}
          <FormularioAccion accion={sumarJefeAccion} ocultos={{ gimnasioId: id }} className="form form-separado">
            <h3>{t.jefes.sumar}</h3>
            <div className="form form-2">
              <div className="campo-p">
                <label htmlFor="j-n">{t.jefes.nombre}</label>
                <input className="control" id="j-n" name="nombre" maxLength={80} required />
              </div>
              <div className="campo-p">
                <label htmlFor="j-a">{t.jefes.apellido}</label>
                <input className="control" id="j-a" name="apellido" maxLength={80} required />
              </div>
            </div>
            <div className="campo-p">
              <label htmlFor="j-e">{t.jefes.email}</label>
              <input className="control" id="j-e" name="email" type="email" placeholder={t.jefes.emailEjemplo} required />
            </div>
            <div className="nota nota-info">
              <span aria-hidden="true">i</span>
              <span>{t.jefes.avisoCuenta}</span>
            </div>
            <div>
              <BotonEnviar enviando={t.guardando}>{t.jefes.sumarBoton}</BotonEnviar>
            </div>
          </FormularioAccion>
        </div>
      </div>
    </>
  );
}

/** Lee la sesión por pedido: va dentro de Suspense (cacheComponents). */
export default function Pagina(props: PageProps<"/plataforma/cadenas/[id]/sedes">) {
  return (
    <Suspense fallback={<Cargando />}>
      <PaginaSedes {...props} />
    </Suspense>
  );
}
