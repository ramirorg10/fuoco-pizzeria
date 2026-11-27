export default function TableLayout({ children }: LayoutProps<"/mesa">) {
  return (
    <main id="contenido" className="bg-warm flex w-full flex-1 flex-col">
      {children}
    </main>
  );
}
