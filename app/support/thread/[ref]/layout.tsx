/* A conversation fills the viewport with no shared header or footer. */
export default function SupportThreadLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-dvh flex-col">
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}
