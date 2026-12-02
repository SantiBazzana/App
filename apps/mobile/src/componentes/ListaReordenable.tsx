import { useLayoutEffect, useState, type ReactNode } from "react";
import { Animated, PanResponder, View, type LayoutChangeEvent, type PanResponderInstance } from "react-native";
import { useApariencia } from "@/tema/apariencia";

interface Avisos {
  /** Cambió el elemento sobre el que caería el arrastrado (los dos en null al terminar). */
  destino: (indiceActivo: number | null, destino: number | null) => void;
  /** Terminó el arrastre: `hasta` es null si se canceló o si no cambió de lugar. */
  fin: (desde: number, hasta: number | null) => void;
}

/**
 * Estado mutable del arrastre, fuera del render: posición de cada elemento, el que se arrastra
 * y el PanResponder. La lista solo recibe los avisos `destino` y `fin`.
 */
class Arrastre {
  private activo: number | null = null;
  private posiciones: { y: number; alto: number }[] = [];
  private cantidad = 0;
  private avisos: Avisos = { destino: () => {}, fin: () => {} };
  readonly dy = new Animated.Value(0);
  readonly responder: PanResponderInstance = PanResponder.create({
    onStartShouldSetPanResponderCapture: () => this.activo != null,
    onMoveShouldSetPanResponderCapture: () => this.activo != null,
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => {
      if (this.activo == null) return;
      this.dy.setValue(g.dy);
      this.avisos.destino(this.activo, this.destinoPara(this.activo, g.dy));
    },
    onPanResponderRelease: (_, g) => this.terminar(g.dy),
    onPanResponderTerminate: () => this.terminar(null),
  });

  conectar(avisos: Avisos, cantidad: number) {
    this.avisos = avisos;
    this.cantidad = cantidad;
  }

  medir(i: number, y: number, alto: number) {
    this.posiciones[i] = { y, alto };
  }

  empezar(i: number) {
    this.activo = i;
    this.dy.setValue(0);
    this.avisos.destino(i, i);
  }

  private destinoPara(desde: number, desplazamiento: number) {
    const origen = this.posiciones[desde];
    if (!origen) return desde;
    const centro = origen.y + origen.alto / 2 + desplazamiento;
    const medio = (i: number) => {
      const p = this.posiciones[i];
      return p ? p.y + p.alto / 2 : origen.y;
    };
    // Baja hasta el último elemento cuyo medio pasó, o sube hasta el primero que dejó atrás.
    let hasta = desde;
    for (let i = desde + 1; i < this.cantidad; i++) if (centro > medio(i)) hasta = i;
    for (let i = desde - 1; i >= 0; i--) if (centro < medio(i)) hasta = i;
    return hasta;
  }

  private terminar(desplazamiento: number | null) {
    const desde = this.activo;
    this.activo = null;
    this.dy.setValue(0);
    this.avisos.destino(null, null);
    if (desde == null) return;
    const hasta = desplazamiento == null ? null : this.destinoPara(desde, desplazamiento);
    this.avisos.fin(desde, hasta === desde ? null : hasta);
  }
}

/**
 * Lista que se reordena manteniendo presionado un elemento y arrastrándolo (D6, US-020).
 * Con PanResponder y Animated de React Native: anda igual en iOS, Android y la web, sin
 * dependencias nuevas. "Subir" y "Bajar" quedan en el menú de cada elemento para lectores
 * de pantalla y para quien no puede arrastrar.
 */
export function ListaReordenable<T>({
  items,
  clave,
  renderItem,
  onMover,
  onArrastrando,
}: {
  items: readonly T[];
  clave: (item: T) => string;
  /** `empezarArrastre` va en el onLongPress de la manija o de la tarjeta. */
  renderItem: (item: T, i: number, empezarArrastre: () => void, arrastrando: boolean) => ReactNode;
  onMover: (desde: number, hasta: number) => void;
  onArrastrando?: (activo: boolean) => void;
}) {
  const { tokens } = useApariencia();
  const [arrastre] = useState(() => new Arrastre());
  const [indiceActivo, setIndiceActivo] = useState<number | null>(null);
  const [destino, setDestino] = useState<number | null>(null);

  // El controlador siempre avisa a las funciones del último render.
  useLayoutEffect(() => {
    arrastre.conectar(
      {
        destino: (activo, d) => {
          setIndiceActivo(activo);
          setDestino(d);
        },
        fin: (desde, hasta) => {
          onArrastrando?.(false);
          if (hasta != null) onMover(desde, hasta);
        },
      },
      items.length,
    );
  });

  const empezar = (i: number) => {
    onArrastrando?.(true);
    arrastre.empezar(i);
  };

  return (
    <View {...arrastre.responder.panHandlers} style={{ gap: tokens.space2 }} testID="lista-reordenable">
      {items.map((item, i) => {
        const arrastrando = indiceActivo === i;
        const marca = destino != null && indiceActivo != null && destino !== indiceActivo && destino === i;
        return (
          <Animated.View
            key={clave(item)}
            onLayout={(e: LayoutChangeEvent) => arrastre.medir(i, e.nativeEvent.layout.y, e.nativeEvent.layout.height)}
            style={{
              zIndex: arrastrando ? 10 : 0,
              transform: arrastrando ? [{ translateY: arrastre.dy }] : [],
              borderRadius: tokens.radiusLg,
              borderWidth: marca ? 2 : 0,
              borderStyle: "dashed",
              borderColor: tokens.brandAccent,
            }}
          >
            {renderItem(item, i, () => empezar(i), arrastrando)}
          </Animated.View>
        );
      })}
    </View>
  );
}
