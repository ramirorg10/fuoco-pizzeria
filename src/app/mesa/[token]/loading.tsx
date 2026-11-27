export default function Loading() {
  return (
    <div role="status" aria-label="Cargando la carta" className="w-full">
      <div className="glass sticky top-0 border-b">
        <div className="mx-auto max-w-2xl space-y-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="skeleton h-9 w-9 rounded-xl" />
            <div className="skeleton h-7 w-28 rounded-lg" />
          </div>
          <div className="skeleton h-12 rounded-2xl" />
        </div>
      </div>
      <div className="mx-auto max-w-2xl space-y-3 px-4 py-5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="card flex items-center gap-4 p-3">
            <div className="skeleton h-20 w-20 shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-5 w-2/5 rounded-md" />
              <div className="skeleton h-3.5 w-4/5 rounded-md" />
              <div className="skeleton h-4 w-1/4 rounded-md" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
