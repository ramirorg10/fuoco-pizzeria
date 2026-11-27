import Link from "next/link";

export default function NotFound() {
  return (
    <section className="mx-auto max-w-md space-y-4 py-16 text-center">
      <p className="font-serif text-6xl font-semibold text-accent">404</p>
      <h1 className="text-xl font-semibold">Esta página no existe</h1>
      <Link href="/" className="btn-primary">
        Volver al inicio
      </Link>
    </section>
  );
}
