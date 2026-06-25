import { randomUUID } from "crypto";
import { buildStudyPlanPrompt } from "./prompts";
import type {
  AdjustedPlan,
  AdjustPlanInput,
  AIProvider,
  DocumentSummary,
  GenerateDailyTasksInput,
  GenerateStudyPlanInput,
  SummarizeDocumentInput
} from "./provider";
import type { StudyDay, StudyPlan } from "@/lib/types";
import { normalizeGeneratedDays } from "@/lib/planner/normalizePlan";

type ChatResponse = {
  choices?: Array<{ message?: { content?: string } }>;
};

async function callOpenAICompatible(prompt: string) {
  const baseUrl = process.env.AI_API_BASE_URL;
  const apiKey = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL_NAME;

  if (!baseUrl || !apiKey || !model) {
    throw new Error("AI provider is not configured. Set AI_API_BASE_URL, AI_API_KEY, and AI_MODEL_NAME.");
  }

  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
      response_format: { type: "json_object" }
    })
  });

  if (!response.ok) {
    throw new Error(`AI provider request failed: ${response.status} ${await response.text()}`);
  }

  const data = (await response.json()) as ChatResponse;
  return data.choices?.[0]?.message?.content ?? "{}";
}

function parseJsonObject<T>(content: string): T {
  const trimmed = content.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
  const jsonLike = trimmed.startsWith("{")
    ? trimmed
    : trimmed.slice(Math.max(0, trimmed.indexOf("{")), trimmed.lastIndexOf("}") + 1);

  try {
    return JSON.parse(jsonLike) as T;
  } catch (error) {
    const repaired = repairCommonJsonEscapes(jsonLike);
    try {
      return JSON.parse(repaired) as T;
    } catch {
      throw error;
    }
  }
}

function repairCommonJsonEscapes(value: string) {
  return value.replace(/\\(?!["\\/bfnrtu])/g, "\\\\");
}

export const openAICompatibleProvider: AIProvider = {
  async generateStudyPlan(input: GenerateStudyPlanInput): Promise<StudyPlan> {
    const content = await callOpenAICompatible(buildStudyPlanPrompt(input));
    const parsed = parseJsonObject<{ days: Array<Partial<StudyDay> & { checklist?: string[] }> }>(content);
    const now = new Date().toISOString();
    const projectId = randomUUID();

    return {
      project: {
        id: projectId,
        title: input.topic,
        topic: input.topic,
        goal: input.goal,
        currentLevel: input.currentLevel,
        durationDays: input.durationDays,
        dailyAvailableHours: input.dailyAvailableHours,
        startDate: new Date().toISOString().slice(0, 10),
        preference: input.preference,
        status: "active",
        createdAt: now,
        updatedAt: now
      },
      days: normalizeGeneratedDays(projectId, parsed.days, input.dailyAvailableHours * 60)
    };
  },

  async summarizeDocument(input: SummarizeDocumentInput): Promise<DocumentSummary> {
    const content = await callOpenAICompatible(
      `Summarize this learning material for study planning. Return valid JSON: {"summary":"...","keywords":["..."]}.
File: ${input.fileName}
Text:
${input.text.slice(0, 12000)}`
    );
    return parseJsonObject<DocumentSummary>(content);
  },

  async adjustPlan(input: AdjustPlanInput): Promise<AdjustedPlan> {
    if (!input.nextDay) {
      return { suggestion: input.preferredLanguage === "zh" ? "这是最后一天，不需要调整后续计划。" : "This is the final day; no next day to adjust." };
    }

    const zh = input.preferredLanguage === "zh";
    const content = await callOpenAICompatible(`You are an adaptive study coach.
Use the user's completion feedback to rewrite the next day's plan so it is specific, useful, and not generic.
The user wants an AI learning coach, not a todo list. Rewrite tomorrow so the user can follow it step by step without searching or deciding what to do.

Language: ${zh ? "Simplified Chinese" : "English"}
Project:
${JSON.stringify(input.project ?? {}, null, 2)}

Completed day:
${JSON.stringify(input.completedDay, null, 2)}

Current next day:
${JSON.stringify(input.nextDay, null, 2)}

User feedback / requested adjustment:
${input.userReflection || (zh ? "用户没有填写额外反馈，请根据完成率、难度和用时调整。" : "No extra feedback; adjust based on completion, difficulty, and time spent.")}

Rules:
- Respect the user's written feedback first. If the user says tomorrow is too easy, already known, disliked, or not useful, replace tomorrow with a more appropriate plan instead of merely adding a small extra task.
- If the completed day was easy/fast/high-completion, add a concrete stretch task related to tomorrow's exact topic.
- If it was hard/slow/low-completion, reduce load and add review of the exact weak concepts.
- Do not write vague text like "do a small variant"; specify what variant, which file/function/API, and what result to record.
- Every nextDay must include at least 3 resources with clickable URLs. Prefer official docs, reputable tutorials, papers, GitHub repos, or exact YouTube/Bilibili/search URLs. Do not return resources without url.
- If you do not know one exact URL, use a search URL with a specific query, for example "https://www.google.com/search?q=..." or "https://www.youtube.com/results?search_query=...".
- Resource objects must use this exact shape: {"type":"webpage|video|github|pdf|ppt|code|paper","title":"human title","url":"https://...","instruction":"read/watch exactly which section, timestamp, file, function, or page","estimatedMinutes":30}.
- Reading tasks must name the resource, section/page/file, and exact concepts/APIs/functions/classes to extract.
- Video tasks must name URL/search URL, result/part/timestamp, and what to reproduce after watching.
- Code tasks must include file names, function/class/API names, expected behavior, and code skeletons when useful.
- Checklist items must be verifiable. Deliverables must be visible artifacts.
- Math formatting: LaTeX is allowed when a real formula is useful. Use inline math like "$P(y|x)$" and display math like "$$J(theta)=sum_i loss_i$$".
- JSON safety for LaTeX: every backslash inside a JSON string must be escaped. For example write "$\\alpha$" as "$\\\\alpha$" in JSON. Never output raw unescaped backslashes.
- Do not include raw newline characters inside string values; use normal sentence text.
- Preserve nextDay.day and keep the same JSON field names.
- Return valid JSON only:
{
  "suggestion": "short explanation",
  "nextDay": {
    "title": "...",
    "goal": "...",
    "estimatedMinutes": 240,
    "resources": [],
    "steps": [],
    "readingTasks": [],
    "videoTasks": [],
    "codeTasks": [],
    "checklist": [],
    "selfTestQuestions": [],
    "deliverables": [],
    "adjustmentNote": "..."
  }
}`);

    const parsed = parseJsonObject<{ suggestion?: string; nextDay?: Partial<StudyDay> }>(content);
    const normalized = normalizeGeneratedDays(
      input.nextDay.projectId,
      [{ ...input.nextDay, ...parsed.nextDay, day: input.nextDay.day }],
      input.nextDay.estimatedMinutes
    )[0];

    return {
      suggestion: parsed.suggestion || normalized.adjustmentNote || (zh ? "AI 已调整下一天计划。" : "AI adjusted the next day."),
      nextDay: {
        ...normalized,
        id: input.nextDay.id,
        projectId: input.nextDay.projectId,
        day: input.nextDay.day,
        notes: input.nextDay.notes,
        status: input.nextDay.status,
        actualTimeSpentMinutes: input.nextDay.actualTimeSpentMinutes,
        difficultyRating: input.nextDay.difficultyRating,
        completionRate: input.nextDay.completionRate,
        createdAt: input.nextDay.createdAt
      }
    };
  },

  async generateDailyTasks(input: GenerateDailyTasksInput): Promise<StudyDay> {
    const plan = await this.generateStudyPlan({ ...input, durationDays: 1 });
    return plan.days[0];
  }
};
