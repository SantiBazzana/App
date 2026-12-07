import { describe, expect, it } from "vitest";
import { crearEnviadorEnMemoria } from "../mails/enviador";
import { sumarJefeInicial, type DependenciasJefe } from "./jefe-inicial";

const marca = { nombreCadena: "Cadena Oeste", nombreApp: "Oeste Fit", colorAcento: "#ff7a1a", logoUrl: null };
const datos = { gimnasioId: "g1", nombre: "Jefa", apellido: "Oeste", email: "jefa.oeste@ejemplo.test" };

function dependencias(existente: string | null, alta?: () => Promise<void>) {
  const llamadas: string[] = [];
  const mails = crearEnviadorEnMemoria();
  const deps: DependenciasJefe = {
    buscarUsuario: async (email) => {
      llamadas.push(`buscar:${email}`);
      return existente;
    },
    crearUsuario: async (d) => {
      llamadas.push(`crear:${d.email}:${d.nombre}:${d.apellido}`);
      return "nuevo-id";
    },
    darDeAltaJefe: async (usuarioId, gimnasioId) => {
      llamadas.push(`alta:${usuarioId}:${gimnasioId}`);
      await alta?.();
    },
    enviador: mails,
    marca,
    urlCrearContrasena: (email) => `https://sitio.ejemplo.test/recuperar-clave?email=${encodeURIComponent(email)}`,
  };
  return { deps, llamadas, mails };
}

describe("sumarJefeInicial (spec plataforma-superadmin: Jefe de Administradores inicial)", () => {
  it("Jefe sin cuenta: crea la cuenta sin contraseña, lo da de alta y le manda el mail", async () => {
    const { deps, llamadas, mails } = dependencias(null);
    expect(await sumarJefeInicial(datos, deps)).toEqual({ ok: true, valor: { usuarioId: "nuevo-id", cuentaNueva: true, mailEnviado: true } });
    expect(llamadas).toEqual([
      "buscar:jefa.oeste@ejemplo.test",
      "crear:jefa.oeste@ejemplo.test:Jefa:Oeste",
      "alta:nuevo-id:g1",
    ]);
    expect(mails.enviados[0]?.para).toBe("jefa.oeste@ejemplo.test");
    expect(mails.enviados[0]?.html).toContain("https://sitio.ejemplo.test/recuperar-clave?email=jefa.oeste%40ejemplo.test");
  });

  it("Jefe con cuenta existente: no crea otra", async () => {
    const { deps, llamadas } = dependencias("existente-id");
    const r = await sumarJefeInicial(datos, deps);
    expect(r).toEqual({ ok: true, valor: { usuarioId: "existente-id", cuentaNueva: false, mailEnviado: true } });
    expect(llamadas.some((l) => l.startsWith("crear"))).toBe(false);
  });

  it("si el alta falla, no manda el mail y devuelve el código de la base", async () => {
    const { deps, mails } = dependencias("existente-id", async () => {
      throw Object.assign(new Error("MEMBRESIA_EXISTENTE"), { codigo: "MEMBRESIA_EXISTENTE" });
    });
    expect(await sumarJefeInicial(datos, deps)).toEqual({ ok: false, codigo: "MEMBRESIA_EXISTENTE" });
    expect(mails.enviados).toHaveLength(0);
  });

  it("si el mail falla, el Jefe queda dado de alta y se informa", async () => {
    const { deps } = dependencias(null);
    deps.enviador = { enviar: async () => [{ ok: false, error: "caído" }] };
    expect(await sumarJefeInicial(datos, deps)).toEqual({ ok: true, valor: { usuarioId: "nuevo-id", cuentaNueva: true, mailEnviado: false, errorMail: "caído" } });
  });
});
