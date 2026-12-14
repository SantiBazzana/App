/**
 * C-26 (D5, spec observabilidad-de-errores): lo que la app y el panel mandan a Sentry. Lista blanca:
 * la persona va solo con su id; sin cuerpos de pedidos, encabezados, cookies ni parámetros de URL
 * (ahí viajan las comidas, las metas y los emails); sin `extra` ni contextos que no sean técnicos.
 * Los tipos son estructurales para no atar el paquete compartido a la librería de Sentry.
 */

export interface MigajaObservable {
  category?: string;
  message?: string;
  data?: { [clave: string]: unknown };
}

// Sin firmas de índice: así los tipos de Sentry (interfaces cerradas) se pueden pasar tal cual.
export interface EventoObservable {
  message?: string;
  user?: { id?: string | number };
  request?: { url?: string; method?: string };
  extra?: unknown;
  contexts?: { [clave: string]: unknown };
  breadcrumbs?: MigajaObservable[];
  exception?: { values?: Array<{ value?: string }> };
}

const CONTEXTOS_TECNICOS = new Set(["os", "device", "app", "runtime", "browser", "trace", "react_native_context", "culture"]);
const CATEGORIAS_HTTP = new Set(["fetch", "xhr", "http"]);
// Lo que la persona escribe en un campo (por ejemplo, el nombre de un alimento) no sale nunca.
const CATEGORIAS_DESCARTADAS = new Set(["ui.input"]);
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

function taparEmails(texto: string): string {
  return texto.replace(EMAIL, "[email]");
}

function sinParametros(url: string): string {
  const corte = url.search(/[?#]/);
  // C-52 y C-31: el token de los enlaces del tutor y compartidos va en la ruta y alcanza para usarlos.
  return (corte === -1 ? url : url.slice(0, corte))
    .replace(/(\/autorizar\/(?:revocar\/)?)(?!revocar(?:\/|$))[^/]+/, "$1[token]")
    .replace(/(\/compartido\/)[^/]+/, "$1[token]");
}

export function filtrarMigaja<M extends MigajaObservable>(migaja: M): M | null {
  if (migaja.category && CATEGORIAS_DESCARTADAS.has(migaja.category)) return null;
  const { data, message, ...resto } = migaja;
  const filtrada: MigajaObservable & Record<string, unknown> = { ...resto };
  if (typeof message === "string") filtrada.message = taparEmails(message);
  if (data && migaja.category && CATEGORIAS_HTTP.has(migaja.category)) {
    const datos: Record<string, unknown> = {};
    if (typeof data.url === "string") datos.url = sinParametros(data.url);
    if (typeof data.method === "string") datos.method = data.method;
    if (typeof data.status_code === "number") datos.status_code = data.status_code;
    filtrada.data = datos;
  }
  return filtrada as M;
}

export function filtrarEvento<E extends EventoObservable>(evento: E): E {
  const { user, request, contexts, breadcrumbs, exception, message, ...resto } = evento;
  const filtrado: EventoObservable & Record<string, unknown> = { ...resto };
  // `extra` lo completa el código a mano y puede traer cualquier cosa: no se manda nunca.
  delete filtrado.extra;

  if (user?.id !== undefined) filtrado.user = { id: user.id };
  if (request) {
    const pedido: { url?: string; method?: string } = {};
    if (typeof request.url === "string") pedido.url = sinParametros(request.url);
    if (typeof request.method === "string") pedido.method = request.method;
    filtrado.request = pedido;
  }
  if (contexts) {
    filtrado.contexts = Object.fromEntries(Object.entries(contexts).filter(([clave]) => CONTEXTOS_TECNICOS.has(clave)));
  }
  if (breadcrumbs) {
    filtrado.breadcrumbs = breadcrumbs.map(filtrarMigaja).filter((m): m is MigajaObservable => m !== null);
  }
  if (exception) {
    filtrado.exception = {
      ...exception,
      values: exception.values?.map((v) => (typeof v.value === "string" ? { ...v, value: taparEmails(v.value) } : v)),
    };
  }
  if (typeof message === "string") filtrado.message = taparEmails(message);
  return filtrado as E;
}
