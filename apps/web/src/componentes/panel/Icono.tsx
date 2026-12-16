import type { IdSeccion } from "@/lib/panel/secciones";

/** Íconos de trazo del panel (mockup de C-35). Siempre decorativos: el texto va al lado. */
type Extra =
  | "menu" | "cerrar" | "abajo" | "flecha" | "salir" | "tilde" | "candado" | "pausa" | "ubicacion"
  | "lupa" | "mas" | "subir" | "mail" | "enlace" | "copiar" | "qr" | "descargar" | "regenerar" | "reenviar" | "lapiz" | "izq" | "der"
  | "alerta" | "papelera" | "listo" | "imprimir" | "maquina" | "camara" | "arriba" | "asignar" | "info"
  | "ojoNo" | "globo";

const TRAZOS: Record<IdSeccion | Extra, string[]> = {
  nutricion: ["M5 19c0-9 5-14 15-14 0 10-5 14-12 14", "M5 21c1-5 4-8 9-10"],
  inicio: ["M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"],
  socios: ["M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5", "M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.8 3 2.6 3.5 5.2", "M12.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0"],
  equipo: ["M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z", "M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"],
  sedes: ["M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z", "M14.5 9.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0"],
  ubicacion: ["M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z", "M14.5 9.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0"],
  rutinas: ["M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"],
  biblioteca: ["M4 4h5v16H4zM10 4h5v16h-5zM16 5l4-1 2 15-4 1z"],
  desafios: ["M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3"],
  metricas: ["M4 20V10M10 20V4M16 20v-7M22 20H2"],
  avisos: ["M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"],
  marca: ["M12 21a9 9 0 1 1 9-9 3 3 0 0 1-3 3h-2a3 3 0 0 0 0 6z", "M8 10h.01M12 7.5h.01M16 10h.01"],
  menu: ["M4 6h16M4 12h16M4 18h16"],
  cerrar: ["M6 6l12 12M18 6 6 18"],
  abajo: ["m6 9 6 6 6-6"],
  arriba: ["m6 15 6-6 6 6"],
  asignar: ["M2.5 20c.8-3.6 3.4-5.5 6.5-5.5 1.5 0 2.9.4 4 1.3M18 14v6M15 17h6", "M12.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0"],
  info: ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z", "M12 11v6M12 7.5h.01"],
  flecha: ["m9 6 6 6-6 6"],
  salir: ["M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"],
  tilde: ["m5 12 5 5 9-10"],
  candado: ["M6 11h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z", "M8 11V7a4 4 0 0 1 8 0v4"],
  // C-37 (mockup de Marca)
  alerta: ["M12 3 22 21H2z", "M12 10v5M12 18h.01"],
  papelera: ["M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"],
  listo: ["M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0", "m8 12.5 2.7 2.7L16 9.8"],
  // C-36 (mockup de Socios, Equipo y Sedes)
  lupa: ["M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0", "m20 20-3.5-3.5"],
  mas: ["M12 5v14M5 12h14"],
  subir: ["M12 16V4M7 9l5-5 5 5M4 20h16"],
  mail: ["M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z", "m3 7 9 6 9-6"],
  enlace: ["M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"],
  copiar: ["M10 8h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z", "M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"],
  qr: ["M4 3h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM15 3h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM4 14h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1z", "M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"],
  descargar: ["M12 4v12M7 11l5 5 5-5M4 20h16"],
  regenerar: ["M20 11a8 8 0 0 0-14.9-4M4 4v4h4M4 13a8 8 0 0 0 14.9 4M20 20v-4h-4"],
  reenviar: ["M22 2 11 13M22 2l-7 20-4-9-9-4z"],
  lapiz: ["M4 20h4L19 9l-4-4L4 16z"],
  izq: ["m15 6-6 6 6 6"],
  der: ["m9 6 6 6-6 6"],
  pausa: ["M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0", "M10 9v6M14 9v6"],
  imprimir: ["M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M7 14h10v6H7z"],
  maquina: ["M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"],
  ojoNo: ["M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a17 17 0 0 1-2.6 3.2M6.2 7.6C4.2 9.1 3 12 3 12s4 6 9 6c1.5 0 2.9-.5 4.1-1.2M9.9 10a3 3 0 0 0 4.1 4.1"],
  globo: ["M4 5h16v11H9l-5 4z"],
  camara: ["M4 8h3l2-3h6l2 3h3v11H4z", "M15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0"],
};

export type NombreIcono = keyof typeof TRAZOS;

export function Icono({ nombre }: { nombre: NombreIcono }) {
  return (
    <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {TRAZOS[nombre].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
