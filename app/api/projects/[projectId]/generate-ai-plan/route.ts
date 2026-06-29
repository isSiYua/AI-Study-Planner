import { NextResponse } from "next/server";
import fs from "fs";
import { getProject, listMaterials, replaceStudyDays } from "@/lib/db/queries";
import { normalizeLocale } from "@/lib/i18n";
import { openAICompatibleProvider } from "@/lib/ai/openaiCompatible";
import { normalizeGeneratedDays } from "@/lib/planner/normalizePlan";
import { getAIJob, startProjectPlanJob } from "@/lib/ai/jobs";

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

export async function POST(request: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const project = getProject(projectId);

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const locale = normalizeLocale(body.locale);
  const planFeedback = typeof body.planFeedback === "string" ? body.planFeedback.trim() : "";
  const mode = body.mode === "full" ? "full" : "future-only";
  const startDay = Number.isFinite(Number(body.startDay)) ? Number(body.startDay) : undefined;
  if (body.background) {
    const job = startProjectPlanJob({ projectId, locale, planFeedback, mode, startDay });
    return NextResponse.json({ ok: true, job }, { status: 202 });
  }

  const materials = listMaterials(projectId);
  const materialsSummary = materials.length
    ? materials.map((material) => {
        const markdownExcerpt = material.markdownPath && fs.existsSync(material.markdownPath)
          ? fs.readFileSync(material.markdownPath, "utf8").slice(0, 5000)
          : "";
        return [
          `- ${material.fileName} (${material.fileType}, ${material.parseStatus})`,
          material.summary ? `Summary:\n${material.summary}` : "",
          markdownExcerpt ? `Markdown transcript excerpt:\n${markdownExcerpt}` : ""
        ].filter(Boolean).join("\n");
      }).join("\n\n")
    : locale === "zh"
      ? "暂无上传资料，请根据学习目标自行规划外部资源。"
      : "No uploaded materials; choose external resources based on the goal.";

  try {
    const plan = await openAICompatibleProvider.generateStudyPlan({
      topic: project.topic,
      goal: project.goal,
      currentLevel: project.currentLevel,
      durationDays: Math.min(project.durationDays, 7),
      dailyAvailableHours: project.dailyAvailableHours,
      preference: [project.preference, planFeedback ? `整体规划修改要求：${planFeedback}` : ""].filter(Boolean).join("\n"),
      materialsSummary: [materialsSummary, planFeedback ? `\nUser global plan feedback:\n${planFeedback}` : ""].filter(Boolean).join("\n"),
      preferredLanguage: locale
    });
    const days = normalizeGeneratedDays(project.id, plan.days, project.dailyAvailableHours * 60);
    replaceStudyDays(project.id, days);
    return NextResponse.json({ ok: true, days: days.length, ai: { used: true } });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "AI planning failed",
        ai: { used: false }
      },
      { status: 500 }
    );
  }
}
