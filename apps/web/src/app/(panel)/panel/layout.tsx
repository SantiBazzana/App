import "./panel.css";

/** Todo el panel del gimnasio (C-35) va bajo `.pan`, con sus estilos de tokens. */
export default function LayoutPanel({ children }: LayoutProps<"/panel">) {
  return <div className="pan">{children}</div>;
}
