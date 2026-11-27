import { Logo } from "./logo";

type Props = {
  title: string;
  children?: React.ReactNode;
  /** Ícono o número grande sobre el título. */
  visual?: React.ReactNode;
  actions?: React.ReactNode;
  /** Pantallas fuera del layout del sitio (404, error global, QR inválido): pintan su propio <main>. */
  standalone?: boolean;
  role?: "alert";
  /** Nivel del título: 2 cuando la pantalla vive dentro de otra que ya tiene <h1>. */
  headingLevel?: 1 | 2;
  /** Clases del contenedor cuando no es `standalone`. */
  className?: string;
};

/** Tarjeta centrada con el logo: login, sin acceso, 404, errores y QR inválido. */
export function StatusScreen({ title, children, visual, actions, standalone = false, role, headingLevel = 1, className = "py-6 sm:py-12" }: Props) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  const card = (
    <section role={role} className="card w-full max-w-md p-7 text-center motion-safe:animate-rise sm:p-9">
      <Logo className="mx-auto" markClassName="h-9 w-9" wordClassName="text-[1.75rem]" />
      {visual && <div className="mt-7 flex justify-center">{visual}</div>}
      <Heading className="display mt-6 text-2xl font-semibold sm:text-[1.7rem]">{title}</Heading>
      {children && <div className="mt-2 text-muted">{children}</div>}
      {actions && <div className="mt-7 flex flex-wrap justify-center gap-3">{actions}</div>}
    </section>
  );

  if (!standalone) return <div className={`flex justify-center ${className}`}>{card}</div>;
  return (
    <main id="contenido" className="bg-warm flex flex-1 items-center justify-center px-4 py-16">
      {card}
    </main>
  );
}

/** Círculo suave con un ícono, para acompañar a StatusScreen. */
export function StatusIcon({ children, tone = "accent" }: { children: React.ReactNode; tone?: "accent" | "amber" }) {
  const styles = tone === "accent" ? "bg-accent-soft text-accent-ink" : "bg-amber-soft text-amber";
  return (
    <span className={`flex h-16 w-16 items-center justify-center rounded-2xl ${styles} ring-8 ring-surface-2/60`}>{children}</span>
  );
}
