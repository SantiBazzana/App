import {
  advertenciaKcalMacros,
  camposFueraDeLimite,
  LIMITES_POR_100G,
  totalesDeReceta,
  valoresDePorcion,
  valoresPor100g,
  type AdvertenciaKcal,
  type CampoDePorcion,
  type TotalesDeReceta,
  type ValoresPor100g,
  type ValoresPor100gCompletos,
  vistaPreviaItem,
} from "@app/shared";
import { t } from "@/i18n/t";
import { escribir as escribirSinDato, escribirConDato, formatoDecimal, formatoKcal, leerPorciones, textoPorcionNombrada, type Porcion, type Resultado } from "@/lib/diario";
import { supabase } from "@/lib/supabase";

/**
 * Alimentos y recetas propios (C-24, design D1, D2, D4 y D6). Guardar pasa por las RPC
 * guardar_alimento_personal y guardar_receta; la baja es `borrado_en` directo (C-20 lo permite al
 * dueño). Todo necesita conexión (PA-06).
 */

// ---------------------------------------------------------------- tipos

export interface AlimentoPropio extends ValoresPor100gCompletos {
  id: string;
  nombre: string;
  marca: string | null;
  /** La porción de referencia; null en alimentos viejos sin porción. */
  porcion: Porcion | null;
}

export interface RecetaResumen extends TotalesDeReceta {
  id: string;
  nombre: string;
  porciones: number;
  ingredientes: number;
}

export interface IngredienteEditable extends ValoresPor100g {
  alimentoId: string;
  nombre: string;
  gramos: number;
}

export interface RecetaCompleta extends RecetaResumen {
  lista: IngredienteEditable[];
}

// ---------------------------------------------------------------- formulario del alimento

export interface CamposAlimento {
  nombre: string;
  marca: string;
  porcionNombre: string;
  porcionGramos: string;
  kcal: string;
  proteinas: string;
  carbohidratos: string;
  grasas: string;
  fibra: string;
  azucares: string;
  sodio: string;
}

export type CampoFormulario = keyof CamposAlimento;

/** Formulario vacío: porción de referencia "100 g" (D1). */
export const camposVacios = (): CamposAlimento => ({
  nombre: "",
  marca: "",
  porcionNombre: t("propios.porcionPorDefecto"),
  porcionGramos: "100",
  kcal: "",
  proteinas: "",
  carbohidratos: "",
  grasas: "",
  fibra: "",
  azucares: "",
  sodio: "",
});

/** Lo que se manda a guardar_alimento_personal (valores cada 100 g). */
export interface AlimentoParaGuardar {
  id?: string;
  nombre: string;
  marca?: string;
  kcal100g: number;
  proteinas100g: number;
  carbohidratos100g: number;
  grasas100g: number;
  fibra100g?: number;
  azucares100g?: number;
  sodioMg100g?: number;
  porcion: { nombre: string; gramos: number };
  /** C-45: el código de barras del envase (EAN-8 o EAN-13); sin la clave, la base no lo toca. */
  codigoBarras?: string;
}

export interface ValidacionAlimento {
  errores: Partial<Record<CampoFormulario, string>>;
  /** Mensaje de los límites cada 100 g (D1), con el primer campo que se pasa. Los campos marcados llevan " " (borde rojo sin texto). */
  errorLimite: string | null;
  advertencia: AdvertenciaKcal | null;
  por100g: ValoresPor100gCompletos | null;
  datos: AlimentoParaGuardar | null;
}

/** "2,5" → 2,5; vacío → null; texto que no es número → NaN. */
export function leerNumero(texto: string): number | null {
  const limpio = texto.trim().replace(",", ".");
  if (!limpio) return null;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : Number.NaN;
}

const CAMPO_DE_PORCION: Record<CampoDePorcion, CampoFormulario> = {
  kcal: "kcal",
  proteinasG: "proteinas",
  carbohidratosG: "carbohidratos",
  grasasG: "grasas",
  fibraG: "fibra",
  azucaresG: "azucares",
  sodioMg: "sodio",
};

const MAX_GRAMOS_PORCION = 5000;

/** Valida el formulario y calcula lo que se guarda cada 100 g (D1). */
export function validarAlimento(c: CamposAlimento, id?: string, codigoBarras?: string): ValidacionAlimento {
  const errores: Partial<Record<CampoFormulario, string>> = {};
  const nombre = c.nombre.trim();
  const marca = c.marca.trim();
  const porcionNombre = c.porcionNombre.trim();
  if (!nombre || nombre.length > 120) errores.nombre = t("propios.errorNombre");
  if (marca.length > 80) errores.marca = t("propios.errorMarca");
  if (!porcionNombre || porcionNombre.length > 40) errores.porcionNombre = t("propios.errorPorcionNombre");
  const gramos = leerNumero(c.porcionGramos);
  if (gramos === null || Number.isNaN(gramos) || gramos <= 0 || gramos > MAX_GRAMOS_PORCION) errores.porcionGramos = t("propios.errorPorcionGramos");

  const requerido = (campo: CampoFormulario): number => {
    const n = leerNumero(c[campo]);
    if (n === null || Number.isNaN(n) || n < 0) {
      errores[campo] = t("propios.errorValor");
      return 0;
    }
    return n;
  };
  const opcional = (campo: CampoFormulario): number | null => {
    const n = leerNumero(c[campo]);
    if (n === null) return null;
    if (Number.isNaN(n) || n < 0) {
      errores[campo] = t("propios.errorValor");
      return null;
    }
    return n;
  };
  const porcion = {
    kcal: requerido("kcal"),
    proteinasG: requerido("proteinas"),
    carbohidratosG: requerido("carbohidratos"),
    grasasG: requerido("grasas"),
    fibraG: opcional("fibra"),
    azucaresG: opcional("azucares"),
    sodioMg: opcional("sodio"),
  };

  const valoresOk = !errores.kcal && !errores.proteinas && !errores.carbohidratos && !errores.grasas;
  const advertencia = valoresOk ? advertenciaKcalMacros(porcion) : null;
  if (errores.porcionGramos || gramos === null || Number.isNaN(gramos)) {
    return { errores, errorLimite: null, advertencia, por100g: null, datos: null };
  }

  const por100g = valoresPor100g({ gramos, ...porcion });
  const fuera = camposFueraDeLimite(por100g);
  let errorLimite: string | null = null;
  if (fuera.length > 0) {
    const campo = fuera[0]!;
    const valor = { kcal: por100g.kcal100g, proteinasG: por100g.proteinas100g, carbohidratosG: por100g.carbohidratos100g, grasasG: por100g.grasas100g, fibraG: por100g.fibra100g, azucaresG: por100g.azucares100g, sodioMg: por100g.sodioMg100g }[campo] ?? 0;
    errorLimite = t("propios.errorLimite", {
      valor: formatoDecimal(valor),
      unidad: t(`propios.unidad.${campo}`),
      maximo: formatoDecimal(LIMITES_POR_100G[campo]),
    });
    for (const f of fuera) errores[CAMPO_DE_PORCION[f]] = errores[CAMPO_DE_PORCION[f]] ?? " ";
    errores.porcionGramos = errores.porcionGramos ?? " ";
  }

  const hayErrores = Object.keys(errores).length > 0;
  const datos: AlimentoParaGuardar | null = hayErrores
    ? null
    : {
        ...(id ? { id } : {}),
        nombre,
        ...(marca ? { marca } : {}),
        ...(codigoBarras ? { codigoBarras } : {}),
        kcal100g: por100g.kcal100g,
        proteinas100g: por100g.proteinas100g,
        carbohidratos100g: por100g.carbohidratos100g,
        grasas100g: por100g.grasas100g,
        ...(por100g.fibra100g !== null ? { fibra100g: por100g.fibra100g } : {}),
        ...(por100g.azucares100g !== null ? { azucares100g: por100g.azucares100g } : {}),
        ...(por100g.sodioMg100g !== null ? { sodioMg100g: por100g.sodioMg100g } : {}),
        porcion: { nombre: porcionNombre, gramos },
      };
  return { errores, errorLimite, advertencia, por100g, datos };
}

/** Número para un campo editable: coma decimal y sin separador de miles ("1200,5"), para volver a leerlo. */
export const textoCampo = (n: number | null) => (n === null ? "" : String(Math.round(n * 10) / 10).replace(".", ","));
const texto = textoCampo;

/** Campos del formulario a partir de un alimento guardado: los valores de su porción de referencia. */
export function camposDeAlimento(a: AlimentoPropio): CamposAlimento {
  const gramos = a.porcion?.gramos ?? 100;
  const v = valoresDePorcion(a, gramos);
  const deOpcional = (por100g: number | null) => (por100g === null ? null : Math.round(((por100g * gramos) / 100) * 10) / 10);
  return {
    nombre: a.nombre,
    marca: a.marca ?? "",
    porcionNombre: a.porcion?.nombre ?? t("propios.porcionPorDefecto"),
    porcionGramos: texto(gramos),
    kcal: texto(v.kcal),
    proteinas: texto(v.proteinasG),
    carbohidratos: texto(v.carbohidratosG),
    grasas: texto(v.grasasG),
    fibra: texto(deOpcional(a.fibra100g)),
    azucares: texto(deOpcional(a.azucares100g)),
    sodio: texto(deOpcional(a.sodioMg100g)),
  };
}

/** Detalle de la fila de un alimento propio: marca, porción de referencia y sus kcal. */
export function detalleAlimentoPropio(a: AlimentoPropio): string {
  const detalle = a.porcion
    ? t("diario.resumenFila", {
        cantidad: textoPorcionNombrada(1, a.porcion.nombre, a.porcion.gramos),
        kcal: formatoKcal(vistaPreviaItem(a, { porcionGramos: a.porcion.gramos, cantidad: 1 }).kcal),
      })
    : t("diario.resumenFila", { cantidad: "100 g", kcal: formatoKcal(a.kcal100g) });
  return a.marca ? `${a.marca} · ${detalle}` : detalle;
}

// ---------------------------------------------------------------- receta

export const MAX_INGREDIENTES = 50;
export const MAX_PORCIONES_RECETA = 100;
export const MAX_GRAMOS_INGREDIENTE = 10000;

export interface RecetaParaGuardar {
  id?: string;
  nombre: string;
  porciones: number;
  ingredientes: { alimentoId: string; gramos: number }[];
}

export interface ValidacionReceta {
  errorNombre: string | null;
  errorIngredientes: string | null;
  /** Índices de los ingredientes con gramos inválidos. */
  gramosInvalidos: number[];
  totales: TotalesDeReceta;
  datos: RecetaParaGuardar | null;
}

export interface IngredienteEnEdicion extends ValoresPor100g {
  alimentoId: string;
  nombre: string;
  gramos: string;
}

export function validarReceta(nombreTexto: string, porciones: number, ingredientes: readonly IngredienteEnEdicion[], id?: string): ValidacionReceta {
  const nombre = nombreTexto.trim();
  const errorNombre = !nombre || nombre.length > 120 ? t("propios.errorNombre") : null;
  const gramosInvalidos: number[] = [];
  const leidos = ingredientes.map((i, indice) => {
    const g = leerNumero(i.gramos);
    const ok = g !== null && !Number.isNaN(g) && g > 0 && g <= MAX_GRAMOS_INGREDIENTE;
    if (!ok) gramosInvalidos.push(indice);
    return { ...i, gramos: ok ? g : 0 };
  });
  const errorIngredientes =
    ingredientes.length === 0 ? t("propios.errorSinIngredientes") : ingredientes.length > MAX_INGREDIENTES ? t("propios.errorMuchosIngredientes") : null;
  const totales = totalesDeReceta(leidos, porciones);
  const valida = !errorNombre && !errorIngredientes && gramosInvalidos.length === 0 && porciones >= 1 && porciones <= MAX_PORCIONES_RECETA;
  return {
    errorNombre,
    errorIngredientes,
    gramosInvalidos,
    totales,
    datos: valida
      ? { ...(id ? { id } : {}), nombre, porciones, ingredientes: leidos.map((i) => ({ alimentoId: i.alimentoId, gramos: i.gramos })) }
      : null,
  };
}

// ---------------------------------------------------------------- lecturas

interface FilaAlimento {
  id: string;
  nombre: string;
  marca: string | null;
  kcal_100g: number;
  proteinas_100g: number;
  carbohidratos_100g: number;
  grasas_100g: number;
  fibra_100g: number | null;
  azucares_100g: number | null;
  sodio_mg_100g: number | null;
  porcion_alimento: unknown;
}

const COLUMNAS_ALIMENTO =
  "id, nombre, marca, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fibra_100g, azucares_100g, sodio_mg_100g, porcion_alimento(id, nombre, gramos, creado_en)";

export function alimentoDesdeServidor(f: FilaAlimento): AlimentoPropio {
  return {
    id: f.id,
    nombre: f.nombre,
    marca: f.marca,
    kcal100g: f.kcal_100g,
    proteinas100g: f.proteinas_100g,
    carbohidratos100g: f.carbohidratos_100g,
    grasas100g: f.grasas_100g,
    fibra100g: f.fibra_100g,
    azucares100g: f.azucares_100g,
    sodioMg100g: f.sodio_mg_100g,
    porcion: leerPorciones(f.porcion_alimento)[0] ?? null,
  };
}

export async function traerMisAlimentos(gimnasioId: string, usuarioId: string): Promise<AlimentoPropio[]> {
  const { data, error } = await supabase
    .from("alimento")
    .select(COLUMNAS_ALIMENTO)
    .eq("ambito", "personal")
    .eq("gimnasio_id", gimnasioId)
    .eq("usuario_id", usuarioId)
    .is("borrado_en", null)
    .order("nombre");
  if (error) throw new Error(error.message);
  return ((data ?? []) as FilaAlimento[]).map(alimentoDesdeServidor);
}

export async function traerAlimentoPropio(id: string): Promise<AlimentoPropio | null> {
  const { data, error } = await supabase.from("alimento").select(COLUMNAS_ALIMENTO).eq("id", id).is("borrado_en", null).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? alimentoDesdeServidor(data as FilaAlimento) : null;
}

/** Recetas propias no borradas: todas por nombre sin texto, o las que coinciden (D4). */
export async function buscarRecetas(gimnasioId: string, textoBuscado: string): Promise<RecetaResumen[]> {
  const { data, error } = await supabase.rpc("buscar_recetas", { p_gimnasio: gimnasioId, p_texto: textoBuscado.trim().slice(0, 60) });
  if (error) throw new Error(error.message);
  return (data ?? []).map((f) => ({
    id: f.id,
    nombre: f.nombre,
    porciones: f.porciones,
    ingredientes: f.ingredientes,
    gramosPorcion: f.gramos_porcion,
    kcal: f.kcal_porcion,
    proteinasG: f.proteinas_porcion_g,
    carbohidratosG: f.carbohidratos_porcion_g,
    grasasG: f.grasas_porcion_g,
  }));
}

interface FilaIngrediente {
  gramos: number;
  creado_en: string;
  alimento: { id: string; nombre: string; kcal_100g: number; proteinas_100g: number; carbohidratos_100g: number; grasas_100g: number } | null;
}

export async function traerReceta(id: string): Promise<RecetaCompleta | null> {
  const { data, error } = await supabase
    .from("receta")
    .select(
      "id, nombre, porciones, gramos_porcion, kcal_porcion, proteinas_porcion_g, carbohidratos_porcion_g, grasas_porcion_g, borrado_en, ingrediente_receta(gramos, creado_en, alimento(id, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const filas = ([...((data.ingrediente_receta ?? []) as FilaIngrediente[])]).sort((a, b) => a.creado_en.localeCompare(b.creado_en));
  const lista = filas.flatMap((i) =>
    i.alimento
      ? [
          {
            alimentoId: i.alimento.id,
            nombre: i.alimento.nombre,
            gramos: i.gramos,
            kcal100g: i.alimento.kcal_100g,
            proteinas100g: i.alimento.proteinas_100g,
            carbohidratos100g: i.alimento.carbohidratos_100g,
            grasas100g: i.alimento.grasas_100g,
          },
        ]
      : [],
  );
  return {
    id: data.id,
    nombre: data.nombre,
    porciones: data.porciones,
    ingredientes: lista.length,
    gramosPorcion: data.gramos_porcion,
    kcal: data.kcal_porcion,
    proteinasG: data.proteinas_porcion_g,
    carbohidratosG: data.carbohidratos_porcion_g,
    grasasG: data.grasas_porcion_g,
    lista,
  };
}

// ---------------------------------------------------------------- escrituras

export function guardarAlimentoPropio(gimnasioId: string, alimento: AlimentoParaGuardar): Promise<Resultado<string>> {
  return escribirConDato<string>(() => supabase.rpc("guardar_alimento_personal", { p_gimnasio: gimnasioId, p_alimento: { ...alimento } }));
}

export async function guardarReceta(gimnasioId: string, receta: RecetaParaGuardar): Promise<Resultado<string>> {
  const r = await escribirConDato<{ id: string }>(() => supabase.rpc("guardar_receta", { p_gimnasio: gimnasioId, p_receta: { ...receta } }));
  return r.ok ? { ok: true, dato: r.dato.id } : r;
}

const ahora = () => new Date().toISOString();

export function darDeBajaAlimento(id: string): Promise<Resultado> {
  return escribirSinDato(() => supabase.from("alimento").update({ borrado_en: ahora() }).eq("id", id));
}

export function darDeBajaReceta(id: string): Promise<Resultado> {
  return escribirSinDato(() => supabase.from("receta").update({ borrado_en: ahora() }).eq("id", id));
}
