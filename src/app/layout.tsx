import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic, Inter } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { getDict } from "@/lib/i18n";
import { getUser } from "@/lib/supabase/server";
import { setLanguage } from "@/lib/actions";

const plex = IBM_Plex_Sans_Arabic({ subsets: ["arabic"], weight: ["400", "500", "600", "700"], variable: "--font-plex-arabic" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "CME Prep: CME-1A and CME-1B practice",
  description: "Bilingual question bank, timed mock exams and progress tracking for the Saudi CMA CME-1A and CME-1B exams.",
};
export const viewport: Viewport = { themeColor: "#0d6b4c" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, t } = await getDict();
  const { supabase, user } = await getUser();
  let isAdmin = false;
  if (user) {
    const { data } = await supabase.from("profiles").select("is_admin").eq("id", user.id).maybeSingle();
    isAdmin = Boolean(data?.is_admin);
  }
  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className={`${plex.variable} ${inter.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <header className="sticky top-0 z-20 border-b border-black/5 bg-white/90 backdrop-blur">
          <nav className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
            <Link href={user ? "/dashboard" : "/"} className="flex items-center gap-2 font-bold">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-sm text-white">CME</span>
              <span className="hidden sm:inline">{t.brand}</span>
            </Link>
            <div className="ms-auto flex items-center gap-1 text-sm">
              {user && <Link className="rounded-lg px-3 py-2 hover:bg-black/5" href="/dashboard">{t.dashboard}</Link>}
              <Link className="rounded-lg px-3 py-2 hover:bg-black/5" href="/pricing">{t.pricing}</Link>
              {isAdmin && <Link className="rounded-lg px-3 py-2 hover:bg-black/5" href="/admin">{t.admin}</Link>}
              <form action={setLanguage}>
                <input type="hidden" name="lang" value={locale === "ar" ? "en" : "ar"} />
                <button className="rounded-lg px-3 py-2 hover:bg-black/5">{t.language}</button>
              </form>
              {user ? (
                <form action="/auth/signout" method="post">
                  <button className="rounded-lg px-3 py-2 text-black/60 hover:bg-black/5">{t.signOut}</button>
                </form>
              ) : (
                <Link className="btn-primary" href="/login">{t.signIn}</Link>
              )}
            </div>
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 sm:py-10">{children}</main>
        <footer className="mx-auto max-w-6xl px-4 pb-10 text-xs text-black/40">{t.footer}</footer>
      </body>
    </html>
  );
}
