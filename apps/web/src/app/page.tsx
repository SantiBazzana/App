import { redirect } from "next/navigation";
import { DESTINO_POR_DEFECTO } from "@/lib/rutas";

/** La raíz lleva al panel; sin sesión, el proxy manda antes a /login. */
export default function Inicio() {
  redirect(DESTINO_POR_DEFECTO);
}
