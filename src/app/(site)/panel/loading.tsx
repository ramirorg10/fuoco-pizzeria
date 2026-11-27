export default function Loading() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" role="status" aria-label="Cargando">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="h-24 animate-pulse rounded-xl bg-border/60" />
      ))}
    </div>
  );
}
