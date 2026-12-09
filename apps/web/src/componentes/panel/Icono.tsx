import type { IdSeccion } from "@/lib/panel/secciones";

/** Íconos de trazo del panel (mockup de C-35). Siempre decorativos: el texto va al lado. */
const TRAZOS: Record<IdSeccion | "menu" | "cerrar" | "abajo" | "flecha" | "salir" | "tilde" | "candado" | "pausa" | "ubicacion", string[]> = {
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
  flecha: ["m9 6 6 6-6 6"],
  salir: ["M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"],
  tilde: ["m5 12 5 5 9-10"],
  candado: ["M6 11h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z", "M8 11V7a4 4 0 0 1 8 0v4"],
  pausa: ["M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0", "M10 9v6M14 9v6"],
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
