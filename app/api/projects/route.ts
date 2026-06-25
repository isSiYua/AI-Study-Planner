import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { createProject, insertStudyDays, listProjects, makeChecklist, addMaterial } from "@/lib/db/queries";
import { buildPytorchDemoProject } from "@/lib/planner/pytorchDemoPlan";
import type { LearningProject, StudyDay } from "@/lib/types";
import { randomUUID } from "crypto";
import { normalizeLocale, type Locale } from "@/lib/i18n";
import { startMaterialTranscriptionJob } from "@/lib/documents/transcriptionJobs";

export const runtime = "nodejs";
const allowedMaterialTypes = new Set(["pdf", "pptx", "docx", "txt", "md"]);

function estimateDurationDays(body: Record<string, unknown>) {
  const topic = String(body.topic || "").toLowerCase();
  const goal = String(body.goal || "").toLowerCase();
  const level = String(body.currentLevel || "").toLowerCase();
  const dailyHours = Number(body.dailyAvailableHours || 2);
  const text = `${topic} ${goal} ${level}`;

  let days = 30;
  if (text.includes("llm") || text.includes("agent") || text.includes("robot") || text.includes("机器人")) days = 45;
  if (text.includes("exam") || text.includes("考试") || text.includes("复习")) days = 21;
  if (text.includes("from zero") || text.includes("零基础") || text.includes("不会")) days += 14;
  if (text.includes("research") || text.includes("科研") || text.includes("job") || text.includes("找工作")) days += 7;
  if (dailyHours >= 4) days = Math.max(14, Math.round(days * 0.75));
  if (dailyHours <= 1.5) days = Math.round(days * 1.4);

  return Math.min(120, Math.max(7, days));
}

function genericDays(project: LearningProject, locale: Locale): StudyDay[] {
  const zh = locale === "zh";
  const now = new Date().toISOString();
  return Array.from({ length: project.durationDays }, (_, index) => {
    const day = index + 1;
    return {
      id: randomUUID(),
      projectId: project.id,
      day,
      title: zh ? `第 ${day} 天：专注学习块` : `Day ${day}: Focused study block`,
      goal: zh ? `在「${project.topic}」上完成一段具体、可见的学习进展。` : `Make concrete progress on ${project.topic}.`,
      estimatedMinutes: Math.round(project.dailyAvailableHours * 60),
      resources: [],
      steps: [
        zh ? "等待 AI 生成完整计划；如果暂时没有配置 AI，可以先选择一个主要资源或上传资料。" : "Wait for AI to generate the full plan; if AI is not configured yet, choose one primary resource or uploaded material.",
        zh ? "完成一个专注学习块，并写下粗略笔记。" : "Study for one focused block and write rough notes.",
        zh ? "把笔记整理成一段自己的短总结。" : "Turn notes into a short summary in your own words.",
        zh ? "设计一个小练习、例子或回忆问题。" : "Create one small exercise, example, or recall question."
      ],
      codeTasks: project.preference?.toLowerCase().includes("code") || project.preference?.includes("代码") ? [zh ? "写或修改一个小代码例子。" : "Write or modify one small code example."] : [],
      readingTasks: [zh ? "阅读一个明确的小节，并抓住关键概念。" : "Read one focused section and capture the key ideas."],
      videoTasks: [],
      checklist: makeChecklist(zh ? [
        "选定一个具体资源",
        "完成一个专注学习块",
        "写下笔记",
        "创建一个小自测"
      ] : [
        "Picked a concrete resource",
        "Finished one focused study block",
        "Wrote notes",
        "Created a small self-test"
      ]),
      selfTestQuestions: zh ? [
        "我今天学到了什么？",
        "哪里还不清楚？",
        "什么例子或题目可以检验这个知识点？"
      ] : [
        "What did I learn today?",
        "What still feels unclear?",
        "What is one example or problem that checks this idea?"
      ],
      deliverables: [zh ? "一份短笔记和一个自测问题" : "A short note and one self-test question"],
      notes: "",
      status: "not_started",
      createdAt: now,
      updatedAt: now
    };
  });
}

export async function GET() {
  return NextResponse.json({ projects: listProjects() });
}

async function parseCreateRequest(request: Request) {
  const contentType = request.headers.get("content-type") || "";
  if (!contentType.includes("multipart/form-data")) {
    return { body: await request.json(), files: [] as File[] };
  }

  const form = await request.formData();
  const body = Object.fromEntries(form.entries());
  const files = form
    .getAll("materials")
    .filter((item): item is File => item instanceof File && item.size > 0);
  return { body, files };
}

async function attachMaterials(projectId: string, files: File[]) {
  const uploadsDir = path.join(process.cwd(), "uploads", projectId);
  await fs.mkdir(uploadsDir, { recursive: true });

  const materials = [];
  for (const file of files) {
    const extension = file.name.split(".").pop()?.toLowerCase() || "txt";
    if (!allowedMaterialTypes.has(extension)) continue;

    const safeName = `${randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const storagePath = path.join(uploadsDir, safeName);
    await fs.writeFile(storagePath, Buffer.from(await file.arrayBuffer()));

    const material = addMaterial({
      projectId,
      fileName: file.name,
      fileType: extension as "pdf" | "pptx" | "docx" | "txt" | "md",
      storagePath,
      parseStatus: "transcribing",
      summary: "文件已保存，正在后台生成 Markdown/LaTeX 转录。"
    });

    startMaterialTranscriptionJob({
      materialId: material.id,
      sourcePath: storagePath,
      fileName: file.name,
      fileType: extension as "pdf" | "pptx" | "docx" | "txt" | "md",
      projectId
    });

    materials.push(material);
  }

  return materials;
}

export async function POST(request: Request) {
  try {
    const { body, files } = await parseCreateRequest(request);
    const locale = normalizeLocale(body.locale);
    const wantsAIDuration = body.durationMode === "ai";
    const durationDays =
      body.templateKey === "pytorch-28-day"
        ? 28
        : wantsAIDuration
          ? estimateDurationDays(body)
          : Number(body.durationDays || 28);
    const project = createProject({
      title: body.title,
      topic: body.topic,
      goal: body.goal,
      currentLevel: body.currentLevel,
      durationDays,
      dailyAvailableHours: Number(body.dailyAvailableHours || 2),
      startDate: body.startDate || new Date().toISOString().slice(0, 10),
      preference: wantsAIDuration
        ? `${body.preference || ""}\n${locale === "zh" ? "学习周期由系统先估算，AI 生成后可继续调整。" : "Duration was estimated by the system and can be refined by AI later."}`.trim()
        : body.preference || "",
      templateKey: body.templateKey || undefined
    });

    if (project.templateKey === "pytorch-28-day") {
      const template = buildPytorchDemoProject({ ...project, locale });
      insertStudyDays(template.days);
    } else {
      const fallback = genericDays(project, locale);
      fallback[0].adjustmentNote =
        locale === "zh"
          ? "项目已创建。AI 规划将在项目页异步启动；如果 AI 未配置，这里会先保留通用占位计划。"
          : "Project created. AI planning will start asynchronously on the project page; if AI is not configured, this generic placeholder remains.";
      insertStudyDays(fallback);
      const materials = await attachMaterials(project.id, files);
      return NextResponse.json({ project, materials, ai: { pending: true, durationEstimated: wantsAIDuration } }, { status: 201 });
    }

    const materials = await attachMaterials(project.id, files);
    return NextResponse.json({ project, materials }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create project" },
      { status: 500 }
    );
  }
}
