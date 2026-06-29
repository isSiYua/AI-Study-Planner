import { getProject, getStudyDay, listMaterials, listStudyDays, replaceStudyDays, replaceStudyDaysFrom, updateStudyDay } from "@/lib/db/queries";
import fs from "fs";
import { normalizeLocale, type Locale } from "@/lib/i18n";
import { normalizeGeneratedDays } from "@/lib/planner/normalizePlan";
import { adjustNextDay } from "@/lib/planner/adaptiveAdjust";
import { openAICompatibleProvider } from "./openaiCompatible";
import { randomUUID } from "crypto";
import type { StudyDay } from "@/lib/types";

export type AIJobStatus = "queued" | "running" | "completed" | "failed";
export type AIJobKind = "project-plan" | "day-adjustment";
const ROLLING_GENERATION_DAYS = 7;

export type AIJob = {
  id: string;
  kind: AIJobKind;
  projectId: string;
  status: AIJobStatus;
  progress: number;
  message: string;
  error?: string;
  createdAt: string;
  updatedAt: string;
  result?: Record<string, unknown>;
};

const jobs = new Map<string, AIJob>();

function saveJob(job: AIJob) {
  jobs.set(job.id, { ...job, updatedAt: new Date().toISOString() });
}

export function getAIJob(jobId: string) {
  return jobs.get(jobId);
}

function materialsSummary(projectId: string, locale: Locale) {
  const materials = listMaterials(projectId);
  return materials.length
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
}

export function startProjectPlanJob(input: {
  projectId: string;
  locale: string;
  planFeedback?: string;
  mode?: "future-only" | "full";
  startDay?: number;
}) {
  const project = getProject(input.projectId);
  if (!project) throw new Error("Project not found");

  const locale = normalizeLocale(input.locale);
  const job: AIJob = {
    id: randomUUID(),
    kind: "project-plan",
    projectId: input.projectId,
    status: "queued",
    progress: 5,
    message: locale === "zh" ? "已加入后台规划队列。" : "Queued background planning.",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  saveJob(job);

  void runProjectPlanJob(job.id, locale, input.planFeedback || "", input.mode || "future-only", input.startDay);
  return job;
}

async function runProjectPlanJob(jobId: string, locale: Locale, planFeedback: string, mode: "future-only" | "full", startDayOverride?: number) {
  const job = getAIJob(jobId);
  if (!job) return;

  try {
    saveJob({ ...job, status: "running", progress: 20, message: locale === "zh" ? "正在整理项目目标和资料。" : "Reading project goals and materials." });
    const project = getProject(job.projectId);
    if (!project) throw new Error("Project not found");
    const currentDays = listStudyDays(project.id);
    const firstOpenDay = currentDays.find((day) => day.status !== "completed")?.day ?? 1;
    const requestedStartDay = Number.isFinite(startDayOverride) ? Number(startDayOverride) : undefined;
    const safeStartDay = requestedStartDay ? Math.min(Math.max(1, requestedStartDay), project.durationDays) : firstOpenDay;
    const startDay = mode === "future-only" ? safeStartDay : 1;
    const remainingDays = Math.max(1, project.durationDays - startDay + 1);

    saveJob({ ...job, status: "running", progress: 45, message: locale === "zh" ? "AI 正在生成每日计划。" : "AI is generating daily plan." });
    const generationDays = Math.min(remainingDays, ROLLING_GENERATION_DAYS);
    const plan = await openAICompatibleProvider.generateStudyPlan({
      topic: project.topic,
      goal: project.goal,
      currentLevel: project.currentLevel,
      durationDays: generationDays,
      dailyAvailableHours: project.dailyAvailableHours,
      preference: [
        project.preference,
        project.durationDays > generationDays
          ? locale === "zh"
            ? `先生成从 Day ${startDay} 开始的 ${generationDays} 天详细可执行计划；后续天数之后再滚动生成，避免一次输出过长。`
            : `Generate ${generationDays} detailed days starting from Day ${startDay}; later days will be generated progressively to avoid oversized output.`
          : "",
        mode === "future-only"
          ? locale === "zh"
            ? `重要：用户已经完成或保留了 Day 1 到 Day ${startDay - 1}。不要重写这些天。请只生成从 Day ${startDay} 开始的后续计划，返回 JSON 中的 day 字段也从 ${startDay} 开始。`
            : `Important: the user already completed or preserved Day 1 through Day ${startDay - 1}. Do not rewrite those days. Generate only the remaining plan starting at Day ${startDay}; JSON day fields should start at ${startDay}.`
          : "",
        planFeedback ? `整体规划修改要求：${planFeedback}` : ""
      ].filter(Boolean).join("\n"),
      materialsSummary: [materialsSummary(project.id, locale), planFeedback ? `\nUser global plan feedback:\n${planFeedback}` : ""].filter(Boolean).join("\n"),
      preferredLanguage: locale
    });

    saveJob({ ...job, status: "running", progress: 82, message: locale === "zh" ? "正在校验并保存计划。" : "Validating and saving plan." });
    const generatedDays = normalizeGeneratedDays(project.id, plan.days, project.dailyAvailableHours * 60).map((day, index) => ({
      ...day,
      day: startDay + index,
      status: "not_started" as const,
      actualTimeSpentMinutes: undefined,
      difficultyRating: undefined,
      completionRate: undefined,
      notes: ""
    }));
    const existingDays = Array.from({ length: Math.max(0, remainingDays - generatedDays.length) }, (_, index) => {
      const day = startDay + generatedDays.length + index;
      const now = new Date().toISOString();
      return {
        id: randomUUID(),
        projectId: project.id,
        day,
        title: locale === "zh" ? `第 ${day} 天：待滚动生成` : `Day ${day}: Pending rolling generation`,
        goal: locale === "zh" ? "点击本页的“生成接下来 7 天详细计划”来生成这一天及后续占位日。" : "Use the generate-next-7-days button on this page to create this day and following placeholders.",
        estimatedMinutes: Math.round(project.dailyAvailableHours * 60),
        resources: [],
        steps: [locale === "zh" ? "这是滚动生成占位。点击当前页面的“生成接下来 7 天详细计划”，AI 会从这一天开始填充最多 7 天详细教案；不会修改前面的天数，也不会增加项目总天数。" : "This is a rolling placeholder. Click generate next 7 detailed days on this page; AI will fill up to 7 days starting here, preserve earlier days, and not increase the project duration."],
        codeTasks: [],
        readingTasks: [],
        videoTasks: [],
        checklist: [],
        selfTestQuestions: [],
        deliverables: [],
        notes: "",
        status: "not_started" as const,
        adjustmentNote: locale === "zh" ? "为避免一次 AI 输出过长，后续天数暂时保留为滚动生成占位。" : "Kept as a rolling placeholder to avoid oversized AI output.",
        createdAt: now,
        updatedAt: now
      };
    });
    const days = [...generatedDays, ...existingDays];
    if (mode === "future-only") {
      replaceStudyDaysFrom(project.id, startDay, days);
    } else {
      replaceStudyDays(project.id, days);
    }
    saveJob({
      ...job,
      status: "completed",
      progress: 100,
      message: mode === "future-only"
        ? locale === "zh" ? `后续计划已从 Day ${startDay} 开始更新，之前已完成的天数没有修改。` : `Future plan updated from Day ${startDay}; previous completed days were preserved.`
        : locale === "zh" ? "完整规划已重写。" : "Full plan rewritten.",
      result: { days: days.length, startDay, mode }
    });
  } catch (error) {
    saveJob({
      ...job,
      status: "failed",
      progress: 100,
      message: locale === "zh" ? "规划失败。" : "Planning failed.",
      error: error instanceof Error ? error.message : "AI planning failed"
    });
  }
}

export function startDayAdjustmentJob(input: {
  projectId: string;
  dayNumber: number;
  completedDay: StudyDay;
  userReflection?: string;
  locale: string;
}) {
  const locale = normalizeLocale(input.locale);
  const job: AIJob = {
    id: randomUUID(),
    kind: "day-adjustment",
    projectId: input.projectId,
    status: "queued",
    progress: 5,
    message: locale === "zh" ? "已加入后台调整队列。" : "Queued background adjustment.",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  saveJob(job);

  void runDayAdjustmentJob(job.id, input.dayNumber, input.completedDay, input.userReflection || "", locale);
  return job;
}

async function runDayAdjustmentJob(jobId: string, dayNumber: number, completedDay: StudyDay, userReflection: string, locale: Locale) {
  const job = getAIJob(jobId);
  if (!job) return;

  try {
    saveJob({ ...job, status: "running", progress: 30, message: locale === "zh" ? "正在分析完成反馈。" : "Analyzing completion feedback." });
    const next = getStudyDay(job.projectId, dayNumber + 1);
    const project = getProject(job.projectId);
    if (!next) {
      saveJob({ ...job, status: "completed", progress: 100, message: locale === "zh" ? "没有下一天需要调整。" : "No next day to adjust." });
      return;
    }

    saveJob({ ...job, status: "running", progress: 65, message: locale === "zh" ? "AI 正在重写后续任务。" : "AI is rewriting the next task." });
    try {
      const adjustment = await openAICompatibleProvider.adjustPlan({
        project,
        completedDay,
        nextDay: next,
        userReflection,
        preferredLanguage: locale
      });
      if (adjustment.nextDay) updateStudyDay(job.projectId, dayNumber + 1, adjustment.nextDay);
      saveJob({ ...job, status: "completed", progress: 100, message: adjustment.suggestion, result: { adjustedDay: dayNumber + 1 } });
    } catch (error) {
      const fallback = adjustNextDay(completedDay, next, locale);
      if (fallback.nextDay) updateStudyDay(job.projectId, dayNumber + 1, fallback.nextDay);
      saveJob({
        ...job,
        status: "completed",
        progress: 100,
        message:
          locale === "zh"
            ? `${fallback.suggestion}（AI 调整失败，已使用规则 fallback：${error instanceof Error ? error.message : "unknown error"}）`
            : `${fallback.suggestion} (AI adjustment failed; used rule fallback: ${error instanceof Error ? error.message : "unknown error"})`,
        result: { adjustedDay: dayNumber + 1, fallback: true }
      });
    }
  } catch (error) {
    saveJob({
      ...job,
      status: "failed",
      progress: 100,
      message: locale === "zh" ? "调整失败。" : "Adjustment failed.",
      error: error instanceof Error ? error.message : "AI adjustment failed"
    });
  }
}
