import { Tabs } from "expo-router";
import { View } from "react-native";
import { AvisoSesion, BarraSesionEnCurso } from "@/componentes/sesion/BarraSesionEnCurso";
import { TabBar, type PestanaDef } from "@/componentes/TabBar";
import { t } from "@/i18n/t";

export const PESTANAS: readonly PestanaDef[] = [
  { nombre: "inicio", etiqueta: t("pestanas.inicio"), icono: "home-outline" },
  { nombre: "entrenamiento", etiqueta: t("pestanas.entrenamiento"), etiquetaCorta: t("pestanas.entrenamientoCorta"), icono: "dumbbell" },
  { nombre: "nutricion", etiqueta: t("pestanas.nutricion"), icono: "food-apple-outline" },
  { nombre: "social", etiqueta: t("pestanas.social"), icono: "account-group-outline" },
  { nombre: "perfil", etiqueta: t("pestanas.perfil"), icono: "account-outline" },
];

/** Cinco pestañas (IN-06, C-56: Social entre Nutrición y Perfil). Sin sesión no existen: las protege Stack.Protected en el layout raíz. */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => (
        <View>
          {/* C-16 (D2, D3): aviso de entrenamiento guardado y la sesión en curso, sobre las pestañas. */}
          <AvisoSesion />
          <BarraSesionEnCurso />
          <TabBar
            pestanas={PESTANAS}
            state={props.state}
            irA={(nombre) => {
              const ruta = props.state.routes.find((r) => r.name === nombre);
              if (ruta) props.navigateToTab(ruta.key);
            }}
          />
        </View>
      )}
    >
      {PESTANAS.map((p) => (
        <Tabs.Screen key={p.nombre} name={p.nombre} options={{ title: p.etiqueta }} />
      ))}
    </Tabs>
  );
}
