import { MAX_HORARIOS_COMIDA, validarRecordatorios, type Recordatorios } from "@app/shared";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Aviso, CampoTexto, Interruptor, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, PantallaEjercicios } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { useContextoEjercicios } from "@/estado/ejercicios";
import { usePermisoDePush } from "@/estado/notificaciones";
import { t } from "@/i18n/t";
import { guardarRecordatorios, leerRecordatorios, reprogramarRecordatorios } from "@/lib/notificaciones";
import { useApariencia } from "@/tema/apariencia";

/** Recordatorios locales (C-43, design D5; mockup 5 de la app): viven solo en este teléfono. */

const DIAS = [1, 2, 3, 4, 5, 6, 7] as const;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export default function PantallaRecordatorios() {
  const { tokens } = useApariencia();
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const { permiso, pedir } = usePermisoDePush();
  const [config, setConfig] = useState<Recordatorios | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (gimnasioId && usuarioId) void leerRecordatorios(usuarioId, gimnasioId).then(setConfig);
  }, [gimnasioId, usuarioId]);
  if (!config || !gimnasioId || !usuarioId) return <PantallaEjercicios testID="pantalla-recordatorios"><BarraNavegacion titulo={t("notificaciones.recordatoriosTitulo")} respaldo="/notificaciones-preferencias" /></PantallaEjercicios>;

  const cambiar = (c: Recordatorios) => {
    setConfig(c);
    setGuardado(false);
    setError(null);
  };
  const alternarDia = (d: number) => {
    const dias = config.entrenar.dias.includes(d) ? config.entrenar.dias.filter((x) => x !== d) : [...config.entrenar.dias, d].sort();
    cambiar({ ...config, entrenar: { ...config.entrenar, dias } });
  };
  const cambiarHorario = (i: number, valor: string) =>
    cambiar({ ...config, comidas: { ...config.comidas, horarios: config.comidas.horarios.map((h, j) => (j === i ? valor : h)) } });

  const guardar = async () => {
    const v = validarRecordatorios(config);
    if (!v.ok) return setError(t("notificaciones.errorRecordatorios"));
    if ((config.entrenar.activo || config.comidas.activo) && permiso === "pendiente") await pedir();
    await guardarRecordatorios(usuarioId, gimnasioId, config);
    await reprogramarRecordatorios(usuarioId, gimnasioId, { entrenoHoy: false });
    setGuardado(true);
  };

  return (
    <PantallaEjercicios testID="pantalla-recordatorios">
      <BarraNavegacion titulo={t("notificaciones.recordatoriosTitulo")} respaldo="/notificaciones-preferencias" />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space3 }}>
        <Texto tamanio="sm" tono="muted">{t("notificaciones.recordatoriosBajada")}</Texto>
        {permiso === "denegado" ? <Aviso tono="advertencia" texto={t("notificaciones.sinPermisoRecordatorios")} testID="aviso-sin-permiso" /> : null}
        {error ? <Aviso tono="error" texto={error} testID="aviso-error" /> : null}

        <Tarjeta>
          <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3 }}>
            <View style={{ flex: 1 }}>
              <Texto peso="semibold">{t("notificaciones.recordatorioEntrenar")}</Texto>
              <Texto tamanio="xs" tono="muted">{t("notificaciones.recordatorioEntrenarAyuda")}</Texto>
            </View>
            <Interruptor valor={config.entrenar.activo} onCambio={(v) => cambiar({ ...config, entrenar: { ...config.entrenar, activo: v } })} etiqueta={t("notificaciones.recordatorioEntrenar")} testID="recordar-entrenar" />
          </View>
          {config.entrenar.activo ? (
            <>
              <Texto tamanio="sm" tono="muted">{t("notificaciones.dias")}</Texto>
              <View style={{ flexDirection: "row", gap: tokens.space2 }}>
                {DIAS.map((d) => {
                  const activo = config.entrenar.dias.includes(d);
                  return (
                    <Pressable
                      key={d}
                      accessibilityRole="button"
                      accessibilityLabel={t(`notificaciones.diasLargos.${d}`)}
                      accessibilityState={{ selected: activo }}
                      onPress={() => alternarDia(d)}
                      testID={`dia-${d}`}
                      style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: activo ? tokens.brandAccent : tokens.colorSurface2 }}
                    >
                      <Texto peso="bold" tono={activo ? "sobreAcento" : "normal"}>{t(`notificaciones.diasCortos.${d}`)}</Texto>
                    </Pressable>
                  );
                })}
              </View>
              <CampoTexto
                etiqueta={t("notificaciones.hora")}
                value={config.entrenar.hora}
                onChangeText={(hora) => cambiar({ ...config, entrenar: { ...config.entrenar, hora } })}
                error={HORA.test(config.entrenar.hora) ? undefined : t("notificaciones.horaInvalida")}
                keyboardType="numbers-and-punctuation"
                testID="hora-entrenar"
              />
            </>
          ) : null}
        </Tarjeta>

        <Tarjeta>
          <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3 }}>
            <View style={{ flex: 1 }}>
              <Texto peso="semibold">{t("notificaciones.recordatorioComidas")}</Texto>
              <Texto tamanio="xs" tono="muted">{t("notificaciones.recordatorioComidasAyuda", { n: MAX_HORARIOS_COMIDA })}</Texto>
            </View>
            <Interruptor
              valor={config.comidas.activo}
              onCambio={(v) => cambiar({ ...config, comidas: { activo: v, horarios: v && config.comidas.horarios.length === 0 ? ["13:00"] : config.comidas.horarios } })}
              etiqueta={t("notificaciones.recordatorioComidas")}
              testID="recordar-comidas"
            />
          </View>
          {config.comidas.activo ? (
            <>
              <Texto tamanio="sm" tono="muted">{t("notificaciones.horarios")}</Texto>
              {config.comidas.horarios.map((h, i) => (
                <View key={i} style={{ flexDirection: "row", alignItems: "flex-end", gap: tokens.space2 }}>
                  <View style={{ flex: 1 }}>
                    <CampoTexto
                      etiqueta={`${t("notificaciones.hora")} ${i + 1}`}
                      value={h}
                      onChangeText={(v) => cambiarHorario(i, v)}
                      error={HORA.test(h) ? undefined : t("notificaciones.horaInvalida")}
                      keyboardType="numbers-and-punctuation"
                      testID={`horario-${i}`}
                    />
                  </View>
                  <Boton
                    etiqueta={t("notificaciones.quitarHorario", { hora: h })}
                    variante="fantasma"
                    onPress={() => cambiar({ ...config, comidas: { ...config.comidas, horarios: config.comidas.horarios.filter((_, j) => j !== i) } })}
                    testID={`quitar-horario-${i}`}
                  />
                </View>
              ))}
              {config.comidas.horarios.length < MAX_HORARIOS_COMIDA ? (
                <Boton
                  etiqueta={t("notificaciones.agregarHorario")}
                  variante="secundario"
                  onPress={() => cambiar({ ...config, comidas: { ...config.comidas, horarios: [...config.comidas.horarios, "20:00"] } })}
                  testID="agregar-horario"
                />
              ) : null}
            </>
          ) : null}
        </Tarjeta>

        <Boton etiqueta={guardado ? t("notificaciones.guardado") : t("notificaciones.guardar")} onPress={() => void guardar()} testID="guardar-recordatorios" />
      </ScrollView>
    </PantallaEjercicios>
  );
}
