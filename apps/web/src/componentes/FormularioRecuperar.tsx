"use client";

import { contrasenaSchema, emailSchema, tipoDeErrorAuth } from "@app/shared";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { textos } from "@/i18n/es-AR";
import { textosDeClave } from "@/lib/clave";
import { DESTINO_POR_DEFECTO } from "@/lib/rutas";
import { clienteNavegador } from "@/lib/supabase/navegador";
import { CampoContrasena } from "./CampoContrasena";
import { LogoProvisorio } from "./LogoProvisorio";

const normalizar = (email: string) => {
  const r = emailSchema.safeParse(email);
  return r.success ? r.data : email.trim().toLowerCase();
};

/**
 * Recuperación en dos pasos (spec acceso-a-la-cuenta, mockup 8): email → código y contraseña nueva.
 * El aviso es el mismo exista o no el email.
 */
export function FormularioRecuperar() {
  const router = useRouter();
  const [paso, setPaso] = useState<"email" | "codigo">("email");
  const parametros = useSearchParams();
  const [email, setEmail] = useState(parametros.get("email") ?? "");
  const t = textosDeClave(parametros.get("alta"));
  const [codigo, setCodigo] = useState("");
  const [nueva, setNueva] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const pedir = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    const { error: fallo } = await clienteNavegador().auth.resetPasswordForEmail(normalizar(email));
    setEnviando(false);
    const tipo = fallo ? tipoDeErrorAuth(fallo) : null;
    if (tipo === "limite" || tipo === "red") setError(textos.erroresAuth[tipo]);
    else setPaso("codigo");
  };

  const cambiar = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!contrasenaSchema.safeParse(nueva).success) {
      setError(textos.erroresAuth["contrasena-debil"]);
      return;
    }
    setEnviando(true);
    const supabase = clienteNavegador();
    const verificado = await supabase.auth.verifyOtp({ email: normalizar(email), token: codigo, type: "recovery" });
    const fallo = verificado.error ?? (await supabase.auth.updateUser({ password: nueva })).error;
    setEnviando(false);
    if (fallo) {
      setError(textos.erroresAuth[tipoDeErrorAuth(fallo)]);
      return;
    }
    router.replace(DESTINO_POR_DEFECTO);
    router.refresh();
  };

  const errorVisible = error ? (
    <div className="aviso aviso-error" role="alert">
      <span aria-hidden="true">!</span>
      <span>{error}</span>
    </div>
  ) : null;

  if (paso === "email") {
    return (
      <form className="tarjeta" onSubmit={pedir} noValidate>
        <LogoProvisorio />
        <h1>{t.titulo}</h1>
        <p className="texto-tenue">{t.bajada}</p>
        {errorVisible}
        <div className="campo">
          <label htmlFor="email">{textos.acceso.email}</label>
          <div className="entrada">
            <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
        </div>
        <button className="boton boton-primario" type="submit" disabled={enviando || !email} aria-busy={enviando}>
          {enviando ? textos.acceso.enviando : textos.acceso.mandarCodigo}
        </button>
        <Link className="enlace" href="/login">{textos.acceso.volverAlIngreso}</Link>
      </form>
    );
  }

  return (
    <form className="tarjeta" onSubmit={cambiar} noValidate>
      <LogoProvisorio />
      <h1>{t.titulo}</h1>
      <div className="aviso" role="status">
        <span aria-hidden="true">ℹ</span>
        <span>{textos.acceso.siRegistrado}</span>
      </div>
      {errorVisible}
      <div className="campo">
        <label htmlFor="codigo">{textos.acceso.codigo}</label>
        <div className="entrada" data-error={!!error}>
          <input
            id="codigo"
            className="codigo"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))}
            required
          />
        </div>
      </div>
      <CampoContrasena id="nueva" etiqueta={t.campo} valor={nueva} onCambio={setNueva} autoComplete="new-password" />
      <button className="boton boton-primario" type="submit" disabled={enviando || codigo.length !== 6 || !nueva} aria-busy={enviando}>
        {enviando ? t.enviando : t.boton}
      </button>
    </form>
  );
}
