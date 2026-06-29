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
- Computer environment: macOS. Installation, terminal commands, paths, shortcuts, and software setup should be Mac-first.

Available materials:
${input.materialsSummary || "No uploaded materials yet."}

Requirements:
- Generate a structured daily plan.
- Each day must include title, goal, estimated time, resources, detailed steps, reading tasks, video tasks, code/practice tasks, checklist, self-test questions, deliverables, and a daily recap/review outline.
- The plan should be beginner-friendly.
- Use the requested output language for titles, goals, steps, tasks, checklist, questions, and deliverables.
- Tasks should be concrete and actionable.
- Do not give vague advice like "learn the topic".
- Extreme detail is required. The user prefers long, slightly tedious instructions over short summaries. Assume the learner is tired, distracted, and does not know how to translate a heading into actions.
- For every day, write enough content for the full available study time. A 4-6 hour day should normally have 8-14 concrete steps plus detailed reading/video/practice tasks.
- Every task string must explain: 1) what to do first, 2) exactly where/file/page/section/function/command to use, 3) how to do it step by step, 4) what counts as finished, and 5) what artifact or evidence to save.
- Do not output one-line tasks such as "implement CRUD" or "read chapter". Expand them into procedural instructions and acceptance criteria.
- Every day must include at least 3 resources with clickable URLs. Prefer official docs, reputable tutorials, papers, GitHub repos, or exact YouTube/Bilibili/search URLs. Do not return resources without url.
- Resource quality matters. Curate resources as if you had to save the learner from wasting time. Prefer, in this order: official documentation or course notes; canonical GitHub repos/examples; reputable university/open course pages; well-known tutorials/books; papers or technical reports when appropriate; then video/search links.
- Combine sources across platforms when useful: official docs, GitHub, arXiv/papers, university courses, Real Python/MDN/PyTorch/Hugging Face/etc., YouTube, Bilibili, Google search, and domain-specific websites.
- Avoid random low-quality blogs unless the query is niche and the instruction explains why it is useful.
- For each resource, explain why this resource is selected and exactly what the learner should extract from it.
- For videos, prefer a specific known video URL or specific course page. Do not tell the learner to "choose one video". If you must use a search URL, name the exact title/channel/duration to pick and why.
- If you do not know one exact non-video URL, use a search URL with a very specific query, for example "https://www.google.com/search?q=site%3Apytorch.org+DataLoader+tutorial".
- For code projects, include at least one official/library documentation resource and one GitHub/code example resource when possible.
- For academic/theory topics, include at least one course note/book/paper resource when possible.
- Resource objects must use this exact shape: {"type":"webpage|video|github|pdf|ppt|code|paper","title":"human title","url":"https://...","instruction":"read/watch exactly which section, timestamp, file, function, or page","estimatedMinutes":30}.
- For reading tasks, specify exact resource title, section/page/file, concrete concepts/APIs/functions/classes to extract into notes, and a short note template the learner should fill in.
- For video tasks, specify exact URL or search URL, which result/part/timestamp to watch, what to pause and reproduce, and how the learner proves they watched actively.
- For code/practice tasks, include the problem statement first, then hints, and only then reference code or a small skeleton when useful. Include file names, function/class/API names, expected behavior, command line commands, input/output examples, and manual tests.
- Each step should be one concrete action, not a heading. Include time budget and completion standard.
- Checklist items must be verifiable and specific, e.g. "ran python task_repository.py add 'demo' and saw one new row in SQLite", not "understand topic".
- Self-test questions must check recall and transfer, not just definitions.
- Deliverables must be visible artifacts: notes, code file, experiment log, diagram, summary, or README section.
- Include a "Daily recap / 今日总结" that lists what the learner did, what artifacts were created, what to review in 5 minutes, and what to continue tomorrow.
- Return enough detail. It is acceptable for each task string to be long and multi-sentence.
- Prefer this task-string style in Chinese output: "操作：... 步骤：1. ... 2. ... 3. ... 完成标准：... 保存/提交：..."
- Prefer this task-string style in English output: "Action: ... Steps: 1. ... 2. ... 3. ... Done when: ... Save/submit: ..."
- Code tasks should be detailed enough that the learner can start typing without inventing the design. If asking for a function, name the function, parameters, return value, error cases, and one manual test.
- Reading tasks should tell the learner what to ignore if a resource is too broad.
- For uploaded materials, reference the material file name and transcript/page/section when available. If exact page is unknown, say how to locate the relevant heading in the transcript.
- Use many precise nouns: file names, commands, APIs, functions, table names, columns, routes, class names, equations, datasets, metrics, output shapes, screenshots to take, or notes to write.
- Avoid generic phrases: "掌握", "理解", "学习一下", "做一个小练习", "阅读相关内容", unless immediately followed by concrete steps and completion criteria.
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
      "steps": ["Operation/操作 + numbered micro-steps + done-when/完成标准 + saved artifact/保存物"],
      "codeTasks": ["File/function/API/command + code skeleton or pseudocode + manual test + acceptance criteria"],
      "readingTasks": ["Resource/section/page + concepts/APIs to extract + note template + what to ignore + completion criteria"],
      "videoTasks": ["URL/search result/timestamp + pause/reproduce actions + active watching proof"],
      "checklist": ["Specific verifiable completion item"],
      "selfTestQuestions": ["Concrete recall/transfer question"],
      "deliverables": ["Visible artifact with file name or exact format"],
      "dailyRecap": "What was done, what artifacts exist, what to review, what to continue"
    }
  ]
}`;
}
