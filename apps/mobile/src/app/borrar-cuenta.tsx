import { etiquetas, PALABRA_BORRAR, type Rol } from "@app/shared";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Platform } from "react-native";
import { CampoContrasena, PantallaAcceso } from "@/componentes/Acceso";
import { Aviso, CampoTexto, FilaLista, Lista } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { textoPendientes, usePendientesSinSincronizar } from "@/componentes/DatosTitular";
import { PantallaDeEstado } from "@/componentes/PantallaDeEstado";
import { Texto } from "@/componentes/Texto";
import { avisarCuentaBorrada } from "@/estado/aviso-bienvenida";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useOffline } from "@/estado/offline";
import { useHayRed } from "@/estado/red";
import { useSesion } from "@/estado/sesion";
import { t } from "@/i18n/t";
import { ingresar, ingresarConApple, ingresarConGoogle, type ResultadoAuth } from "@/lib/autenticacion";
import { cliente } from "@/lib/cliente";
import {
  borrarMiCuenta,
  confirmacionValida,
  mensajeDeErrorTitular,
  metodoDeIngreso,
  reingresar,
  rolDePersonal,
} from "@/lib/datos-titular";
import { mensajeDeError } from "@/lib/errores-auth";
import { borrarDatosLocales } from "@/offline/borrar-datos-locales";
import { useApariencia } from "@/tema/apariencia";

type Paso = "antes" | "personal" | "reingreso" | "confirmar" | "borrando";

/**
 * Perfil → Privacidad → Borrar mi cuenta (C-25, mockup 6 a 13): explicar, bloquear al personal,
 * reingresar, escribir "BORRAR" y borrar. Al terminar limpia el teléfono y vuelve a la bienvenida.
 */
export default function BorrarCuenta() {
  const { tokens } = useApariencia();
  const { nombre, cadena } = useCadenaDeLaApp();
  const { sesion, cerrarSesion } = useSesion();
  const offline = useOffline();
  const consultas = useQueryClient();
  const conectado = useHayRed();
  const pendientes = usePendientesSinSincronizar();
  const [paso, setPaso] = useState<Paso>("antes");
  const [rol, setRol] = useState<Rol | null>(null);
  const [contrasena, setContrasena] = useState("");
  const [confirmacion, setConfirmacion] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<{ titulo?: string; texto: string } | null>(null);

  const usuario = sesion?.user ?? null;
  const email = usuario?.email ?? "";
  const metodo = metodoDeIngreso(usuario);
  const proveedor = metodo === "google" ? "Google" : "Apple";
  const pasoDe = (n: number, clave: "pasoAntes" | "pasoReingreso" | "pasoConfirmar") =>
    t("datosTitular.paso", { n, nombre: t(`datosTitular.${clave}`) });

  const continuar = () => {
    setError(null);
    const personal = rolDePersonal(cadena?.roles ?? []);
    if (personal) {
      setRol(personal);
      setPaso("personal");
    } else {
      setPaso("reingreso");
    }
  };

  const confirmarIdentidad = async (accion: () => Promise<ResultadoAuth>) => {
    if (!usuario) return;
    setError(null);
    setEnviando(true);
    const r = await reingresar(usuario.id, accion);
    setEnviando(false);
    if (r.ok) {
      setContrasena("");
      setPaso("confirmar");
    } else if (r.error === "otra-cuenta") {
      setError({ titulo: t("datosTitular.otraCuenta"), texto: t("datosTitular.otraCuentaTexto", { email }) });
    } else {
      const texto = mensajeDeError(r.error);
      if (texto) setError({ texto });
    }
  };

  const borrar = async () => {
    if (!cadena || !usuario) return;
    setError(null);
    setPaso("borrando");
    const r = await borrarMiCuenta(cadena.id, confirmacion);
    if (r.ok) {
      if (offline) await borrarDatosLocales(offline.ctx.base, offline.archivos, usuario.id, cadena.id);
      consultas.clear();
      avisarCuentaBorrada(nombre);
      await cerrarSesion();
      return;
    }
    if (r.codigo === "ROL_DE_PERSONAL") {
      setRol(rolDePersonal(cadena.roles) ?? "entrenador");
      setPaso("personal");
      return;
    }
    setError({ texto: mensajeDeErrorTitular(r.codigo) });
    setPaso(r.codigo === "REINGRESO_NECESARIO" ? "reingreso" : "confirmar");
  };

  const sinConexion = !conectado ? (
    <Aviso tono="advertencia" titulo={t("datosTitular.sinConexion")} texto={t("datosTitular.sinConexionTexto")} testID="aviso-sin-conexion" />
  ) : null;
  const avisoError = error ? <Aviso tono="error" titulo={error.titulo} texto={error.texto} testID="error-borrar" /> : null;
  const cancelar = <Boton etiqueta={t("datosTitular.cancelar")} variante="fantasma" onPress={() => router.back()} />;

  if (paso === "borrando") {
    return (
      <PantallaDeEstado
        icono={<ActivityIndicator color={tokens.colorDanger} />}
        acento={false}
        titulo={t("datosTitular.borrando")}
        texto={t("datosTitular.borrandoTexto")}
        testID="borrando"
      />
    );
  }

  if (paso === "personal") {
    return (
      <PantallaAcceso volver={t("datosTitular.volverPrivacidad")}>
        <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("datosTitular.personalTitulo")}</Texto>
        <Texto tono="muted" testID="texto-personal">
          {t("datosTitular.personalTexto", { rol: etiquetas.rol[rol ?? "entrenador"].toLowerCase(), gimnasio: nombre })}
        </Texto>
        <Boton etiqueta={t("datosTitular.entendido")} grande onPress={() => router.back()} />
      </PantallaAcceso>
    );
  }

  if (paso === "reingreso") {
    return (
      <PantallaAcceso volver={t("datosTitular.volverPrivacidad")}>
        <Texto tamanio="sm" tono="peligro" peso="semibold">{pasoDe(2, "pasoReingreso")}</Texto>
        <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("datosTitular.reingresoTitulo")}</Texto>
        {sinConexion}
        {avisoError}
        {metodo === "email" ? (
          <>
            <Texto tono="muted">{t("datosTitular.reingresoEmail")}</Texto>
            <CampoTexto etiqueta={t("acceso.email")} value={email} editable={false} />
            <CampoContrasena
              etiqueta={t("acceso.contrasena")}
              value={contrasena}
              onChangeText={setContrasena}
              textContentType="password"
              autoComplete="current-password"
            />
            <Boton
              etiqueta={t("datosTitular.continuar")}
              grande
              cargando={enviando}
              disabled={!contrasena || !conectado}
              onPress={() => void confirmarIdentidad(() => ingresar(email, contrasena))}
            />
          </>
        ) : (
          <>
            <Texto tono="muted">{t("datosTitular.reingresoSocial", { proveedor, email })}</Texto>
            <Boton
              etiqueta={t("datosTitular.continuarCon", { proveedor })}
              variante="secundario"
              grande
              cargando={enviando}
              disabled={!conectado || (metodo === "google" && !cliente.google) || (metodo === "apple" && Platform.OS !== "ios")}
              onPress={() => {
                const google = cliente.google;
                if (metodo === "apple") void confirmarIdentidad(ingresarConApple);
                else if (google) void confirmarIdentidad(() => ingresarConGoogle(google));
              }}
            />
          </>
        )}
        {cancelar}
      </PantallaAcceso>
    );
  }

  if (paso === "confirmar") {
    return (
      <PantallaAcceso volver={t("datosTitular.volverPrivacidad")}>
        <Texto tamanio="sm" tono="peligro" peso="semibold">{pasoDe(3, "pasoConfirmar")}</Texto>
        <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("datosTitular.confirmarTitulo")}</Texto>
        {sinConexion}
        {avisoError}
        <Texto tono="muted">{t("datosTitular.confirmarTexto", { gimnasio: nombre })}</Texto>
        <CampoTexto
          etiqueta={t("datosTitular.confirmacion")}
          value={confirmacion}
          onChangeText={setConfirmacion}
          placeholder={PALABRA_BORRAR}
          autoCapitalize="characters"
          autoCorrect={false}
          testID="campo-confirmacion"
        />
        <Texto tamanio="xs" tono="muted">{t("datosTitular.diezMinutos")}</Texto>
        <Boton
          etiqueta={t("datosTitular.borrar")}
          variante="peligroFuerte"
          grande
          disabled={!confirmacionValida(confirmacion) || !conectado}
          onPress={() => void borrar()}
        />
        {cancelar}
      </PantallaAcceso>
    );
  }

  return (
    <PantallaAcceso volver={t("datosTitular.volverPrivacidad")}>
      <Texto tamanio="sm" tono="peligro" peso="semibold">{pasoDe(1, "pasoAntes")}</Texto>
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("datosTitular.seBorraTodo", { gimnasio: nombre })}</Texto>
      {sinConexion}
      {avisoError}
      <Lista>
        <FilaLista primera titulo={t("datosTitular.borraEntrenamientos")} />
        <FilaLista titulo={t("datosTitular.borraNutricion")} />
        <FilaLista titulo={t("datosTitular.borraPerfil")} />
      </Lista>
      <Aviso tono="error" titulo={t("datosTitular.sinVuelta")} texto={t("datosTitular.sinVueltaTexto")} />
      {pendientes > 0 ? (
        <Aviso tono="advertencia" titulo={textoPendientes(pendientes)} texto={t("datosTitular.pendientesBorrar")} testID="aviso-pendientes" />
      ) : null}
      <Lista>
        <FilaLista
          primera
          titulo={t("datosTitular.exportarPrimero")}
          subtitulo={t("datosTitular.exportarPrimeroTexto")}
          onPress={() => router.push("/exportar-datos")}
          testID="exportar-primero"
        />
      </Lista>
      <Texto tamanio="xs" tono="muted">{t("datosTitular.otraApp")}</Texto>
      <Boton etiqueta={t("datosTitular.continuar")} variante="peligro" grande disabled={!conectado} onPress={continuar} />
      {cancelar}
    </PantallaAcceso>
  );
}
