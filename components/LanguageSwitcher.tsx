"use client";

import { Languages } from "lucide-react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/i18n";

export function LanguageSwitcher({ locale }: { locale: Locale }) {
  const router = useRouter();

  async function switchLocale(nextLocale: Locale) {
    await fetch("/api/settings/language", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale: nextLocale })
    });
    router.refresh();
  }

  return (
    <div className="flex items-center gap-1 rounded-md border border-line bg-white p-1" aria-label="Language switcher">
      <Languages className="ml-2 h-4 w-4 text-slate-500" aria-hidden="true" />
      <button
        type="button"
        onClick={() => switchLocale("zh")}
        className={`rounded px-2 py-1 text-xs font-medium ${locale === "zh" ? "bg-pine text-white" : "text-slate-600 hover:bg-mist"}`}
      >
        中文
      </button>
      <button
        type="button"
        onClick={() => switchLocale("en")}
        className={`rounded px-2 py-1 text-xs font-medium ${locale === "en" ? "bg-pine text-white" : "text-slate-600 hover:bg-mist"}`}
      >
        EN
      </button>
    </div>
  );
}
