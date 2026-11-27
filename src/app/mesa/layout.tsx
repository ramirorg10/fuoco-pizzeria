export default function TableLayout({ children }: LayoutProps<"/mesa">) {
  return (
    <main id="contenido" className="w-full flex-1 px-4 py-6">
      {children}
    </main>
  );
}
