import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import type { EjercicioLocal } from "@/offline/tipos";
import {
  ajustarDescanso,
  arrancarDescanso,
  cancelarDescanso,
  descansoAlMarcar,
  DESCANSO_MAXIMO_S,
  leerDescansoEscrito,
  leerEstadoDescanso,
  restanteS,
} from "./descanso";

const notif = jest.mocked(Notifications);
const T0 = new Date("2026-12-04T15:00:00.000Z");
const masS = (s: number) => new Date(T0.getTime() + s * 1000);

const ejercicio = (id: string, orden: number, descansoS: number | null, grupoSuperserie: number | null = null): EjercicioLocal => ({
  id,
  ejercicioId: `ej-${id}`,
  tipoEjercicio: "peso_reps",
  orden,
  grupoSuperserie,
  nota: null,
  descansoS,
  series: [],
});

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  notif.getPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true } as never);
  notif.scheduleNotificationAsync.mockResolvedValue("n-1");
});

describe("descansoAlMarcar", () => {
  it("arranca solo si el ejercicio tiene descanso definido (D5)", () => {
    const ejercicios = [ejercicio("a", 1, 120), ejercicio("b", 2, null), ejercicio("c", 3, 0)];
    expect(descansoAlMarcar(ejercicios, "a")).toBe(120);
    expect(descansoAlMarcar(ejercicios, "b")).toBeNull();
    expect(descansoAlMarcar(ejercicios, "c")).toBeNull();
  });

  it("en una superserie arranca solo con el último ejercicio del grupo, con su descanso", () => {
    const ejercicios = [ejercicio("curl", 1, 90, 1), ejercicio("plancha", 2, 60, 1), ejercicio("sentadilla", 3, 120)];
    expect(descansoAlMarcar(ejercicios, "curl")).toBeNull();
    expect(descansoAlMarcar(ejercicios, "plancha")).toBe(60);
    expect(descansoAlMarcar(ejercicios, "sentadilla")).toBe(120);
  });
});

describe("leerDescansoEscrito", () => {
  it("acepta de 0:05 a 15:00", () => {
    expect(leerDescansoEscrito("1:45")).toBe(105);
    expect(leerDescansoEscrito("0:05")).toBe(5);
    expect(leerDescansoEscrito("15:00")).toBe(DESCANSO_MAXIMO_S);
  });

  it("rechaza lo que queda afuera o no es un tiempo", () => {
    expect(leerDescansoEscrito("0:04")).toBeNull();
    expect(leerDescansoEscrito("15:01")).toBeNull();
    expect(leerDescansoEscrito("dos")).toBeNull();
  });
});

describe("arrancarDescanso", () => {
  it("programa el aviso, guarda el estado y cuenta desde la duración", async () => {
    const { estado } = await arrancarDescanso({ entrenamientoId: "e1", serieId: "s1", duracionS: 120, cuerpo: "Press de banca" }, T0);
    expect(notif.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({ trigger: expect.objectContaining({ seconds: 120 }) }),
    );
    expect(estado).toMatchObject({ entrenamientoId: "e1", serieId: "s1", duracionS: 120, notificacionId: "n-1" });
    expect(restanteS(estado, masS(30))).toBe(90);
    expect(await leerEstadoDescanso("e1", masS(30))).toEqual(estado);
  });

  it("reemplaza el descanso en curso: cancela el aviso anterior", async () => {
    await arrancarDescanso({ entrenamientoId: "e1", serieId: "s1", duracionS: 120 }, T0);
    notif.scheduleNotificationAsync.mockResolvedValue("n-2");
    const { estado } = await arrancarDescanso({ entrenamientoId: "e1", serieId: "s2", duracionS: 60 }, masS(10));
    expect(notif.cancelScheduledNotificationAsync).toHaveBeenCalledWith("n-1");
    expect(estado.serieId).toBe("s2");
    expect(restanteS(estado, masS(10))).toBe(60);
  });

  it("pide permiso la primera vez y, si lo niega, cuenta igual y avisa una sola vez", async () => {
    notif.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true } as never);
    notif.requestPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false } as never);
    const primero = await arrancarDescanso({ entrenamientoId: "e1", serieId: "s1", duracionS: 90 }, T0);
    expect(notif.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(notif.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(primero.avisarPermisoNegado).toBe(true);
    expect(primero.estado.notificacionId).toBeNull();

    notif.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false } as never);
    const segundo = await arrancarDescanso({ entrenamientoId: "e1", serieId: "s2", duracionS: 90 }, masS(5));
    expect(segundo.avisarPermisoNegado).toBe(false);
    expect(notif.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });
});

describe("ajustarDescanso", () => {
  it("suma y resta 15 s y reprograma el aviso", async () => {
    await arrancarDescanso({ entrenamientoId: "e1", serieId: "s1", duracionS: 120 }, T0);
    notif.scheduleNotificationAsync.mockResolvedValue("n-2");
    const mas = await ajustarDescanso(15, masS(20));
    expect(mas && restanteS(mas, masS(20))).toBe(115);
    expect(notif.cancelScheduledNotificationAsync).toHaveBeenCalledWith("n-1");
    expect(notif.scheduleNotificationAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({ trigger: expect.objectContaining({ seconds: 115 }) }),
    );
    const menos = await ajustarDescanso(-15, masS(20));
    expect(menos && restanteS(menos, masS(20))).toBe(100);
  });

  it("no pasa de 15 minutos y al llegar a cero termina el descanso", async () => {
    await arrancarDescanso({ entrenamientoId: "e1", serieId: "s1", duracionS: DESCANSO_MAXIMO_S - 5 }, T0);
    const tope = await ajustarDescanso(15, T0);
    expect(tope && restanteS(tope, T0)).toBe(DESCANSO_MAXIMO_S);

    await arrancarDescanso({ entrenamientoId: "e1", serieId: "s1", duracionS: 10 }, T0);
    expect(await ajustarDescanso(-15, T0)).toBeNull();
    expect(await leerEstadoDescanso("e1", T0)).toBeNull();
  });
});

describe("cancelarDescanso y estado guardado", () => {
  it("cancelar borra el estado y el aviso", async () => {
    await arrancarDescanso({ entrenamientoId: "e1", serieId: "s1", duracionS: 120 }, T0);
    await cancelarDescanso();
    expect(notif.cancelScheduledNotificationAsync).toHaveBeenCalledWith("n-1");
    expect(await leerEstadoDescanso("e1", T0)).toBeNull();
  });

  it("descarta el estado si la sesión ya no está en curso o si el descanso ya terminó", async () => {
    await arrancarDescanso({ entrenamientoId: "e1", serieId: "s1", duracionS: 60 }, T0);
    expect(await leerEstadoDescanso("otra", T0)).toBeNull();
    expect(await leerEstadoDescanso("e1", T0)).toBeNull();

    await arrancarDescanso({ entrenamientoId: "e1", serieId: "s1", duracionS: 60 }, T0);
    expect(await leerEstadoDescanso("e1", masS(61))).toBeNull();
    expect(await leerEstadoDescanso(null, T0)).toBeNull();
  });
});
