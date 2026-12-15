"use client";

import { emailSchema } from "@app/shared";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { textos } from "@/i18n/es-AR";
import { destinoDeProfesional } from "@/lib/rutas";
import { clienteNavegador } from "@/lib/supabase/navegador";

const t = textos.profesional;

/**
 * Ingreso del profesional con un código de 6 dígitos por email (C-33, D2, mockup 11). `shouldCreateUser`
 * va en `false`: solo entra quien ya tiene una invitación. Dice lo mismo exista o no la cuenta.
 */
export function IngresoConCodigo() {
  const router = useRouter();
  const siguiente = useSearchParams().get("siguiente");
  const [email, setEmail] = useState("");
  const [codigo, setCodigo] = useState("");
  const [paso, setPaso] = useState<"email" | "codigo">("email");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const pedir = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const valido = emailSchema.safeParse(email);
    if (!valido.success) return setError(t.errorEmail);
    setOcupado(true);
    // El resultado no se muestra: así no se sabe qué emails tienen cuenta.
    await clienteNavegador().auth.signInWithOtp({
      email: valido.data,
      options: { shouldCreateUser: false },
    });
    setOcupado(false);
    setCodigo("");
    setPaso("codigo");
  };

  const entrar = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setOcupado(true);
    const valido = emailSchema.safeParse(email);
    const { error: fallo } = await clienteNavegador().auth.verifyOtp({
      email: valido.success ? valido.data : email,
      token: codigo.trim(),
      type: "email",
    });
    setOcupado(false);
    if (fallo) return setError(t.codigoMalo);
    router.replace(destinoDeProfesional(siguiente));
    router.refresh();
  };

  return (
    <form className="compartido-tarjeta" onSubmit={paso === "email" ? pedir : entrar} noValidate>
      <p className="tutor-gimnasio">{t.marca}</p>
      <h1>{t.ingresoTitulo}</h1>
      {error ? (
        <div className="aviso aviso-error" role="alert">
          {error}
        </div>
      ) : null}
      <div className="campo">
        <label htmlFor="email">{t.email}</label>
        <div className="entrada">
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            readOnly={paso === "codigo"}
            required
          />
        </div>
      </div>
      {paso === "codigo" ? (
        <>
          <p className="texto-tenue">{t.codigoEnviado}</p>
          <div className="campo">
            <label htmlFor="codigo">{t.codigo}</label>
            <div className="entrada">
              <input
                id="codigo"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))}
                required
              />
            </div>
          </div>
          <button
            className="boton boton-primario"
            type="submit"
            disabled={ocupado || codigo.length !== 6}
            aria-busy={ocupado}
          >
            {ocupado ? t.ingresando : t.ingresar}
          </button>
          <button className="enlace" type="button" onClick={() => setPaso("email")}>
            {t.pedirOtro}
          </button>
        </>
      ) : (
        <button
          className="boton boton-primario"
          type="submit"
          disabled={ocupado || !email}
          aria-busy={ocupado}
        >
          {ocupado ? t.pidiendo : t.pedirCodigo}
        </button>
      )}
    </form>
  );
}
