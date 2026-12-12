import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  desafiosDeLaAppDesdeServidor,
  diasQueFaltan,
  misLogrosDesdeServidor,
  mostrarPeso,
  rankingDesdeServidor,
  type DesafioDeLaApp,
  type DesafiosDeLaApp,
  type FilaRanking,
  type Logro,
  type UnidadPeso,
} from "@app/shared";
import { t } from "@/i18n/t";
import { formatearPeso } from "./formato";
import { supabase } from "./supabase";

/**
 * Desafíos y logros en la app (C-41, design D9 y D10). Todo el progreso, el ranking y los logros los
 * calcula el servidor; acá se leen, se guarda la última copia para mirar sin conexión y se escriben.
 */

// ---------------------------------------------------------------------------------------------
// Servidor y copia en el teléfono. Se guarda la respuesta cruda y se vuelve a validar al leerla.
// ---------------------------------------------------------------------------------------------

async function leer<T>(clave: string, pedir: () => PromiseLike<{ data: unknown; error: unknown }>, validar: (datos: unknown) => T): Promise<T> {
  const { data, error } = await pedir();
  if (error) throw error;
  const valor = validar(data);
  await AsyncStorage.setItem(clave, JSON.stringify(data));
  return valor;
}

async function copia<T>(clave: string, validar: (datos: unknown) => T): Promise<T | null> {
  const crudo = await AsyncStorage.getItem(clave);
  if (!crudo) return null;
  try {
    return validar(JSON.parse(crudo));
  } catch {
    return null;
  }
}

const claveDesafios = (u: string, g: string) => `desafios:${u}:${g}`;
const claveRanking = (u: string, g: string, d: string) => `ranking:${u}:${g}:${d}`;
const claveLogros = (u: string, g: string) => `logros:${u}:${g}`;

export const traerDesafios = (u: string, g: string): Promise<DesafiosDeLaApp> =>
  leer(claveDesafios(u, g), () => supabase.rpc("desafios_de_la_app", { p_gimnasio: g }), desafiosDeLaAppDesdeServidor);
export const desafiosGuardados = (u: string, g: string) => copia(claveDesafios(u, g), desafiosDeLaAppDesdeServidor);

export const traerRanking = (u: string, g: string, d: string): Promise<FilaRanking[]> =>
  leer(claveRanking(u, g, d), () => supabase.rpc("ranking_desafio", { p_desafio: d }), rankingDesdeServidor);
export const rankingGuardado = (u: string, g: string, d: string) => copia(claveRanking(u, g, d), rankingDesdeServidor);

export const traerLogros = (u: string, g: string): Promise<Logro[]> =>
  leer(claveLogros(u, g), () => supabase.rpc("mis_logros", { p_gimnasio: g }), misLogrosDesdeServidor);
export const logrosGuardados = (u: string, g: string) => copia(claveLogros(u, g), misLogrosDesdeServidor);

export async function participar(desafioId: string, alias: string | null): Promise<void> {
  const { error } = await supabase.rpc("participar_en_desafio", { p_desafio: desafioId, p_alias: alias ?? undefined });
  if (error) throw error;
}

export async function dejar(desafioId: string): Promise<void> {
  const { error } = await supabase.rpc("dejar_desafio", { p_desafio: desafioId });
  if (error) throw error;
}

export async function marcarVistos(gimnasioId: string, claves: readonly string[]): Promise<void> {
  if (claves.length === 0) return;
  const { error } = await supabase.rpc("marcar_logros_vistos", { p_gimnasio: gimnasioId, p_claves: [...claves] });
  if (error) throw error;
}

export function textoDeError(e: unknown): string {
  const codigo = e && typeof e === "object" && "message" in e ? String(e.message) : "";
  if (codigo === "ALIAS_EN_USO") return t("desafios.aliasEnUso");
  if (codigo === "ALIAS_INVALIDO") return t("desafios.aliasInvalido");
  if (codigo === "DESAFIO_TERMINADO") return t("desafios.errorTerminado");
  return t("desafios.errorAccion");
}

// ---------------------------------------------------------------------------------------------
// Selección y formato
// ---------------------------------------------------------------------------------------------

/** El de Inicio: en el que participa y termina antes; si no, uno en curso para invitarlo. */
export function desafioDeInicio(desafios: readonly DesafioDeLaApp[]): DesafioDeLaApp | null {
  const enCurso = desafios.filter((d) => d.estado === "en_curso").sort((a, b) => a.fin.localeCompare(b.fin));
  return enCurso.find((d) => d.participa) ?? enCurso[0] ?? null;
}

/** "Cerrando" todavía puede sumar lo que se sincronice: figura en curso. */
export const grupoDe = (d: DesafioDeLaApp) => (d.estado === "proximo" ? "proximos" : d.estado === "terminado" ? "terminados" : "enCurso");

const fecha = (f: string, opciones: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", ...opciones }).format(new Date(`${f}T00:00:00Z`));
export const diaYMesLargo = (f: string) => fecha(f, { day: "numeric", month: "long" });
export function rangoDeFechas(inicio: string, fin: string): string {
  const mismoMes = inicio.slice(0, 7) === fin.slice(0, 7);
  return t("desafios.rango", { desde: mismoMes ? fecha(inicio, { day: "numeric" }) : diaYMesLargo(inicio), hasta: diaYMesLargo(fin) });
}

const numero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });
const sumarTres = (f: string) => new Date(Date.parse(`${f}T00:00:00Z`) + 3 * 86_400_000).toISOString().slice(0, 10);

export function objetivoDe(d: DesafioDeLaApp, unidad: UnidadPeso): string {
  if (d.tipo === "volumen_ejercicio") return t("desafios.objetivoKg", { peso: formatearPeso(d.objetivo, unidad), ejercicio: d.ejercicioNombre ?? "" });
  if (d.tipo === "racha") return d.objetivo === 1 ? t("desafios.objetivoSemana") : t("desafios.objetivoSemanas", { n: numero.format(d.objetivo) });
  return d.objetivo === 1 ? t("desafios.objetivoDia") : t("desafios.objetivoDias", { n: numero.format(d.objetivo) });
}

export function cuando(d: DesafioDeLaApp, hoy: string): string {
  if (d.estado === "proximo") return t("desafios.empieza", { fecha: diaYMesLargo(d.inicio) });
  if (d.estado === "terminado") return t("desafios.terminoEl", { fecha: diaYMesLargo(d.fin) });
  if (d.estado === "cerrando") return t("desafios.cerrando", { fecha: diaYMesLargo(sumarTres(d.fin)) });
  const n = diasQueFaltan(hoy, d.fin);
  return n === 0 ? t("desafios.terminaHoy") : n === 1 ? t("desafios.faltaUnDia") : t("desafios.faltanDias", { n });
}

/** El número solo, en la unidad del socio: "9", "20.480". */
export const cifra = (d: DesafioDeLaApp, valor: number, unidad: UnidadPeso) =>
  numero.format(d.tipo === "volumen_ejercicio" ? mostrarPeso(valor, unidad) : valor);

/** "de 16 días", "de 20.000 kg", "de 4 semanas" */
export function deLaMeta(d: DesafioDeLaApp, unidad: UnidadPeso): string {
  if (d.tipo === "volumen_ejercicio") return t("desafios.deKg", { meta: formatearPeso(d.objetivo, unidad) });
  return t(d.tipo === "racha" ? "desafios.deSemanas" : "desafios.deDias", { meta: numero.format(d.objetivo) });
}

/** "9 de 16 días" */
export function progresoContraMeta(d: DesafioDeLaApp, unidad: UnidadPeso): string {
  const n = cifra(d, d.progreso ?? 0, unidad);
  if (d.tipo === "volumen_ejercicio") return t("desafios.progresoKg", { n, meta: formatearPeso(d.objetivo, unidad) });
  return t(d.tipo === "racha" ? "desafios.progresoSemanas" : "desafios.progresoDias", { n, meta: numero.format(d.objetivo) });
}

/** "22 días", "4 semanas", "20.480 kg" */
export function resultado(d: DesafioDeLaApp, valor: number, unidad: UnidadPeso): string {
  if (d.tipo === "volumen_ejercicio") return formatearPeso(valor, unidad);
  if (d.tipo === "racha") return valor === 1 ? t("desafios.resultadoSemana") : t("desafios.resultadoSemanas", { n: numero.format(valor) });
  return valor === 1 ? t("desafios.resultadoDia") : t("desafios.resultadoDias", { n: numero.format(valor) });
}

export function participan(n: number): string {
  if (n === 0) return t("desafios.participanNadie");
  return n === 1 ? t("desafios.participanUno") : t("desafios.participanVarios", { n });
}

export function comoFunciona(d: DesafioDeLaApp): string {
  const como =
    d.tipo === "volumen_ejercicio"
      ? t("desafios.comoKg", { ejercicio: d.ejercicioNombre ?? "" })
      : t(d.tipo === "racha" ? "desafios.comoSemanas" : "desafios.comoDias");
  return [t("desafios.comoFechas", { rango: rangoDeFechas(d.inicio, d.fin) }), como, t("desafios.comoYaSuma")].join(" ");
}

export const nombreDeLogro = (l: Pick<Logro, "clave">) => t(`logros.nombres.${l.clave}`);

export const logrosSinVer = (logros: readonly Logro[]) => logros.filter((l) => l.obtenidoEn && !l.vistoEn);
