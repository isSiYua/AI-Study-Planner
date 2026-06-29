import { randomUUID } from "crypto";
import type { ChecklistItem, Resource, ResourceType, StudyDay } from "@/lib/types";

type GeneratedDayLike = Omit<Partial<StudyDay>, "checklist"> & {
  checklist?: Array<string | Partial<ChecklistItem> | Record<string, unknown>>;
};

const asArray = <T>(value: T[] | undefined): T[] => (Array.isArray(value) ? value : []);

const taskKeyLabels: Record<string, string> = {
  title: "标题",
  task: "任务",
  instruction: "要求",
  description: "说明",
  material: "资料",
  exactContent: "具体内容",
  pageSections: "页码/章节",
  api: "API",
  functionName: "函数/类",
  expectedOutput: "预期结果",
  fileName: "文件",
  codeSkeleton: "代码原型",
  notes: "笔记要求"
};

function stringifyTask(value: unknown): string {
  if (typeof value === "string") return value;
  if (value === null || value === undefined) return "";
  if (typeof value !== "object") return String(value);

  const objectValue = value as Record<string, unknown>;
  const knownLines = Object.keys(taskKeyLabels)
    .filter((key) => objectValue[key] !== undefined && objectValue[key] !== null && objectValue[key] !== "")
    .map((key) => {
      const raw = objectValue[key];
      const content = Array.isArray(raw)
        ? raw.map(stringifyTask).filter(Boolean).join("；")
        : typeof raw === "object"
          ? stringifyTask(raw)
          : String(raw);
      return `${taskKeyLabels[key]}：${content}`;
    });

  if (knownLines.length) return knownLines.join("\n");

  return Object.entries(objectValue)
    .map(([key, raw]) => {
      const content = Array.isArray(raw)
        ? raw.map(stringifyTask).filter(Boolean).join("；")
        : typeof raw === "object"
          ? stringifyTask(raw)
          : String(raw);
      return `${key}：${content}`;
    })
    .join("\n");
}

function normalizeStringArray(value: unknown): string[] {
  return asArray(value as unknown[]).map(stringifyTask).filter(Boolean);
}

function searchUrl(text: string) {
  return `https://www.google.com/search?q=${encodeURIComponent(text.slice(0, 180))}`;
}

function normalizeResource(value: unknown): Resource | undefined {
  if (!value || typeof value !== "object") {
    const text = stringifyTask(value);
    return text
      ? {
          id: randomUUID(),
          type: "webpage",
          title: text,
          url: searchUrl(text),
          instruction: text,
          estimatedMinutes: 20
        }
      : undefined;
  }

  const resource = value as Partial<Resource> & Record<string, unknown>;
  const type = typeof resource.type === "string" ? resource.type : "webpage";
  const allowedTypes: ResourceType[] = ["webpage", "video", "github", "pdf", "ppt", "code", "paper"];
  const title = typeof resource.title === "string" && resource.title.trim()
    ? resource.title.trim()
    : stringifyTask(resource.title || resource.instruction || resource).slice(0, 120);
  const instruction = typeof resource.instruction === "string" && resource.instruction.trim()
    ? resource.instruction.trim()
    : stringifyTask(resource.instruction || resource);
  return {
    id: typeof resource.id === "string" ? resource.id : randomUUID(),
    type: allowedTypes.includes(type as ResourceType) ? (type as ResourceType) : "webpage",
    title: title || "学习资源搜索",
    url: typeof resource.url === "string" && resource.url.trim() ? resource.url.trim() : searchUrl(`${title} ${instruction}`),
    instruction: instruction || title || "打开链接并按当天任务要求阅读或观看。",
    estimatedMinutes: typeof resource.estimatedMinutes === "number" && resource.estimatedMinutes > 0 ? resource.estimatedMinutes : 20
  };
}

export function normalizeGeneratedDays(projectId: string, days: GeneratedDayLike[], dailyMinutes: number) {
  const now = new Date().toISOString();

  return days.map((day, index): StudyDay => {
    const checklist = asArray(day.checklist).map((item): ChecklistItem => {
      if (typeof item === "string") {
        return { id: randomUUID(), text: item, completed: false };
      }
      const itemRecord = item as Record<string, unknown>;
      return {
        id: typeof itemRecord.id === "string" ? itemRecord.id : randomUUID(),
        text: typeof itemRecord.text === "string" && itemRecord.text ? itemRecord.text : stringifyTask(item),
        completed: Boolean(itemRecord.completed)
      };
    });

    return {
      id: day.id || randomUUID(),
      projectId,
      day: day.day || index + 1,
      title: day.title || `Day ${index + 1}`,
      goal: day.goal || "Complete today's learning tasks.",
      estimatedMinutes: day.estimatedMinutes || dailyMinutes,
      resources: asArray(day.resources).map(normalizeResource).filter((resource): resource is Resource => Boolean(resource)),
      steps: normalizeStringArray(day.steps),
      codeTasks: normalizeStringArray(day.codeTasks),
      readingTasks: normalizeStringArray(day.readingTasks),
      videoTasks: normalizeStringArray(day.videoTasks),
      checklist,
      selfTestQuestions: normalizeStringArray(day.selfTestQuestions),
      deliverables: normalizeStringArray(day.deliverables),
      notes: day.notes || "",
      status: day.status || "not_started",
      actualTimeSpentMinutes: day.actualTimeSpentMinutes,
      difficultyRating: day.difficultyRating,
      completionRate: day.completionRate,
      adjustmentNote: day.adjustmentNote,
      createdAt: day.createdAt || now,
      updatedAt: day.updatedAt || now
    };
  });
}
