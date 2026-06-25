import type { GenerateStudyPlanInput } from "./provider";

export function buildStudyPlanPrompt(input: GenerateStudyPlanInput) {
  return `You are an expert study planner and technical tutor.
Create a day-by-day learning plan for the user.
The output must be detailed enough that a tired beginner can open the app and study step by step without searching or deciding what to do next.

User profile:
- Current level: ${input.currentLevel}
- Goal: ${input.goal}
- Topic: ${input.topic}
- Duration: ${input.durationDays} days
- Daily available time: ${input.dailyAvailableHours} hours
- Preference: ${input.preference || "balanced theory, practice, review, and self-test"}
- Output language: ${input.preferredLanguage === "zh" ? "Simplified Chinese" : "English"}

Available materials:
${input.materialsSummary || "No uploaded materials yet."}

Requirements:
- Generate a structured daily plan.
- Each day must include title, goal, estimated time, resources, detailed steps, reading tasks, video tasks, code/practice tasks, checklist, self-test questions, and deliverables.
- The plan should be beginner-friendly.
- Use the requested output language for titles, goals, steps, tasks, checklist, questions, and deliverables.
- Tasks should be concrete and actionable.
- Do not give vague advice like "learn the topic".
- Every day must include at least 3 resources with clickable URLs. Prefer official docs, reputable tutorials, papers, GitHub repos, or exact YouTube/Bilibili/search URLs. Do not return resources without url.
- If you do not know one exact URL, use a search URL with a very specific query, for example "https://www.google.com/search?q=site%3Apytorch.org+DataLoader+tutorial" or "https://www.youtube.com/results?search_query=...".
- Resource objects must use this exact shape: {"type":"webpage|video|github|pdf|ppt|code|paper","title":"human title","url":"https://...","instruction":"read/watch exactly which section, timestamp, file, function, or page","estimatedMinutes":30}.
- For reading tasks, specify exact resource title, section/page/file, and list concrete concepts/APIs/functions/classes to extract into notes.
- For video tasks, specify exact URL or search URL, which result/part/timestamp to watch, and what to pause and reproduce.
- For code tasks, include file names, function/class/API names, expected behavior, and a small code skeleton when useful.
- Each step should be one concrete action, not a heading. Include time budget when useful.
- Checklist items must be verifiable, e.g. "ran script and recorded output shape", not "understand topic".
- Self-test questions must check recall and transfer, not just definitions.
- Deliverables must be visible artifacts: notes, code file, experiment log, diagram, summary, or README section.
- Return enough detail. It is acceptable for each task string to be long and multi-sentence.
- Math formatting: LaTeX is allowed when a real formula is useful. Use inline math like "$P(y|x)$" and display math like "$$J(theta)=sum_i loss_i$$".
- JSON safety for LaTeX: every backslash inside a JSON string must be escaped. For example write "$\\alpha$" as "$\\\\alpha$" in JSON. Never output raw unescaped backslashes.
- Do not include raw newline characters inside string values; use normal sentence text.
- Return valid JSON with this shape:
{
  "days": [
    {
      "day": 1,
      "title": "...",
      "goal": "...",
      "estimatedMinutes": 180,
      "resources": [
        {
          "type": "webpage",
          "title": "...",
          "url": "https://...",
          "instruction": "...",
          "estimatedMinutes": 30
        }
      ],
      "steps": ["..."],
      "codeTasks": ["..."],
      "readingTasks": ["..."],
      "videoTasks": ["..."],
      "checklist": ["..."],
      "selfTestQuestions": ["..."],
      "deliverables": ["..."]
    }
  ]
}`;
}
