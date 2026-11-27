"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section role="alert" className="mx-auto max-w-md space-y-4 py-16 text-center">
      <h1 className="text-xl font-semibold">Algo ha fallado</h1>
      <p className="text-muted">No es culpa tuya. Vuelve a intentarlo en unos segundos.</p>
      <button type="button" onClick={reset} className="btn-primary">
        Reintentar
      </button>
    </section>
  );
}
