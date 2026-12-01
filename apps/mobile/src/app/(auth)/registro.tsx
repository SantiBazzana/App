import { camposConError, crearRegistroSchema, etiquetas, type Sexo } from "@app/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { CampoContrasena, ChecklistContrasena, PantallaAcceso } from "@/componentes/Acceso";
import { Aviso, CampoTexto, SelectorSegmentado } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import { registrarse } from "@/lib/autenticacion";
import { mensajeDeError } from "@/lib/errores-auth";
import { enmascararFecha, fechaTipeadaAIso, hoyIso } from "@/lib/fecha";
import { useApariencia } from "@/tema/apariencia";

const SEXOS: readonly { valor: Sexo; etiqueta: string; etiquetaAccesible: string }[] = [
  { valor: "femenino", etiqueta: etiquetas.sexo.femenino, etiquetaAccesible: etiquetas.sexo.femenino },
  { valor: "masculino", etiqueta: etiquetas.sexo.masculino, etiquetaAccesible: etiquetas.sexo.masculino },
  { valor: "otro", etiqueta: t("acceso.sexoOtroCorto"), etiquetaAccesible: etiquetas.sexo.otro },
];

/** Registro (spec acceso-a-la-cuenta, mockup 3). Valida con el esquema compartido antes de enviar. */
export default function Registro() {
  const { tokens } = useApariencia();
  const codigoGuardado = useLocalSearchParams<{ codigo?: string }>().codigo === "guardado";
  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [fecha, setFecha] = useState("");
  const [sexo, setSexo] = useState<Sexo | null>(null);
  const [email, setEmail] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [conError, setConError] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const crear = async () => {
    setError(null);
    const datos = { nombre, apellido, fechaNacimiento: fechaTipeadaAIso(fecha) ?? "", sexo, email, contrasena };
    const validacion = crearRegistroSchema(hoyIso()).safeParse(datos);
    setConError(camposConError(validacion));
    if (!validacion.success) return;
    setEnviando(true);
    const r = await registrarse(validacion.data);
    setEnviando(false);
    if (r.ok) router.push({ pathname: "/verificar", params: { email: validacion.data.email } });
    else setError(mensajeDeError(r.error) || null);
  };
  const falla = (campo: string, mensaje: string) => (conError.includes(campo) ? mensaje : undefined);

  return (
    <PantallaAcceso>
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("acceso.registroTitulo")}</Texto>
      {codigoGuardado ? <Aviso texto={t("unirse.crearCuentaParaUnirte")} testID="aviso-codigo-guardado" /> : null}
      {error ? <Aviso tono="error" texto={error} testID="error-registro" /> : null}
      <View style={{ flexDirection: "row", gap: tokens.space3 }}>
        <View style={{ flex: 1 }}>
          <CampoTexto etiqueta={t("acceso.nombre")} value={nombre} onChangeText={setNombre} autoComplete="given-name" textContentType="givenName" error={falla("nombre", t("acceso.campoObligatorio"))} />
        </View>
        <View style={{ flex: 1 }}>
          <CampoTexto etiqueta={t("acceso.apellido")} value={apellido} onChangeText={setApellido} autoComplete="family-name" textContentType="familyName" error={falla("apellido", t("acceso.campoObligatorio"))} />
        </View>
      </View>
      <CampoTexto
        etiqueta={t("acceso.fechaNacimiento")}
        value={fecha}
        onChangeText={(v) => setFecha(enmascararFecha(v))}
        keyboardType="number-pad"
        placeholder={t("acceso.fechaAyuda")}
        autoComplete="birthdate-full"
        error={falla("fechaNacimiento", t("acceso.fechaInvalida"))}
      />
      <View style={{ gap: tokens.space1 }}>
        <Texto tamanio="sm" peso="medium">{t("acceso.sexo")}</Texto>
        {/* Sin valor elegido, ninguna opción aparece seleccionada. */}
        <SelectorSegmentado<Sexo | "">
          etiqueta={t("acceso.sexo")}
          opciones={SEXOS}
          seleccionado={sexo ?? ""}
          onCambio={(v) => setSexo(v === "" ? null : v)}
        />
        {conError.includes("sexo") ? <Texto tamanio="xs" tono="peligro">{t("acceso.campoObligatorio")}</Texto> : null}
      </View>
      <CampoTexto
        etiqueta={t("acceso.email")}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        error={falla("email", t("acceso.emailInvalido"))}
      />
      <View style={{ gap: tokens.space2 }}>
        <CampoContrasena
          etiqueta={t("acceso.contrasena")}
          value={contrasena}
          onChangeText={setContrasena}
          textContentType="newPassword"
          autoComplete="new-password"
          error={falla("contrasena", t("erroresAuth.contrasenaDebil"))}
        />
        <ChecklistContrasena contrasena={contrasena} />
      </View>
      <Boton etiqueta={t("acceso.crearCuenta")} etiquetaCargando={t("acceso.creando")} grande cargando={enviando} onPress={() => void crear()} />
      <Texto tamanio="xs" tono="subtle" centrado>{t("acceso.legal")}</Texto>
    </PantallaAcceso>
  );
}
