export default function Loading() {
  return (
    <div role="status" aria-label="Cargando" className="space-y-8">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="card flex items-center gap-3 p-4">
            <div className="skeleton h-11 w-11 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-3 w-3/4 rounded-md" />
              <div className="skeleton h-6 w-1/2 rounded-md" />
            </div>
          </div>
        ))}
      </div>
      <div className="skeleton h-7 w-48 rounded-lg" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="skeleton h-36" />
        ))}
      </div>
    </div>
  );
}
