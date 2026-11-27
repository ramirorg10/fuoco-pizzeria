import Link from "next/link";

import { getOptionalEnv } from "@/lib/env";
import { SITE } from "@/lib/site";

const STEPS = [
  { icon: "📱", title: "Escaneá el QR", text: "Cada mesa tiene su código. Sin apps ni registro." },
  { icon: "🍕", title: "Pedí cuando quieras", text: "Pizzas y bebidas al instante. Si algo se agota, lo ves al momento." },
  { icon: "🙋", title: "Llamá al mozo", text: "Un toque y le llega el aviso al salón en tiempo real." },
  { icon: "🧾", title: "Pedí la cuenta", text: "Ves el total de la mesa en todo momento y pedís la cuenta sin esperar." },
];

function demoTableHref() {
  const token = getOptionalEnv().DEMO_TABLE_TOKEN;
  return token ? `/mesa/${token}` : null;
}

export default function HomePage() {
  const demo = demoTableHref();

  return (
    <div className="space-y-16 py-6">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#7f1d1d] via-[#b3261e] to-[#ea580c] px-6 py-16 text-center text-white shadow-xl sm:px-12">
        <div aria-hidden="true" className="pointer-events-none absolute -top-10 -right-10 text-[12rem] opacity-15 select-none">
          🍕
        </div>
        <p className="text-sm font-semibold tracking-[0.2em] uppercase opacity-90">{SITE.tagline}</p>
        <h1 className="mt-3 font-serif text-5xl font-semibold sm:text-6xl">{SITE.name}</h1>
        <p className="mx-auto mt-4 max-w-xl text-lg opacity-95">{SITE.description}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {demo && (
            <Link href={demo} className="btn bg-white px-6 py-3 text-base text-[#7f1d1d] hover:bg-orange-50">
              Probar como cliente · Mesa 1
            </Link>
          )}
          <Link href="/login" className="btn border border-white/70 px-6 py-3 text-base text-white hover:bg-white/10">
            Panel del personal
          </Link>
        </div>
      </section>

      <section aria-labelledby="how" className="space-y-6">
        <h2 id="how" className="text-center font-serif text-3xl font-semibold">
          Cómo funciona
        </h2>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="card p-5">
              <p className="text-3xl" aria-hidden="true">
                {step.icon}
              </p>
              <h3 className="mt-3 font-semibold">
                {index + 1}. {step.title}
              </h3>
              <p className="mt-1 text-sm text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="card grid gap-6 p-6 sm:grid-cols-2 sm:p-8">
        <div>
          <h2 className="font-serif text-2xl font-semibold">Para el salón</h2>
          <p className="mt-2 text-muted">
            Los mozos ven en vivo qué mesas están ocupadas, cuáles llaman y cuáles piden la cuenta, y mueven los pedidos de
            cocina a la mesa.
          </p>
        </div>
        <div>
          <h2 className="font-serif text-2xl font-semibold">Para la administración</h2>
          <p className="mt-2 text-muted">
            Stock de cada pizza (invisible para el cliente hasta que se agota), carta, precios y mesas con sus QR listos
            para imprimir.
          </p>
        </div>
      </section>
    </div>
  );
}
