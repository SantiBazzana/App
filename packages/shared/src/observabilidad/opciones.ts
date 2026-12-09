import { filtrarEvento, filtrarMigaja, type EventoObservable, type MigajaObservable } from "./privacidad";

/**
 * C-26 (D5): opciones de Sentry para la app y el panel. Puro (sin importar Sentry) para poder probarlo.
 * Sin DSN devuelve null y la app no inicializa nada.
 */
export function opcionesObservabilidad(datos: {
  dsn: string | undefined;
  entorno: string | undefined;
  version: string;
  cadena: string;
}) {
  const dsn = datos.dsn?.trim();
  if (!dsn) return null;
  return {
    dsn,
    environment: datos.entorno?.trim() || "production",
    release: `${datos.cadena}@${datos.version}`,
    sendDefaultPii: false,
    // Sin grabación de pantalla: mostraría comidas y datos de salud.
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    tracesSampleRate: 0.1,
    initialScope: { tags: { cadena: datos.cadena } },
    beforeSend: <E extends EventoObservable>(evento: E): E => filtrarEvento(evento),
    beforeBreadcrumb: <M extends MigajaObservable>(migaja: M): M | null => filtrarMigaja(migaja),
  };
}
