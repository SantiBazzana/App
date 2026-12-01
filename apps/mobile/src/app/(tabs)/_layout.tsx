import { Tabs } from "expo-router";
import { TabBar, type PestanaDef } from "@/componentes/TabBar";
import { t } from "@/i18n/t";

export const PESTANAS: readonly PestanaDef[] = [
  { nombre: "inicio", etiqueta: t("pestanas.inicio"), icono: "home-outline" },
  { nombre: "entrenamiento", etiqueta: t("pestanas.entrenamiento"), icono: "dumbbell" },
  { nombre: "nutricion", etiqueta: t("pestanas.nutricion"), icono: "food-apple-outline" },
  { nombre: "perfil", etiqueta: t("pestanas.perfil"), icono: "account-outline" },
];

/** Cuatro pestañas (IN-06). Sin sesión no existen: las protege Stack.Protected en el layout raíz. */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => (
        <TabBar
          pestanas={PESTANAS}
          state={props.state}
          irA={(nombre) => {
            const ruta = props.state.routes.find((r) => r.name === nombre);
            if (ruta) props.navigateToTab(ruta.key);
          }}
        />
      )}
    >
      {PESTANAS.map((p) => (
        <Tabs.Screen key={p.nombre} name={p.nombre} options={{ title: p.etiqueta }} />
      ))}
    </Tabs>
  );
}
