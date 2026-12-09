import { SiteFooter, SiteHeader } from "@/components/ig-ui";
import { ThemeToggle } from "@/components/theme-toggle";

/* Support lives outside /settings, so it gets no rail — but it is still the
   same product, and it wears the same 64px wordmark bar and footer as every
   other screen rather than a page-local bar with a second theme toggle.

   The thread screen below is a chat: it sizes itself to the viewport under
   the header (100dvh - 4rem), so the composer stays where the thumb expects
   it and the footer follows the conversation rather than squeezing it. */
export default function SupportGroupLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader themeControl={<ThemeToggle />} />
      <main className="flex flex-1 flex-col">{children}</main>
      <SiteFooter />
    </div>
  );
}
