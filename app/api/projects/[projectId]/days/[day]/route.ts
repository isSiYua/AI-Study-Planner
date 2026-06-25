import { NextResponse } from "next/server";
import { getStudyDay, updateStudyDay } from "@/lib/db/queries";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ projectId: string; day: string }> }
) {
  const { projectId, day } = await params;
  const dayNumber = Number(day);
  const current = getStudyDay(projectId, dayNumber);
  if (!current) {
    return NextResponse.json({ error: "Day not found" }, { status: 404 });
  }

  const body = await request.json();
  const updated = updateStudyDay(projectId, dayNumber, body);
  return NextResponse.json({ day: updated });
}
