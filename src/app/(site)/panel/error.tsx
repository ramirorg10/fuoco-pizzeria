"use client";

export default function PanelError({ reset }: { error: Error; reset: () => void }) {
  return (
    <section role="alert" className="card mx-auto max-w-md space-y-3 p-6 text-center">
      <h2 className="text-lg font-semibold">No pudimos cargar el panel</h2>
      <p className="text-sm text-muted">Puede ser un corte de conexión con la base de datos. Probá de nuevo.</p>
      <button type="button" className="btn-primary" onClick={reset}>
        Reintentar
      </button>
    </section>
  );
}
