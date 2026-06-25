import { NextResponse } from "next/server";
import { getStudyDay, updateStudyDay } from "@/lib/db/queries";
import { adjustNextDay } from "@/lib/planner/adaptiveAdjust";
import { normalizeLocale } from "@/lib/i18n";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const body = await request.json();
  const locale = normalizeLocale(body.locale);
  const dayNumber = Number(body.day);
  const current = getStudyDay(projectId, dayNumber);
  const next = getStudyDay(projectId, dayNumber + 1);

  if (!current) {
    return NextResponse.json({ error: "Day not found" }, { status: 404 });
  }

  const adjustment = adjustNextDay(current, next, locale);
  if (adjustment.nextDay) {
    updateStudyDay(projectId, dayNumber + 1, adjustment.nextDay);
  }

  return NextResponse.json({ adjustment });
}
