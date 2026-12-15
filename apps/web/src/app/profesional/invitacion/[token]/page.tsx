import { invitacionVistaSchema, resumenDeAcceso } from "@app/shared";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { aceptarAccion } from "@/app/profesional/acciones";
import { textos } from "@/i18n/es-AR";
import { diaLargo } from "@/lib/compartido/formato";
import { urlDeIngresoProfesional } from "@/lib/rutas";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.profesional;

/** Día en que vence el acceso si se acepta hoy (fuera del render: depende del reloj). */
function fechaDentroDeDias(dias: number): string {
  return new Date(Date.now() + dias * 86_400_000).toISOString().slice(0, 10);
}

function NoDisponible() {
  return (
    <div role="status" className="compartido-tarjeta">
      <h1>{t.noDisponibleTitulo}</h1>
      <p className="texto-tenue">{t.noDisponibleTexto}</p>
    </div>
  );
}

/** Aterrizaje de la invitación (mockups 12 y 16): sin sesión manda a ingresar; con sesión muestra qué se comparte. */
async function Invitacion({
  params,
}: Pick<PageProps<"/profesional/invitacion/[token]">, "params">) {
  await connection();
  const { token } = await params;
  const supabase = await clienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(urlDeIngresoProfesional(`/profesional/invitacion/${token}`, ""));

  const lectura = await supabase.rpc("ver_invitacion_profesional", { p_token: token });
  const vista = lectura.error ? null : invitacionVistaSchema.safeParse(lectura.data);
  if (!vista?.success || vista.data.resultado !== "OK") return <NoDisponible />;

  const v = vista.data;
  const resumen = resumenDeAcceso({
    secciones: v.secciones,
    puedeEditarMetas: v.puedeEditarMetas,
    historialDesde: v.historialDesde,
  });
  const nombre = v.nombre;
  const hasta = fechaDentroDeDias(v.dias);
  return (
    <form action={aceptarAccion} className="compartido-tarjeta">
      <input type="hidden" name="token" value={token} />
      <p className="tutor-gimnasio">{`${v.cadena} · ${t.marca}`}</p>
      <h1>{nombre ? t.invitacionTitulo(nombre) : t.invitacionTituloSinNombre}</h1>
      <p>
        <b>{t.ve}</b> {`${resumen.ve}, ${t.desdeTexto(resumen.historial)}.`}
      </p>
      <p>
        <b>{t.puede}</b> {`${resumen.puede}.`}
      </p>
      <p>
        <b>{t.hasta}</b>{" "}
        {t.hastaTexto(
          diaLargo(hasta),
        )}
      </p>
      <button className="boton boton-primario" type="submit">
        {t.aceptar}
      </button>
      <p className="texto-tenue">{t.avisoDatos}</p>
    </form>
  );
}

export default function PaginaInvitacionProfesional({
  params,
}: PageProps<"/profesional/invitacion/[token]">) {
  return (
    <Suspense fallback={<p className="texto-tenue">{textos.compartido.cargando}</p>}>
      <Invitacion params={params} />
    </Suspense>
  );
}
