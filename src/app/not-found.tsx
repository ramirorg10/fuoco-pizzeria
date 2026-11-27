import Link from "next/link";

export default function NotFound() {
  return (
    <main id="contenido" className="mx-auto max-w-md flex-1 space-y-4 px-4 py-16 text-center">
      <p className="font-serif text-6xl font-semibold text-accent">404</p>
      <h1 className="text-xl font-semibold">Esta página no existe</h1>
      <Link href="/" className="btn-primary">
        Volver al inicio
      </Link>
    </main>
  );
}
