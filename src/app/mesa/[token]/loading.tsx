export default function Loading() {
  return (
    <div className="mx-auto max-w-2xl space-y-3" role="status" aria-label="Cargando la carta">
      <div className="h-9 w-40 animate-pulse rounded bg-border" />
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="h-24 animate-pulse rounded-xl bg-border/60" />
      ))}
    </div>
  );
}
