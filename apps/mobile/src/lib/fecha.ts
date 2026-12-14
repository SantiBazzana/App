/**
 * Fecha tipeada como DD/MM/AAAA → ISO (AAAA-MM-DD). Devuelve null si no es una fecha real.
 * La validación de rango (no futura, desde 1900) la hace crearRegistroSchema de @app/shared.
 */
export function fechaTipeadaAIso(texto: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto.trim());
  if (!m) return null;
  const [, dd, mm, aaaa] = m as unknown as [string, string, string, string];
  const fecha = new Date(Date.UTC(Number(aaaa), Number(mm) - 1, Number(dd)));
  const real =
    fecha.getUTCFullYear() === Number(aaaa) && fecha.getUTCMonth() === Number(mm) - 1 && fecha.getUTCDate() === Number(dd);
  return real ? `${aaaa}-${mm}-${dd}` : null;
}

/** Agrega las barras mientras se escribe: "15011996" → "15/01/1996". */
export function enmascararFecha(texto: string): string {
  const digitos = texto.replace(/\D/g, "").slice(0, 8);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 4) return `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
  return `${digitos.slice(0, 2)}/${digitos.slice(2, 4)}/${digitos.slice(4)}`;
}

/** Hoy en la zona horaria del teléfono, como AAAA-MM-DD. */
export function hoyIso(ahora: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${ahora.getFullYear()}-${p(ahora.getMonth() + 1)}-${p(ahora.getDate())}`;
}

/** Fecha y hora ISO → "1/12/2026" en la zona horaria del teléfono. */
export function fechaCorta(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

/** Fecha y hora ISO → "jue 17/12, 14:30" en la zona horaria del teléfono (vencimientos, C-52). */
export function fechaYHora(iso: string): string {
  const d = new Date(iso);
  const dia = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"][d.getDay()];
  return `${dia} ${d.getDate()}/${d.getMonth() + 1}, ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

const LARGA = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long" });

/** Fecha del teléfono → "Domingo, 6 de diciembre" (Inicio y Nutrición). */
export function fechaLarga(fecha: Date = new Date()): string {
  const texto = LARGA.format(fecha);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** AAAA-MM-DD → fecha local a las 12 (lejos de los cambios de horario). */
export function fechaDeIso(iso: string): Date {
  const [a, m, d] = iso.split("-").map(Number) as [number, number, number];
  return new Date(a, m - 1, d, 12);
}

/** Suma (o resta) días a una fecha AAAA-MM-DD. */
export function sumarDias(iso: string, dias: number): string {
  const f = fechaDeIso(iso);
  f.setDate(f.getDate() + dias);
  return hoyIso(f);
}

/** Fecha, o fecha y hora ISO → "21/12" en la zona horaria del teléfono. */
export function diaMes(iso: string): string {
  const d = iso.length === 10 ? fechaDeIso(iso) : new Date(iso);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

/** Fecha y hora ISO → "lun 21/12". */
export function diaSemanaYMes(iso: string): string {
  return `${fechaYHora(iso).split(" ")[0]} ${diaMes(iso)}`;
}
