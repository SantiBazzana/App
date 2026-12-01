"use client";

import { emailSchema, tipoDeErrorAuth } from "@app/shared";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { textos } from "@/i18n/es-AR";
import { destinoSeguro } from "@/lib/rutas";
import { clienteNavegador } from "@/lib/supabase/navegador";
import { CampoContrasena } from "./CampoContrasena";
import { LogoProvisorio } from "./LogoProvisorio";

/** Ingreso al panel con email y contraseña (spec acceso-a-la-cuenta, mockup 7). */
export function FormularioIngreso() {
  const router = useRouter();
  const siguiente = useSearchParams().get("siguiente");
  const [email, setEmail] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const ingresar = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    const correo = emailSchema.safeParse(email);
    const { error: fallo } = await clienteNavegador().auth.signInWithPassword({
      email: correo.success ? correo.data : email,
      password: contrasena,
    });
    setEnviando(false);
    if (fallo) {
      setError(textos.erroresAuth[tipoDeErrorAuth(fallo)]);
      return;
    }
    router.replace(destinoSeguro(siguiente));
    router.refresh();
  };

  return (
    <form className="tarjeta" onSubmit={ingresar} noValidate>
      <LogoProvisorio />
      <h1>{textos.acceso.ingresoTitulo}</h1>
      {error ? (
        <div className="aviso aviso-error" role="alert">
          <span aria-hidden="true">!</span>
          <span>{error}</span>
        </div>
      ) : null}
      <div className="campo">
        <label htmlFor="email">{textos.acceso.email}</label>
        <div className="entrada" data-error={!!error}>
          <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
      </div>
      <CampoContrasena id="contrasena" etiqueta={textos.acceso.contrasena} valor={contrasena} onCambio={setContrasena} autoComplete="current-password" error={!!error} />
      <button className="boton boton-primario" type="submit" disabled={enviando || !email || !contrasena} aria-busy={enviando}>
        {enviando ? textos.acceso.ingresando : textos.acceso.ingresar}
      </button>
      <Link className="enlace" href={email ? `/recuperar-clave?email=${encodeURIComponent(email)}` : "/recuperar-clave"}>
        {textos.acceso.olvide}
      </Link>
    </form>
  );
}
