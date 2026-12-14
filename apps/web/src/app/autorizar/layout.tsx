import type { Metadata } from "next";

/** El token va en la URL: no se indexa ni viaja como referente a otros sitios. */
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function LayoutDelTutor({ children }: LayoutProps<"/autorizar">) {
  return (
    <main className="acceso">
      {children}
    </main>
  );
}
