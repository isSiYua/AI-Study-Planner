import { cookies } from "next/headers";

export type Locale = "zh" | "en";

export const defaultLocale: Locale = "zh";

export function normalizeLocale(value: unknown): Locale {
  return value === "en" ? "en" : "zh";
}

export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return normalizeLocale(store.get("study_locale")?.value);
}

export function languageName(locale: Locale) {
  return locale === "zh" ? "中文" : "English";
}
