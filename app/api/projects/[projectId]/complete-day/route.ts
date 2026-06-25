import { NextResponse } from "next/server";
import { getStudyDay, updateStudyDay } from "@/lib/db/queries";
import { normalizeLocale } from "@/lib/i18n";
import { getAIJob, startDayAdjustmentJob } from "@/lib/ai/jobs";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const jobId = searchParams.get("jobId");
  if (!jobId) {
    return NextResponse.json({ error: "Missing jobId" }, { status: 400 });
  }

  const job = getAIJob(jobId);
  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  return NextResponse.json({ job });
}

function shouldAdjustNextDay(day: {
  estimatedMinutes: number;
  actualTimeSpentMinutes?: number;
  difficultyRating?: number;
  completionRate?: number;
  status?: string;
}, userReflection?: string) {
  if (userReflection?.trim()) return true;
  if (day.status === "skipped") return true;

  const actual = Number(day.actualTimeSpentMinutes || 0);
  const estimated = Number(day.estimatedMinutes || 0);
  const difficulty = Number(day.difficultyRating || 3);
  const completion = Number(day.completionRate || 100);
  const ratio = estimated > 0 && actual > 0 ? actual / estimated : 1;

  if (completion < 80) return true;
  if (difficulty >= 4 && ratio > 1.1) return true;
  if (difficulty >= 4 && completion < 90) return true;
  if (difficulty <= 2 && completion >= 90 && ratio < 0.75) return true;
  if (completion >= 95 && ratio < 0.6) return true;

  return false;
}

export async function POST(request: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const body = await request.json();
  const locale = normalizeLocale(body.locale);
  const dayNumber = Number(body.day);
  const current = getStudyDay(projectId, dayNumber);
  if (!current) {
    return NextResponse.json({ error: "Day not found" }, { status: 404 });
  }

  const completed = updateStudyDay(projectId, dayNumber, {
    status: body.status || "completed",
    actualTimeSpentMinutes: Number(body.actualTimeSpentMinutes || 0),
    difficultyRating: Number(body.difficultyRating || 3),
    completionRate: Number(body.completionRate || 100),
    notes: body.notes ?? current.notes,
    checklist: body.checklist ?? current.checklist
  });

  const next = getStudyDay(projectId, dayNumber + 1);
  let adjustment:
    | { nextDay?: typeof next; suggestion: string; source?: "ai" | "rules" | "none"; error?: string; jobId?: string }
    | undefined;

  if (completed) {
    if (!next || !shouldAdjustNextDay(completed, body.userReflection)) {
      adjustment = {
        source: "none",
        suggestion: locale === "zh" ? "今天已保存完成。反馈接近计划，不需要明显调整后续任务。" : "Today is saved. Feedback is close to plan, so no follow-up adjustment was needed."
      };
    } else {
      const job = startDayAdjustmentJob({
        projectId,
        dayNumber,
        completedDay: completed,
        userReflection: body.userReflection,
        locale
      });
      adjustment = {
        source: "ai",
        suggestion: locale === "zh" ? "已启动后台 AI 调整。你可以离开页面，稍后回来查看更新。" : "Started background AI adjustment. You can leave and come back later.",
        jobId: job.id
      };
    }
  }
  if (adjustment?.nextDay) {
    updateStudyDay(projectId, dayNumber + 1, adjustment.nextDay);
  }

  return NextResponse.json({ day: completed, adjustment });
}
