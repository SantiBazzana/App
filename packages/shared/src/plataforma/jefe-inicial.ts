import type { EnviadorDeMails } from "../mails/enviador";
import { mailBienvenidaJefe, type MarcaDeMail } from "../mails/plantillas";
import { exito, fallo, type Resultado } from "../util/resultado";

/**
 * Sumar al Jefe de Administradores inicial (design D5). Lo comparten la acción del panel y el CLI.
 * Dependencias inyectadas: la búsqueda y el alta van por RPC con la sesión del superadmin; solo
 * `crearUsuario` usa la service role (D3).
 */
export interface DependenciasJefe {
  buscarUsuario(email: string): Promise<string | null>;
  crearUsuario(datos: { email: string; nombre: string; apellido: string }): Promise<string>;
  darDeAltaJefe(usuarioId: string, gimnasioId: string): Promise<void>;
  enviador: EnviadorDeMails;
  marca: MarcaDeMail;
  urlCrearContrasena(email: string): string;
}

export interface DatosJefe {
  gimnasioId: string;
  nombre: string;
  apellido: string;
  email: string;
}

export interface JefeSumado {
  usuarioId: string;
  cuentaNueva: boolean;
  mailEnviado: boolean;
  /** Motivo con el que el proveedor rechazó el mail (solo si no salió). */
  errorMail?: string;
}

/** Código estable de un error de la base o del servicio (`SIN_PERMISO`, `MEMBRESIA_EXISTENTE`…). */
export function codigoDeError(error: unknown): string {
  if (typeof error === "object" && error !== null) {
    if ("codigo" in error && typeof error.codigo === "string") return error.codigo;
    if ("message" in error && typeof error.message === "string" && /^[A-Z_]+$/.test(error.message)) return error.message;
  }
  return "DESCONOCIDO";
}

export async function sumarJefeInicial(datos: DatosJefe, deps: DependenciasJefe): Promise<Resultado<JefeSumado, string>> {
  let usuarioId: string;
  let cuentaNueva = false;
  try {
    const existente = await deps.buscarUsuario(datos.email);
    if (existente) {
      usuarioId = existente;
    } else {
      usuarioId = await deps.crearUsuario({ email: datos.email, nombre: datos.nombre, apellido: datos.apellido });
      cuentaNueva = true;
    }
    await deps.darDeAltaJefe(usuarioId, datos.gimnasioId);
  } catch (error) {
    return fallo(codigoDeError(error));
  }

  const contenido = mailBienvenidaJefe({ marca: deps.marca, nombre: datos.nombre, url: deps.urlCrearContrasena(datos.email) });
  const [resultado] = await deps.enviador.enviar([{ para: datos.email, ...contenido }]);
  if (resultado?.ok) return exito({ usuarioId, cuentaNueva, mailEnviado: true });
  return exito({ usuarioId, cuentaNueva, mailEnviado: false, errorMail: resultado?.error ?? "sin respuesta del proveedor" });
}
