import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenCheck, Settings } from "lucide-react";
import { getLocale } from "@/lib/i18n";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import "katex/dist/katex.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Study Planner",
  description: "Reusable learning plans, daily tasks, progress tracking, and AI-ready study coaching."
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();

  return (
    <html lang={locale === "zh" ? "zh-CN" : "en"}>
      <body>
        <header className="border-b border-line bg-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
            <Link href="/" className="flex items-center gap-3 font-semibold text-ink">
              <BookOpenCheck className="h-6 w-6 text-pine" aria-hidden="true" />
              <span>AI Study Planner</span>
            </Link>
            <nav className="flex items-center gap-2 text-sm">
              <Link className="rounded-md px-3 py-2 hover:bg-mist" href="/projects/new">
                {locale === "zh" ? "新建项目" : "New project"}
              </Link>
              <LanguageSwitcher locale={locale} />
              <Link className="rounded-md p-2 hover:bg-mist" href="/settings" aria-label="Settings">
                <Settings className="h-5 w-5" aria-hidden="true" />
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
      </body>
    </html>
  );
}
