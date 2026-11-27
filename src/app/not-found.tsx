import Link from "next/link";

import { StatusScreen } from "@/components/brand/status-screen";

export default function NotFound() {
  return (
    <StatusScreen
      standalone
      title="Esta página no existe"
      visual={<p className="display text-brand text-7xl font-semibold tabular">404</p>}
      actions={
        <Link href="/" className="btn-primary">
          Volver al inicio
        </Link>
      }
    >
      <p>Puede que el enlace esté mal escrito o que la página ya no esté disponible.</p>
    </StatusScreen>
  );
}
