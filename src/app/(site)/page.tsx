import Link from "next/link";

import { LogoMark } from "@/components/brand/logo";
import {
  ArrowRightIcon,
  BellIcon,
  BoltIcon,
  BoxIcon,
  PizzaIcon,
  QrIcon,
  ReceiptIcon,
  TableIcon,
} from "@/components/icons";
import { ProductArt } from "@/components/table/product-art";
import { getOptionalEnv } from "@/lib/env";
import { SITE } from "@/lib/site";

const STEPS = [
  {
    Icon: QrIcon,
    title: "Escaneá el QR",
    text: "Cada mesa tiene su código. Sin apps, sin registro, sin esperar la carta.",
    className: "sm:col-span-2 lg:col-span-2 lg:row-span-2",
    featured: true,
  },
  {
    Icon: PizzaIcon,
    title: "Pedí cuando quieras",
    text: "Pizzas y bebidas al instante. Si algo se agota, lo ves al momento.",
    className: "lg:col-span-2",
  },
  {
    Icon: BellIcon,
    title: "Llamá al mozo",
    text: "Un toque y le llega el aviso al salón en tiempo real.",
    className: "",
  },
  {
    Icon: ReceiptIcon,
    title: "Pedí la cuenta",
    text: "El total de la mesa siempre a la vista, y la cuenta sin levantar la mano.",
    className: "",
  },
];

const STAFF_FEATURES = [
  {
    Icon: TableIcon,
    title: "Salón en vivo",
    text: "Mesas libres, ocupadas, llamando o pidiendo la cuenta, con avisos destacados y pedidos de cocina a la mesa.",
  },
  {
    Icon: BoxIcon,
    title: "Stock que se cuida solo",
    text: "Cada pedido descuenta unidades. El cliente no ve cuántas quedan: solo «Sin stock» cuando se agota.",
  },
  {
    Icon: QrIcon,
    title: "QR listos para imprimir",
    text: "Un código por mesa, con el logo. Si uno se filtra, lo regenerás y el anterior deja de funcionar.",
  },
];

function demoTableHref() {
  const token = getOptionalEnv().DEMO_TABLE_TOKEN;
  return token ? `/mesa/${token}` : null;
}

export default function HomePage() {
  const demo = demoTableHref();

  return (
    <div className="space-y-24 pb-6 sm:space-y-28">
      {/* ------------------------------------------------------------ Hero */}
      <section className="relative isolate grid items-center gap-12 pt-4 lg:grid-cols-[1.1fr_0.9fr] lg:pt-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-[28rem] w-full max-w-[60rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,var(--grain),transparent)] blur-2xl"
        />
        <div className="text-center motion-safe:animate-rise lg:text-left">
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/70 px-3 py-1 text-xs font-semibold text-muted shadow-soft">
            <span className="h-1.5 w-1.5 rounded-full bg-basil" aria-hidden="true" />
            {SITE.tagline}
          </p>
          <h1 className="display mt-5 text-[2.6rem] font-semibold sm:text-6xl lg:text-7xl">
            Pedí desde la mesa. <span className="text-brand">Sin esperas.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted lg:mx-0">{SITE.description}</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
            {demo && (
              <Link href={demo} className="btn-primary group min-h-12 px-6 text-base">
                Probar como cliente · Mesa 1
                <ArrowRightIcon className="h-4 w-4 transition-transform motion-safe:group-hover:translate-x-0.5" />
              </Link>
            )}
            <Link href="/login" className="btn-secondary min-h-12 px-6 text-base">
              Panel del personal
            </Link>
          </div>
          <dl className="mx-auto mt-10 grid max-w-md grid-cols-3 gap-4 text-center lg:mx-0 lg:text-left">
            {[
              { value: "0", label: "apps para instalar" },
              { value: "1", label: "toque para llamar" },
              { value: "En vivo", label: "salón y cocina" },
            ].map((stat) => (
              <div key={stat.label} className="flex flex-col-reverse">
                <dt className="mt-1 text-xs text-muted">{stat.label}</dt>
                <dd className="display tabular text-2xl font-semibold sm:text-3xl">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <PhoneMockup />
      </section>

      {/* ------------------------------------------------------------ Cómo funciona */}
      <section aria-labelledby="how" className="space-y-8">
        <div className="text-center">
          <p className="eyebrow">Para el cliente</p>
          <h2 id="how" className="display mt-2 text-4xl font-semibold sm:text-5xl">
            Cómo funciona
          </h2>
        </div>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <li
              key={step.title}
              className={`card card-hover relative flex flex-col overflow-hidden p-6 ${step.className} ${
                step.featured ? "bg-brand border-transparent text-white" : ""
              }`}
            >
              {step.featured && (
                <LogoMark
                  tone="current"
                  decorative
                  className="pointer-events-none absolute -right-8 -bottom-10 h-56 w-56 text-white/12"
                />
              )}
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                  step.featured ? "bg-white/18 text-white ring-1 ring-white/25" : "bg-accent-soft text-accent-ink"
                }`}
              >
                <step.Icon className="h-5 w-5" />
              </span>
              <h3 className={`mt-auto pt-6 font-semibold ${step.featured ? "display text-3xl" : "text-lg"}`}>
                <span className={`tabular mr-1 ${step.featured ? "text-white" : "text-muted"}`}>{index + 1}.</span>
                {step.title}
              </h3>
              <p className={`mt-1.5 text-sm ${step.featured ? "max-w-xs text-base text-white" : "text-muted"}`}>{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ------------------------------------------------------------ Personal */}
      <section aria-labelledby="staff" className="card relative overflow-hidden p-6 sm:p-10">
        <div className="space-y-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="eyebrow">Para el personal</p>
              <h2 id="staff" className="display mt-2 text-3xl font-semibold sm:text-4xl">
                Todo el salón en una pantalla
              </h2>
              <p className="mt-3 max-w-xl text-muted">
                Mozos y administración trabajan sobre los mismos datos, actualizados en tiempo real.
              </p>
            </div>
            <Link href="/login" className="btn-primary self-start lg:self-auto">
              Entrar al panel
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>
          <ul className="grid gap-3 md:grid-cols-3">
            {STAFF_FEATURES.map((feature) => (
              <li key={feature.title} className="rounded-2xl border border-border bg-surface-2/60 p-5">
                <feature.Icon className="h-6 w-6 text-accent" />
                <h3 className="mt-3 font-semibold">{feature.title}</h3>
                <p className="mt-1 text-sm text-muted">{feature.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

/** Maqueta de celular en HTML/CSS con la carta de una mesa (decorativa). */
function PhoneMockup() {
  const items = [
    { name: "Muzzarella", detail: "Tomate, muzza y orégano", price: "$ 12.000", category: "pizza" as const, qty: 2 },
    { name: "Fugazzeta", detail: "Cebolla y mucho queso", price: "$ 15.500", category: "pizza" as const, qty: 0 },
    { name: "Limonada", detail: "Menta y jengibre", price: "$ 4.500", category: "bebida" as const, qty: 0 },
  ];

  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-[19rem] select-none motion-safe:animate-rise">
      <div className="absolute inset-x-6 -bottom-6 h-16 rounded-full bg-accent/30 blur-3xl" />
      <div className="relative rounded-[2.75rem] border border-border-strong bg-[#1f1916] p-2.5 dark:bg-black shadow-lift">
        <div className="relative overflow-hidden rounded-[2.2rem] bg-background">
          <div className="absolute top-2 left-1/2 z-10 h-5 w-24 -translate-x-1/2 rounded-full bg-[#1f1916] dark:bg-black" />
          <div className="flex items-center justify-between border-b border-border bg-surface/80 px-4 pt-10 pb-3">
            <span className="flex items-center gap-2">
              <LogoMark decorative className="h-6 w-6" />
              <span className="display text-lg font-semibold">Mesa 1</span>
            </span>
            <span className="chip bg-basil-soft text-basil">Abierta</span>
          </div>
          <div className="px-3 pt-3">
            <div className="grid grid-cols-3 rounded-xl bg-surface-2 p-1 text-[11px] font-semibold">
              <span className="rounded-lg bg-surface py-1.5 text-center shadow-soft">Pizzas</span>
              <span className="py-1.5 text-center text-muted">Bebidas</span>
              <span className="py-1.5 text-center text-muted">Mi mesa</span>
            </div>
          </div>
          <ul className="space-y-2.5 p-3">
            {items.map((item) => (
              <li key={item.name} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-2.5">
                <ProductArt category={item.category} className="h-12 w-12 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <p className="display truncate text-[15px] font-semibold">{item.name}</p>
                  <p className="truncate text-[11px] text-muted">{item.detail}</p>
                  <p className="tabular mt-0.5 text-[13px] font-bold">{item.price}</p>
                </div>
                {item.qty > 0 ? (
                  <span className="flex items-center gap-1.5 rounded-full border border-border px-1.5 py-1 text-xs font-bold">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-surface-2">−</span>
                    {item.qty}
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-accent-contrast">+</span>
                  </span>
                ) : (
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-accent-contrast">+</span>
                )}
              </li>
            ))}
          </ul>
          <div className="px-3 pb-4">
            <div className="bg-brand flex items-center justify-between rounded-2xl px-4 py-3 text-xs font-semibold text-white shadow-glow">
              <span className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/25 text-[11px]">2</span>
                Ver pedido
              </span>
              <span className="tabular">$ 24.000</span>
            </div>
          </div>
        </div>
      </div>
      <div className="absolute top-1/3 -left-16 hidden items-center gap-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs font-semibold shadow-lift xl:flex">
        <BoltIcon className="h-4 w-4 text-ember" />
        Pedido enviado a cocina
      </div>
      <div className="absolute -right-14 bottom-36 hidden items-center gap-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs font-semibold shadow-lift xl:flex">
        <BellIcon className="h-4 w-4 text-amber" />
        Mesa 4 llama al mozo
      </div>
    </div>
  );
}
