// C-32 (D7-D9, mockups 7 a 11): dibuja el informe en A4. Todos los cálculos vienen resueltos de
// packages/shared; acá solo hay disposición. Los colores salen de los tokens (tema claro) y del
// acento de la cadena.

import { PDFDocument, type PDFFont, type PDFImage, type PDFPage, rgb, StandardFonts } from "pdf-lib";
import {
  type ContenidoInforme,
  type DatosInforme,
  type DiaDeInforme,
  MAX_BYTES_DE_FOTOS_DE_INFORME,
} from "../../../packages/shared/src/compartir/informe.ts";
import {
  duracionDeInforme,
  fechaCompleta,
  fechaCorta,
  fechaDeDiaDeInforme,
  fechaLarga,
  horaDeGeneracion,
  numeroDeInforme as n,
  serieDeInforme,
  textosInforme as t,
} from "../../../packages/shared/src/compartir/informe.es-AR.ts";
import { SECCIONES_ENLACE } from "../../../packages/shared/src/compartir/enlaces.ts";
import { etiquetas } from "../../../packages/shared/src/dominio/etiquetas.es-AR.ts";
import { aplicarMarca, tokensClaro } from "../../../packages/ui-tokens/src/index.ts";

const ANCHO = 595.28;
const ALTO = 841.89;
const MARGEN = 44;
const ARRIBA = 40;
const ABAJO = 48;
const UTIL = ANCHO - MARGEN * 2;
const CUERPO = 9.5;
const CHICA = 8.5;

const color = (hex: string) => {
  const v = Number.parseInt(hex.slice(1), 16);
  return rgb(((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255);
};
type Color = ReturnType<typeof rgb>;

interface Columna {
  titulo: string;
  ancho: number;
}

/** Cursor de escritura: `y` baja desde arriba y abre una página cuando no entra lo que sigue. */
class Hoja {
  pagina!: PDFPage;
  y = 0;
  private readonly caracteres: Set<number>;

  constructor(
    readonly doc: PDFDocument,
    readonly normal: PDFFont,
    readonly negrita: PDFFont,
  ) {
    this.caracteres = new Set(normal.getCharacterSet());
    this.nueva();
  }

  nueva() {
    this.pagina = this.doc.addPage([ANCHO, ALTO]);
    this.y = ARRIBA;
  }

  espacio(alto: number) {
    if (this.y + alto > ALTO - ABAJO) this.nueva();
  }

  /** La tipografía estándar del PDF no dibuja todo (emojis): lo que no puede, va como espacio (D8). */
  limpio(texto: string): string {
    return Array.from(texto, (c) => (this.caracteres.has(c.codePointAt(0) ?? 0) ? c : " "))
      .join("")
      .replace(/ {2,}/g, " ")
      .trim();
  }

  anchoDe(texto: string, tamanio: number, fuente = this.normal) {
    return fuente.widthOfTextAtSize(texto, tamanio);
  }

  lineas(texto: string, ancho: number, tamanio: number, fuente = this.normal): string[] {
    const lineas: string[] = [];
    let actual = "";
    for (const palabra of this.limpio(texto).split(" ")) {
      const candidata = actual ? `${actual} ${palabra}` : palabra;
      if (this.anchoDe(candidata, tamanio, fuente) <= ancho) {
        actual = candidata;
        continue;
      }
      if (actual) lineas.push(actual);
      // Una palabra más larga que el ancho se parte.
      actual = "";
      for (const letra of palabra) {
        if (this.anchoDe(actual + letra, tamanio, fuente) > ancho) {
          lineas.push(actual);
          actual = "";
        }
        actual += letra;
      }
    }
    if (actual) lineas.push(actual);
    return lineas;
  }

  /** Dibuja una línea con su borde superior en `y`; no mueve el cursor. */
  poner(texto: string, x: number, y: number, tamanio: number, tinta: Color, fuente = this.normal) {
    const limpio = this.limpio(texto);
    if (limpio) this.pagina.drawText(limpio, { x, y: ALTO - y - tamanio, size: tamanio, font: fuente, color: tinta });
  }

  ponerDerecha(texto: string, hasta: number, y: number, tamanio: number, tinta: Color, fuente = this.normal) {
    this.poner(texto, hasta - this.anchoDe(this.limpio(texto), tamanio, fuente), y, tamanio, tinta, fuente);
  }

  parrafo(texto: string, tinta: Color, opciones: { tamanio?: number; fuente?: PDFFont; x?: number; ancho?: number; despues?: number } = {}) {
    const { tamanio = CUERPO, fuente = this.normal, x = MARGEN, ancho = UTIL, despues = 3 } = opciones;
    for (const linea of this.lineas(texto, ancho, tamanio, fuente)) {
      this.espacio(tamanio * 1.35);
      this.poner(linea, x, this.y, tamanio, tinta, fuente);
      this.y += tamanio * 1.35;
    }
    this.y += despues;
  }

  regla(y: number, x: number, ancho: number, tinta: Color, grosor = 0.6) {
    this.pagina.drawLine({ start: { x, y: ALTO - y }, end: { x: x + ancho, y: ALTO - y }, thickness: grosor, color: tinta });
  }

  caja(x: number, y: number, ancho: number, alto: number, opciones: { fondo?: Color; borde?: Color; opacidad?: number }) {
    this.pagina.drawRectangle({
      x,
      y: ALTO - y - alto,
      width: ancho,
      height: alto,
      ...(opciones.fondo ? { color: opciones.fondo, opacity: opciones.opacidad ?? 1 } : {}),
      ...(opciones.borde ? { borderColor: opciones.borde, borderWidth: 0.7 } : {}),
    });
  }
}

function paleta(acento: string | null) {
  const marca = aplicarMarca(tokensClaro, acento ?? tokensClaro.brandAccent, "claro");
  const tokens = marca.ok ? marca.valor.tokens : tokensClaro;
  return {
    texto: color(tokens.colorText),
    tenue: color(tokens.colorTextMuted),
    borde: color(tokens.colorBorder),
    bordeFuerte: color(tokens.colorBorderStrong),
    superficie: color(tokens.colorSurface2),
    aviso: color(tokens.colorWarning),
    acento: color(tokens.brandAccent),
    acentoTexto: color(tokens.brandAccentText),
  };
}
type Paleta = ReturnType<typeof paleta>;

/** Fila de tabla: la primera columna a la izquierda (con cortes de línea), el resto a la derecha. */
function fila(
  hoja: Hoja,
  p: Paleta,
  columnas: Columna[],
  celdas: string[],
  opciones: { x?: number; encabezado?: boolean; negrita?: boolean; tenue?: boolean } = {},
) {
  const x = opciones.x ?? MARGEN;
  const tamanio = opciones.encabezado ? CHICA : CUERPO;
  const fuente = opciones.encabezado || opciones.negrita ? hoja.negrita : hoja.normal;
  const tinta = opciones.encabezado || opciones.tenue ? p.tenue : p.texto;
  const primera = hoja.lineas(celdas[0] ?? "", (columnas[0]?.ancho ?? 0) - 4, tamanio, fuente);
  const alto = Math.max(1, primera.length) * tamanio * 1.3 + 5;
  hoja.espacio(alto);
  primera.forEach((linea, i) => hoja.poner(linea, x, hoja.y + 2 + i * tamanio * 1.3, tamanio, tinta, fuente));
  let borde = x + (columnas[0]?.ancho ?? 0);
  columnas.slice(1).forEach((columna, i) => {
    borde += columna.ancho;
    hoja.ponerDerecha(celdas[i + 1] ?? "", borde, hoja.y + 2, tamanio, tinta, fuente);
  });
  hoja.y += alto;
  hoja.regla(hoja.y, x, borde - x, opciones.negrita ? p.bordeFuerte : p.borde, opciones.negrita ? 1.2 : 0.6);
}

function titulo(hoja: Hoja, p: Paleta, texto: string, x = MARGEN) {
  hoja.espacio(48);
  hoja.poner(texto, x, hoja.y, 14, p.acentoTexto, hoja.negrita);
  hoja.y += 20;
}

function portada(
  hoja: Hoja,
  p: Paleta,
  datos: DatosInforme,
  contenido: ContenidoInforme,
  fotos: { incluidas: number; afuera: number },
  generado: Date,
) {
  hoja.y = 150;
  hoja.parrafo(datos.cadena.toUpperCase(), p.acentoTexto, { tamanio: 11, fuente: hoja.negrita });
  hoja.caja(MARGEN, hoja.y, 52, 4, { fondo: p.acento });
  hoja.y += 22;
  hoja.parrafo(t.titulo, p.texto, { tamanio: 22, fuente: hoja.negrita, despues: 8 });
  hoja.parrafo(datos.nombre, p.texto, { tamanio: 13, despues: 6 });
  hoja.parrafo(t.rango(fechaLarga(datos.desde), fechaLarga(datos.hasta), contenido.diasDelRango), p.texto, { tamanio: 13, despues: 8 });
  const { fecha, hora } = horaDeGeneracion(generado, datos.zonaHoraria);
  hoja.parrafo(t.generado(fecha, hora, datos.cadena), p.tenue, { despues: 18 });
  hoja.parrafo(t.incluye, p.texto, { tamanio: 11, fuente: hoja.negrita, despues: 6 });

  let x = MARGEN;
  // La base los devuelve en orden alfabético; se muestran en el orden de la app.
  for (const seccion of SECCIONES_ENLACE.filter((s) => datos.secciones.includes(s))) {
    const texto = t.secciones[seccion];
    const ancho = hoja.anchoDe(texto, CHICA) + 16;
    if (x + ancho > ANCHO - MARGEN) {
      x = MARGEN;
      hoja.y += 20;
    }
    hoja.caja(x, hoja.y, ancho, 15, { borde: p.bordeFuerte });
    hoja.poner(texto, x + 8, hoja.y + 3.5, CHICA, p.texto);
    x += ancho + 6;
  }
  hoja.y += 32;

  const aviso = (parrafos: Array<{ texto: string; negrita?: boolean }>, resaltado: boolean) => {
    const lineas = parrafos.flatMap((parrafo) => {
      const fuente = parrafo.negrita ? hoja.negrita : hoja.normal;
      return hoja.lineas(parrafo.texto, UTIL - 24, CUERPO, fuente).map((texto) => ({ texto, fuente }));
    });
    const alto = lineas.length * CUERPO * 1.4 + 16;
    hoja.caja(MARGEN, hoja.y, UTIL, alto, resaltado ? { fondo: p.aviso, opacidad: 0.14 } : { borde: p.borde });
    lineas.forEach((l, i) => hoja.poner(l.texto, MARGEN + 12, hoja.y + 8 + i * CUERPO * 1.4, CUERPO, p.texto, l.fuente));
    hoja.y += alto + 10;
  };
  if (fotos.afuera > 0) aviso([{ texto: t.fotosOmitidas(fotos.incluidas, fotos.afuera) }], true);
  if (datos.sinNutricion) aviso([{ texto: t.sinNutricion }], true);
  aviso([{ texto: t.datosDeSalud, negrita: true }, { texto: t.aviso }], false);
}

function resumen(hoja: Hoja, p: Paleta, contenido: ContenidoInforme) {
  const { promedio, semanas, metaPromedio, peso, variacionPeso, totalesEntreno } = contenido;
  if (!promedio && peso.length === 0 && !totalesEntreno) return;
  hoja.nueva();
  titulo(hoja, p, t.resumen);

  if (promedio) {
    hoja.parrafo(t.promediosSobre, p.tenue, { despues: 6 });
    const columnas: Columna[] = [
      { titulo: t.semana, ancho: 147 },
      { titulo: t.dias, ancho: 60 },
      { titulo: t.kcal, ancho: 60 },
      { titulo: t.proteinas, ancho: 75 },
      { titulo: t.carbohidratos, ancho: 100 },
      { titulo: t.grasas, ancho: UTIL - 442 },
    ];
    const macros = (m: typeof metaPromedio) =>
      m ? [n(m.kcal), `${n(m.proteinasG)} ${t.gramos}`, `${n(m.carbohidratosG)} ${t.gramos}`, `${n(m.grasasG)} ${t.gramos}`] : ["—", "—", "—", "—"];
    fila(hoja, p, columnas, columnas.map((c) => c.titulo), { encabezado: true });
    for (const s of semanas) {
      fila(hoja, p, columnas, [`${fechaCorta(s.desde)} – ${fechaCorta(s.hasta)}`, t.deDias(s.diasConRegistro, s.diasDelRango), ...macros(s.promedio)]);
    }
    fila(hoja, p, columnas, [t.rangoCompleto, t.deDias(promedio.diasConRegistro, promedio.diasDelRango), ...macros(promedio)], { negrita: true });
    if (metaPromedio) fila(hoja, p, columnas, [t.metaPromedio, "", ...macros(metaPromedio)], { tenue: true });
    hoja.y += 4;
    hoja.parrafo(t.semanasIncompletas, p.tenue, { tamanio: CHICA, despues: 14 });
  }

  // Peso a la izquierda y totales de entrenamiento a la derecha (mockup 8). La derecha va primero:
  // si el peso no entra y abre otra página, sigue desde ahí.
  const media = (UTIL - 14) / 2;
  const derecha = MARGEN + media + 14;
  hoja.espacio(150);
  const arriba = hoja.y;
  const paginaInicial = hoja.pagina;
  let abajoDerecha = arriba;

  if (totalesEntreno) {
    titulo(hoja, p, t.entrenamientos, derecha);
    const columnas = [{ titulo: "", ancho: media - 100 }, { titulo: "", ancho: 100 }];
    const x = { x: derecha };
    fila(hoja, p, columnas, [t.sesiones, n(totalesEntreno.sesiones)], x);
    fila(hoja, p, columnas, [t.tiempoTotal, duracionDeInforme(totalesEntreno.duracionS)], x);
    fila(hoja, p, columnas, [t.volumenTotal, `${n(totalesEntreno.volumenKg)} ${t.kg}`], x);
    fila(hoja, p, columnas, [t.diasEntrenados, t.deDias(totalesEntreno.diasEntrenados, totalesEntreno.diasDelRango)], x);
    hoja.y += 4;
    hoja.parrafo(t.detalleAlFinal, p.tenue, { tamanio: CHICA, x: derecha, ancho: media });
    abajoDerecha = hoja.y;
    hoja.y = arriba;
  }

  if (peso.length > 0) {
    titulo(hoja, p, t.peso);
    hoja.parrafo(t.pesoAlEntrenar, p.tenue, { despues: 6, ancho: media });
    const columnas = [{ titulo: t.fecha, ancho: media - 80 }, { titulo: t.kg, ancho: 80 }];
    fila(hoja, p, columnas, columnas.map((c) => c.titulo), { encabezado: true });
    for (const registro of peso) fila(hoja, p, columnas, [fechaCorta(registro.fecha), n(registro.kg)]);
    if (variacionPeso) {
      hoja.y += 6;
      const kg = variacionPeso.kg > 0 ? `+${n(variacionPeso.kg)}` : n(variacionPeso.kg);
      hoja.parrafo(t.variacion(kg, variacionPeso.dias), p.texto, { ancho: media });
    }
  }
  if (hoja.pagina === paginaInicial) hoja.y = Math.max(hoja.y, abajoDerecha);
}

function encabezadoDeDia(hoja: Hoja, p: Paleta, izquierda: string, derecha: string, apagado: boolean, alto: number) {
  hoja.y += 8;
  hoja.espacio(alto);
  hoja.regla(hoja.y, MARGEN, UTIL, p.acento, 1.5);
  hoja.y += 6;
  hoja.poner(izquierda, MARGEN, hoja.y, CUERPO, p.texto, hoja.negrita);
  hoja.ponerDerecha(derecha, ANCHO - MARGEN, hoja.y, CUERPO, apagado ? p.tenue : p.texto, apagado ? hoja.normal : hoja.negrita);
  hoja.y += 14;
}

const FOTO_ANCHO = 82;
const FOTO_ALTO = 62;

function comidas(hoja: Hoja, p: Paleta, dias: DiaDeInforme[], fotos: Map<string, PDFImage>) {
  if (!dias.some((d) => d.comidas.length > 0 || d.aguaMl > 0 || d.fotos.length > 0)) return;
  hoja.nueva();
  titulo(hoja, p, t.comidas);
  const numericas = [t.gramos, t.kcal, t.p, t.c, t.g];
  const columnas: Columna[] = [{ titulo: "", ancho: UTIL - 5 * 46 }, ...numericas.map((nombre) => ({ titulo: nombre, ancho: 46 }))];

  for (const dia of dias) {
    const { meta, total } = dia;
    const hayComidas = dia.comidas.length > 0;
    const tipo = hayComidas && meta && meta.tipoDia !== "todos" ? ` · ${dia.huboEntreno ? t.diaDeEntreno : t.diaDeDescanso}` : "";
    const derecha = !hayComidas ? t.sinComidas : meta ? t.totalContraMeta(n(total.kcal), n(meta.kcal)) : t.total(n(total.kcal));
    // El encabezado no queda solo al pie de la página.
    encabezadoDeDia(hoja, p, `${fechaDeDiaDeInforme(dia.fecha)}${tipo}`, derecha, !hayComidas, hayComidas ? 80 : 26);

    const datos: string[] = [];
    if (hayComidas) {
      datos.push(
        t.macro(t.p, n(total.proteinasG), meta ? n(meta.proteinasG) : null),
        t.macro(t.c, n(total.carbohidratosG), meta ? n(meta.carbohidratosG) : null),
        t.macro(t.g, n(total.grasasG), meta ? n(meta.grasasG) : null),
      );
    }
    if (dia.aguaMl > 0) datos.push(t.agua(n(dia.aguaMl), meta?.aguaMl ? n(meta.aguaMl) : null));
    if (datos.length) hoja.parrafo(datos.join(" · "), p.tenue);

    for (const [i, comida] of dia.comidas.entries()) {
      hoja.espacio(36);
      // Las columnas se nombran una vez por día; después cada comida solo lleva su momento.
      fila(hoja, p, columnas, [comida.momentoNombre ?? etiquetas.momentoComida[comida.momento], ...(i === 0 ? numericas : [])], { encabezado: true });
      for (const item of comida.items) {
        fila(hoja, p, columnas, [
          item.nombre,
          item.gramos === null ? "—" : n(item.gramos),
          n(item.kcal),
          n(item.proteinasG),
          n(item.carbohidratosG),
          n(item.grasasG),
        ]);
      }
    }

    const delDia = dia.fotos.flatMap((ruta) => fotos.get(ruta) ?? []);
    if (delDia.length === 0) continue;
    hoja.y += 6;
    let x = MARGEN;
    hoja.espacio(FOTO_ALTO);
    for (const imagen of delDia) {
      if (x + FOTO_ANCHO > ANCHO - MARGEN) {
        x = MARGEN;
        hoja.y += FOTO_ALTO + 6;
        hoja.espacio(FOTO_ALTO);
      }
      const escala = Math.min(FOTO_ANCHO / imagen.width, FOTO_ALTO / imagen.height);
      const ancho = imagen.width * escala;
      const alto = imagen.height * escala;
      hoja.pagina.drawImage(imagen, { x, y: ALTO - hoja.y - alto, width: ancho, height: alto });
      x += FOTO_ANCHO + 6;
    }
    hoja.y += FOTO_ALTO;
  }
}

function entrenamientos(hoja: Hoja, p: Paleta, sesiones: ContenidoInforme["entrenamientos"]) {
  if (sesiones.length === 0) return;
  hoja.nueva();
  titulo(hoja, p, t.entrenamientos);
  const columnas: Columna[] = [
    { titulo: t.ejercicio, ancho: UTIL - 210 },
    { titulo: t.series, ancho: 60 },
    { titulo: t.mejorSerie, ancho: 150 },
  ];
  for (const sesion of sesiones) {
    const resumenSesion = [
      sesion.duracionS === null ? null : duracionDeInforme(sesion.duracionS),
      sesion.volumenKg > 0 ? `${n(sesion.volumenKg)} ${t.kg}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    // La sesión entera en una página, salvo que sea muy larga.
    const alto = Math.min(48 + sesion.ejercicios.length * 18, 300);
    encabezadoDeDia(hoja, p, `${fechaDeDiaDeInforme(sesion.fecha)} · ${sesion.titulo}`, resumenSesion, false, alto);
    // Una sesión sin series efectivas queda solo con su encabezado.
    if (sesion.ejercicios.length === 0) continue;
    fila(hoja, p, columnas, columnas.map((c) => c.titulo), { encabezado: true });
    for (const ejercicio of sesion.ejercicios) {
      fila(hoja, p, columnas, [ejercicio.nombre, n(ejercicio.series), serieDeInforme(ejercicio.mejor)]);
    }
  }
  hoja.y += 10;
  hoja.parrafo(t.sinCalentamiento, p.tenue, { tamanio: CHICA });
}

export async function armarPdf(
  datos: DatosInforme,
  contenido: ContenidoInforme,
  bajarFoto: (ruta: string) => Promise<Uint8Array | null>,
  generado: Date,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const desde = fechaCompleta(datos.desde);
  const hasta = fechaCompleta(datos.hasta);
  doc.setTitle(t.tituloArchivo(desde, hasta));
  doc.setProducer(datos.cadena);
  doc.setCreator(datos.cadena);
  doc.setCreationDate(generado);
  doc.setModificationDate(generado);

  // De a pocas, para no tener 60 descargas a la vez. El JPEG se incrusta sin recodificar. Van de la
  // más reciente a la más vieja hasta llenar el presupuesto de bytes.
  const fotos = new Map<string, PDFImage>();
  const rutas = contenido.dias.flatMap((d) => d.fotos);
  let bytesUsados = 0;
  let sinLugar = 0;
  for (let i = 0; i < rutas.length && sinLugar === 0; i += 6) {
    const tanda = rutas.slice(i, i + 6);
    const bajadas = await Promise.all(tanda.map(bajarFoto));
    for (const [j, bytes] of bajadas.entries()) {
      if (!bytes) continue;
      if (bytesUsados + bytes.byteLength > MAX_BYTES_DE_FOTOS_DE_INFORME) {
        sinLugar = rutas.length - (i + j);
        break;
      }
      bytesUsados += bytes.byteLength;
      try {
        fotos.set(tanda[j] ?? "", await doc.embedJpg(bytes));
      } catch (causa) {
        console.error("generar-informe: foto ilegible", causa);
      }
    }
  }

  const hoja = new Hoja(doc, await doc.embedFont(StandardFonts.Helvetica), await doc.embedFont(StandardFonts.HelveticaBold));
  const p = paleta(datos.color);
  portada(hoja, p, datos, contenido, { incluidas: fotos.size, afuera: contenido.fotosOmitidas + sinLugar }, generado);
  resumen(hoja, p, contenido);
  comidas(hoja, p, contenido.dias, fotos);
  entrenamientos(hoja, p, contenido.entrenamientos);

  const pie = `${datos.nombre} · ${datos.cadena} · ${desde} – ${hasta}`;
  const paginas = doc.getPages();
  paginas.forEach((pagina, i) => {
    hoja.pagina = pagina;
    const y = ALTO - 34;
    hoja.regla(y, MARGEN, UTIL, p.borde);
    const numero = t.pagina(i + 1, paginas.length);
    // Un nombre muy largo se corta para no pisar el número de página.
    hoja.poner(hoja.lineas(pie, UTIL - 80, 7.5)[0] ?? "", MARGEN, y + 6, 7.5, p.tenue);
    hoja.ponerDerecha(numero, ANCHO - MARGEN, y + 6, 7.5, p.tenue);
  });
  return doc.save();
}
