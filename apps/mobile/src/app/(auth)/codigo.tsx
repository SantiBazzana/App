import { PantallaCanje } from "@/componentes/Canje";

/** Código de invitación sin sesión: se guarda y se canjea al registrarse o ingresar (C-07). */
export default function Codigo() {
  return <PantallaCanje conSesion={false} />;
}
