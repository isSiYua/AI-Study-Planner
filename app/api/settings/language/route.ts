import { NextResponse } from "next/server";
import { normalizeLocale } from "@/lib/i18n";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await request.json();
  const locale = normalizeLocale(body.locale);
  const response = NextResponse.json({ locale });
  response.cookies.set("study_locale", locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax"
  });
  return response;
}
