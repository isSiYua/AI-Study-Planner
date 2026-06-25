import { NextResponse } from "next/server";
import { getProject, listStudyDays, updateStudyDay } from "@/lib/db/queries";
import { normalizeLocale } from "@/lib/i18n";
import { buildPytorchDemoProject } from "@/lib/planner/pytorchDemoPlan";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const project = getProject(projectId);

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  if (project.templateKey !== "pytorch-28-day") {
    return NextResponse.json({ error: "Only PyTorch demo projects can be refreshed for now." }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));
  const locale = normalizeLocale(body.locale);
  const currentDays = listStudyDays(projectId);
  const template = buildPytorchDemoProject({ ...project, locale });

  for (const freshDay of template.days) {
    const current = currentDays.find((day) => day.day === freshDay.day);
    updateStudyDay(projectId, freshDay.day, {
      title: freshDay.title,
      goal: freshDay.goal,
      estimatedMinutes: freshDay.estimatedMinutes,
      resources: freshDay.resources,
      steps: freshDay.steps,
      codeTasks: freshDay.codeTasks,
      readingTasks: freshDay.readingTasks,
      videoTasks: freshDay.videoTasks,
      checklist: current?.checklist?.some((item) => item.completed) ? current.checklist : freshDay.checklist,
      selfTestQuestions: freshDay.selfTestQuestions,
      deliverables: freshDay.deliverables,
      notes: current?.notes ?? "",
      status: current?.status ?? "not_started",
      actualTimeSpentMinutes: current?.actualTimeSpentMinutes,
      difficultyRating: current?.difficultyRating,
      completionRate: current?.completionRate,
      adjustmentNote: current?.adjustmentNote
    });
  }

  return NextResponse.json({ ok: true, refreshedDays: template.days.length });
}
