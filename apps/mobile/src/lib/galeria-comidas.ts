import { MOMENTOS_COMIDA, totalesDelDia, URL_FIRMADA_FOTO_COMIDA_SEGUNDOS, type EdicionComida, type FechaISO, type MomentoComida, type RangoFechas, type ValoresItem } from "@app/shared";
import { escribir, escribirConDato, itemsDesdeServidor, mensajeDeDiario, type FilaItem, type ItemDiario, type Resultado } from "@/lib/diario";
import { t } from "@/i18n/t";
import { fechaDeIso, fechaLarga, hoyIso, sumarDias } from "@/lib/fecha";
import { supabase } from "@/lib/supabase";

/** Galería "Mis comidas" (C-30, design D1–D7). Lectura directa: la RLS ya limita al titular. */

export const TAMANIO_PAGINA_GALERIA = 30;

const BUCKET = "fotos-comida";

type FotoServidor = { id: string; storage_path: string };

export interface FilaComidaGaleria {
  id: string;
  fecha_local: string;
  momento: MomentoComida;
  hora_local: string | null;
  nota: string | null;
  creado_en: string;
  item_registro_comida: FilaItem[];
  /** PostgREST la devuelve como lista: el índice único de la foto es parcial. */
  foto_comida: FotoServidor[] | FotoServidor | null;
}

export interface ComidaGaleria {
  id: string;
  fecha: FechaISO;
  momento: MomentoComida;
  /** La que se muestra, sin cero a la izquierda ("8:10"). */
  hora: string | null;
  /** La que cargó el socio ("08:10"). */
  horaCargada: string | null;
  horaEsDeCarga: boolean;
  nota: string | null;
  items: ItemDiario[];
  totales: ValoresItem;
  foto: { id: string; ruta: string } | null;
}

export interface DiaGaleria {
  fecha: FechaISO;
  comidas: ComidaGaleria[];
}

export interface FiltrosGaleria {
  rango: RangoFechas | null;
  momento: MomentoComida | null;
}

const sinCero = (hora: string) => hora.replace(/^0/, "");

/** D4: la cargada; si no, la de registro solo cuando se registró el mismo día de la comida. */
function horaDe(fila: FilaComidaGaleria): Pick<ComidaGaleria, "hora" | "horaCargada" | "horaEsDeCarga"> {
  if (fila.hora_local) {
    const cargada = fila.hora_local.slice(0, 5);
    return { hora: sinCero(cargada), horaCargada: cargada, horaEsDeCarga: false };
  }
  const registro = new Date(fila.creado_en);
  if (hoyIso(registro) !== fila.fecha_local) return { hora: null, horaCargada: null, horaEsDeCarga: false };
  const hora = `${registro.getHours()}:${String(registro.getMinutes()).padStart(2, "0")}`;
  return { hora, horaCargada: null, horaEsDeCarga: true };
}

export function comidaDesdeServidor(fila: FilaComidaGaleria): ComidaGaleria {
  const items = itemsDesdeServidor([{ id: fila.id, momento: fila.momento, item_registro_comida: fila.item_registro_comida }]);
  const foto = Array.isArray(fila.foto_comida) ? fila.foto_comida[0] : fila.foto_comida;
  return {
    id: fila.id,
    fecha: fila.fecha_local,
    momento: fila.momento,
    ...horaDe(fila),
    nota: fila.nota,
    items,
    totales: totalesDelDia(items).total,
    foto: foto ? { id: foto.id, ruta: foto.storage_path } : null,
  };
}

/** Días del más nuevo al más viejo; junta las páginas sin repetir comidas (D2). */
export function agruparPorDia(paginas: readonly (readonly ComidaGaleria[])[]): DiaGaleria[] {
  const unicas = [...new Map(paginas.flat().map((c) => [c.id, c])).values()];
  const orden = (m: MomentoComida) => MOMENTOS_COMIDA.indexOf(m);
  unicas.sort((a, b) => b.fecha.localeCompare(a.fecha) || orden(a.momento) - orden(b.momento) || a.id.localeCompare(b.id));
  const dias: DiaGaleria[] = [];
  for (const comida of unicas) {
    const ultimo = dias[dias.length - 1];
    if (ultimo?.fecha === comida.fecha) ultimo.comidas.push(comida);
    else dias.push({ fecha: comida.fecha, comidas: [comida] });
  }
  return dias;
}

const COLUMNAS =
  "id, fecha_local, momento, hora_local, nota, creado_en, item_registro_comida(id, nombre, kcal, proteinas_g, carbohidratos_g, grasas_g, alimento_id, receta_id, porcion_id, cantidad_porciones, gramos, origen, creado_en, porcion_alimento(nombre)), foto_comida(id, storage_path)";

const sinComa = (fecha: FechaISO) => fechaLarga(fechaDeIso(fecha)).replace(",", "");

/** "Hoy" o "Ayer" con la fecha al lado; los demás días, la fecha sola. */
export function tituloDelDia(fecha: FechaISO, hoy: FechaISO): { titulo: string; detalle: string | null } {
  const larga = sinComa(fecha);
  if (fecha === hoy) return { titulo: t("misComidas.hoy"), detalle: larga.toLowerCase() };
  if (fecha === sumarDias(hoy, -1)) return { titulo: t("misComidas.ayer"), detalle: larga.toLowerCase() };
  return { titulo: larga, detalle: null };
}

/** "810" → "8:10", "2130" → "21:30". */
export function enmascararHora(texto: string): string {
  const digitos = texto.replace(/\D/g, "").slice(0, 4);
  return digitos.length <= 2 ? digitos : `${digitos.slice(0, -2)}:${digitos.slice(-2)}`;
}

export async function traerComidas(gimnasioId: string, usuarioId: string, filtros: FiltrosGaleria, desde: number): Promise<ComidaGaleria[]> {
  let consulta = supabase.from("registro_comida").select(COLUMNAS).eq("gimnasio_id", gimnasioId).eq("usuario_id", usuarioId).is("borrado_en", null);
  if (filtros.rango) consulta = consulta.gte("fecha_local", filtros.rango.desde).lte("fecha_local", filtros.rango.hasta);
  if (filtros.momento) consulta = consulta.eq("momento", filtros.momento);
  const { data, error } = await consulta
    .order("fecha_local", { ascending: false })
    .order("momento", { ascending: true })
    .order("id", { ascending: true })
    .range(desde, desde + TAMANIO_PAGINA_GALERIA - 1);
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as FilaComidaGaleria[]).map(comidaDesdeServidor);
}

/** Null si la comida ya no existe o no es del socio. */
export async function traerComida(id: string, gimnasioId: string, usuarioId: string): Promise<ComidaGaleria | null> {
  const { data, error } = await supabase
    .from("registro_comida")
    .select(COLUMNAS)
    .eq("id", id)
    .eq("gimnasio_id", gimnasioId)
    .eq("usuario_id", usuarioId)
    .is("borrado_en", null)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? comidaDesdeServidor(data as unknown as FilaComidaGaleria) : null;
}

export async function guardarHoraYNota(comidaId: string, edicion: EdicionComida): Promise<Resultado> {
  const r = await escribirConDato<{ id: string }[]>(() =>
    supabase.from("registro_comida").update({ hora_local: edicion.hora, nota: edicion.nota }).eq("id", comidaId).is("borrado_en", null).select("id"),
  );
  if (!r.ok) return r;
  // Sin filas: la comida se borró mientras tanto, o se retiró el consentimiento.
  if (!r.dato || r.dato.length === 0) return { ok: false, codigo: "SIN_ACCESO_NUTRICION", mensaje: mensajeDeDiario("SIN_ACCESO_NUTRICION") };
  return { ok: true };
}

/** D6: primero el archivo (su política necesita la fila), después la fila. La comida queda. */
export async function borrarFotoDeComida(fotoId: string, ruta: string): Promise<Resultado> {
  const archivo = await escribir(() => supabase.storage.from(BUCKET).remove([ruta]));
  if (!archivo.ok) return archivo;
  return escribir(() => supabase.from("foto_comida").delete().eq("id", fotoId));
}

/** URL firmada de cada ruta (10 minutos); las que no se pueden firmar no aparecen. */
export async function urlsDeFotos(rutas: readonly string[]): Promise<Record<string, string>> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls([...rutas], URL_FIRMADA_FOTO_COMIDA_SEGUNDOS);
  if (error) throw new Error(error.message);
  const urls: Record<string, string> = {};
  for (const f of data ?? []) {
    if (f.path && f.signedUrl && !f.error) urls[f.path] = f.signedUrl;
  }
  return urls;
}
