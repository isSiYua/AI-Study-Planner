import { randomUUID } from "crypto";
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

async function callOpenAICompatible(prompt: string, options: { json?: boolean } = { json: true }) {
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
      max_tokens: 12000,
      ...(options.json ? { response_format: { type: "json_object" } } : {})
    })
  });

  if (!response.ok) {
    throw new Error(`AI provider request failed: ${response.status} ${await response.text()}`);
  }

  const data = (await response.json()) as ChatResponse;
  return data.choices?.[0]?.message?.content ?? "{}";
}

function buildMarkdownDayPrompt(input: GenerateStudyPlanInput, dayNumber: number) {
  const zh = input.preferredLanguage === "zh";
  return `${zh ? "你是一个极其细致、耐心的中文学习教练。" : "You are an extremely detailed and patient study coach."}

${zh ? "请为用户生成第" : "Create Day"} ${dayNumber} ${zh ? "天的学习教案。" : "of the study plan."}

${zh ? "重要：不要返回 JSON，不要返回代码块包裹的 JSON。直接返回 Markdown 教案即可。格式可以灵活，只要内容足够优秀、详细、可执行。" : "Important: do not return JSON. Do not wrap JSON in code fences. Return a Markdown lesson plan. The format can be flexible as long as it is excellent, detailed, and actionable."}

${zh ? "用户画像" : "User profile"}:
- Topic: ${input.topic}
- Goal: ${input.goal}
- Current level: ${input.currentLevel}
- Total planned days in this generation batch: ${input.durationDays}
- Day number to write now: ${dayNumber}
- Daily available time: ${input.dailyAvailableHours} hours
- Preference: ${input.preference || (zh ? "平衡理论、实践、复习、自测" : "balanced theory, practice, review, and self-test")}
- Computer environment: macOS. ${zh ? "所有安装、终端、路径、快捷键、软件配置默认按 Mac 写。不要把 Windows 当默认环境。" : "Write installation, terminal, paths, shortcuts, and software setup for Mac by default. Do not assume Windows."}

${zh ? "可用资料" : "Available materials"}:
${input.materialsSummary || (zh ? "暂无上传资料。请自己选择权威外部资源。" : "No uploaded materials. Choose authoritative external resources.")}

${zh ? "质量要求" : "Quality requirements"}:
- ${zh ? "像教一个非常容易迷路的新手一样写。不要只写标题或大纲。" : "Write as if teaching a beginner who gets lost easily. Do not write only headings or outlines."}
- ${zh ? "写清楚每一步：先做什么、打开哪里、复制/创建什么文件、运行什么命令、看什么输出、做到什么程度算完成。" : "For every step, say what to do first, where to open, what file to create/copy, what command to run, what output to expect, and what counts as done."}
- ${zh ? "内容可以很长。宁愿繁琐，也不要抽象。" : "The content may be long. Prefer tedious concreteness over abstraction."}
- ${zh ? "给出优质资源链接：官方文档、GitHub、大学课程/讲义、论文/技术报告、权威教程、具体 YouTube/Bilibili 视频链接。每个链接都要有不同的“为什么用它、看哪一段、今天要产出什么”。" : "Provide high-quality resource links: official docs, GitHub, university notes, papers, reputable tutorials, and specific YouTube/Bilibili video URLs. Each link needs a distinct why/use/output instruction."}
- ${zh ? "视频任务不要写“自己选一个视频”。你要替用户选一个公认质量较好的具体视频或具体课程页；如果实在不能确定直链，才允许给搜索链接，并且必须写清楚搜索后选哪个标题/频道/时长。" : "Do not say 'choose a video yourself'. Pick a specific reputable video or course page. Only use search URLs when a direct link is unsafe, and then name the exact title/channel/duration to choose."}
- ${zh ? "所有练习都要先给题目/任务要求，再给提示，最后才给参考答案或代码。不要一上来只给答案让用户抄。" : "Every exercise must show the problem statement first, then hints, and only then a reference solution/code. Do not only give answers to copy."}
- ${zh ? "必须包含：今日目标、时间分配、资源、详细步骤、阅读任务、视频任务、实践/代码任务、完成标准、检查清单、自测问题、今日交付物、今日总结/复习提纲。" : "Must include: goal, time allocation, resources, detailed steps, reading tasks, video tasks, practice/code tasks, completion criteria, checklist, self-test questions, deliverables, and a detailed daily recap/review outline."}
- ${zh ? "不要强迫固定模板；但内容必须让用户直接照着做。" : "Do not force a rigid template; but the user must be able to follow it directly."}

${zh ? "现在只输出这一天的 Markdown 教案。" : "Now output only this day's Markdown lesson plan."}`;
}

function lineContext(markdown: string, position: number) {
  const start = markdown.lastIndexOf("\n", Math.max(0, position - 1)) + 1;
  const endIndex = markdown.indexOf("\n", position);
  const end = endIndex === -1 ? markdown.length : endIndex;
  return markdown
    .slice(start, end)
    .replace(/^[-*+\d.)\s]+/, "")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, "$1 ($2)")
    .trim();
}

function extractUrls(markdown: string) {
  const markdownLinks = Array.from(markdown.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)).map((match) => ({
    title: match[1].trim(),
    url: match[2].trim(),
    context: lineContext(markdown, match.index)
  }));
  const rawLinks = Array.from(markdown.matchAll(/https?:\/\/[^\s)\]]+/g)).map((match) => ({
    title: match[0].replace(/^https?:\/\//, "").slice(0, 80),
    url: match[0],
    context: lineContext(markdown, match.index)
  }));
  const seen = new Set<string>();
  return [...markdownLinks, ...rawLinks].filter((link) => {
    if (!isUsefulResourceUrl(link.url)) return false;
    if (seen.has(link.url)) return false;
    seen.add(link.url);
    return true;
  });
}

function isUsefulResourceUrl(value: string) {
  try {
    const url = new URL(value);
    const raw = decodeURIComponent(value);
    if (!["http:", "https:"].includes(url.protocol)) return false;
    if (/[\u4e00-\u9fff]/.test(raw)) return false;
    if (/(your-username|username|example\.com|localhost|127\.0\.0\.1)/i.test(raw)) return false;
    if (/\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(url.pathname)) return false;
    if (/\.git(\?.*)?$/i.test(url.pathname)) return false;
    return true;
  } catch {
    return false;
  }
}

function hasEnoughDetail(markdown: string) {
  const text = markdown.trim();
  const headingCount = (text.match(/^#{1,6}\s+/gm) || []).length;
  const listCount = (text.match(/^\s*(?:[-*+]|\d+\.)\s+/gm) || []).length;
  const urlCount = extractUrls(text).length;
  const codeFenceCount = (text.match(/```/g) || []).length;
  return text.length >= 1600 && headingCount >= 4 && listCount >= 8 && urlCount >= 2 && !/待滚动生成|占位计划|按照今日教案一步一步/.test(text) && codeFenceCount !== 1;
}

function buildReviewMarkdownDayPrompt(input: GenerateStudyPlanInput, dayNumber: number, markdown: string) {
  const zh = input.preferredLanguage === "zh";
  return `${zh ? "你是学习教案质检员和改写教练。" : "You are a lesson-plan reviewer and rewriting coach."}

${zh ? "请复查下面的 Markdown 学习教案，并直接输出改进后的 Markdown 教案。" : "Review the Markdown lesson plan below and output the improved Markdown lesson plan directly."}

${zh ? "不要返回 JSON。不要解释你改了什么。不要把结果包进代码块。" : "Do not return JSON. Do not explain what you changed. Do not wrap the result in a code block."}

${zh ? "复查标准" : "Review standards"}:
- ${zh ? "必须像教完全新手一样，一步一步写清楚。" : "It must teach a beginner step by step."}
- ${zh ? "不能只有标题、大纲或“按上方教案执行”这种占位话。" : "It cannot be only headings, outlines, or placeholder text."}
- ${zh ? "必须包含明确分块：今日目标、时间分配、资源、详细步骤、阅读任务、视频任务、实践/代码任务、完成标准、检查清单、自测问题、交付物、今日总结/复习提纲。" : "Must include sections for goal, time allocation, resources, detailed steps, reading tasks, video tasks, practice/code tasks, completion criteria, checklist, self-test questions, deliverables, and daily recap/review outline."}
- ${zh ? "资源链接必须能点击、像真实学习资源；不要使用图片链接、假的用户名仓库、example.com、本地地址。每个资源都要有不同用途说明，不能重复同一句话。" : "Resource links must be clickable and plausible learning resources; do not use image links, fake username repos, example.com, or localhost. Each resource must have a distinct usage instruction."}
- ${zh ? "视频必须尽量给具体视频或具体课程页，不要让用户自己在搜索结果里挑；如果只能给搜索链接，必须指定应该找的标题、频道、时长和筛选标准。" : "Videos should be specific video/course URLs whenever possible; do not make the user choose from search results. If search is unavoidable, specify exact title, channel, duration, and selection criteria."}
- ${zh ? "练习必须先给题目，再给提示，再给参考答案/代码。不要直接把答案放出来让用户照抄。" : "Exercises must include problem statement first, then hints, then reference answer/code. Do not dump answers for copying."}
- ${zh ? "如果原文缺内容，直接补全；如果原文已经好，也要整理成更易读的 Markdown。" : "If content is missing, fill it in; if it is already good, still organize it into more readable Markdown."}

${zh ? "项目信息" : "Project"}:
- Topic: ${input.topic}
- Goal: ${input.goal}
- Current level: ${input.currentLevel}
- Day: ${dayNumber}
- Daily hours: ${input.dailyAvailableHours}
- Computer environment: macOS. ${zh ? "安装、终端命令、路径、快捷键和软件配置必须默认按 Mac 修正。" : "Installation, terminal commands, paths, shortcuts, and setup must be corrected for Mac by default."}

${zh ? "原始教案" : "Original lesson plan"}:
${markdown.slice(0, 50000)}
`;
}

function buildLocalMarkdownFallback(input: GenerateStudyPlanInput, dayNumber: number) {
  const zh = input.preferredLanguage === "zh";
  const hours = input.dailyAvailableHours;
  const topic = input.topic || (zh ? "当前主题" : "current topic");
  const search = encodeURIComponent(`${topic} ${input.goal} official tutorial course GitHub`);
  const github = encodeURIComponent(topic);

  if (!zh) {
    return `# Day ${dayNumber}: Recovery Lesson Plan for ${topic}

## Goal
Build a usable entry point for ${topic}. By the end of today, you should have one trusted main resource, one notes file, one small hands-on artifact, and a clear list of questions.

## Time Allocation (${hours} hours)

| Block | Task | Time |
|---|---|---|
| 1 | Pick a primary resource and skim its table of contents | 45 min |
| 2 | Read the first beginner section carefully | 90 min |
| 3 | Study one concrete course page or video segment | 45 min |
| 4 | Reproduce one tiny example or write one concept note | 90 min |
| 5 | Self-test and save deliverables | 30 min |

## Resources
- [Google precise search](https://www.google.com/search?q=${search}) - Open this first. Prefer official documentation, university course pages, or well-maintained tutorials.
- [GitHub repository search](https://github.com/search?q=${github}&type=repositories) - Use it only to inspect README files and examples.
- [MIT Missing Semester: The Shell](https://missing.csail.mit.edu/2020/course-shell/) - Use this for macOS Terminal and shell basics. Reproduce the examples in Terminal instead of browsing random videos.

## Step-by-Step Plan
1. Create a folder named \`study-day-${dayNumber}\`.
2. Create \`notes.md\`.
3. Open the Google search link only if the exact resources above do not cover today's topic. Done when you can explain why the chosen source is more reliable than a random blog.
4. Read the first beginner section. Write 5 keywords, 3 things you understand, and 3 questions.
5. Open the MIT Missing Semester page and reproduce 5 commands in macOS Terminal. Pause after each example and write what changed or what was printed.
6. If the topic involves code, first write the exercise requirement, then hints, then your own attempt, and only then compare with a reference answer. If it is theory, solve a worked example before reading the answer.
7. Save the final notes and write tomorrow's open questions.

## Exercise Format
1. Problem: write what you need to build or answer.
2. Hint: write one clue, not the whole answer.
3. Reference answer: read this only after trying for 10 minutes.

## Completion Criteria
- You have a primary resource link.
- You have notes with keywords and questions.
- You produced one visible artifact: code, solved example, diagram, or summary.

## Checklist
- [ ] I chose one reliable primary resource.
- [ ] I wrote notes instead of only reading passively.
- [ ] I created one small artifact.
- [ ] I wrote three self-test questions.

## Self-Test Questions
1. What is the central idea of today's topic?
2. Which part is still unclear?
3. What would I do first tomorrow?

## Daily Recap
- Today you selected a reliable resource, created notes, used macOS Terminal or a local file, and produced one visible artifact.
- Review checklist: resource link, 5 keywords, 3 questions, one exercise attempt, one reference comparison.`;
  }

  return `# 第 ${dayNumber} 天学习教案：${topic} 的可执行入门日

## 今日目标
今天先不要追求“全部学完”，而是建立一个不会迷路的学习入口。结束时你应该拥有：一个可信主资源、一份笔记、一个小练习或例题、三个不会的问题。

## 时间分配（${hours} 小时）

| 时间块 | 内容 | 时长 |
|---|---|---|
| 1 | 选择主资源，浏览目录 | 45 分钟 |
| 2 | 精读第一个入门章节或讲义小节 | 90 分钟 |
| 3 | 学一个具体课程页面或视频片段并暂停复述 | 45 分钟 |
| 4 | 做一个最小练习：代码、推导、概念图或例题 | 90 分钟 |
| 5 | 自测、整理笔记、保存交付物 | 30 分钟 |

## 资源
- [Google 精确搜索：${topic}](https://www.google.com/search?q=${search})：先打开它，优先选择官方文档、大学课程、公开讲义、维护良好的教程。
- [GitHub 搜索：${topic}](https://github.com/search?q=${github}&type=repositories)：只看 README、examples、最近维护情况，不要一上来克隆大项目。
- [MIT Missing Semester：Shell 工具课](https://missing.csail.mit.edu/2020/course-shell/)：适合 macOS Terminal / Linux 命令入门。今天只看 Shell 章节中的命令示例，并在 Mac 终端复现。

## 详细步骤
1. 在电脑上新建文件夹 \`study-day-${dayNumber}\`。
2. 在里面新建 \`notes.md\`，写上标题“Day ${dayNumber} - ${topic}”。
3. 如果上面的具体资源不能覆盖今天主题，再打开 Google 搜索链接补一个主资源。完成标准：你能写出“为什么我选它，而不是随机博客”。
4. 阅读主资源的目录和第一个入门章节。不要整站乱点，只读今天相关的小节。
5. 在笔记里写 5 个关键词、3 个已经懂的点、3 个不懂的问题。
6. 打开 MIT Missing Semester 页面，先读命令示例，再在 macOS Terminal 里复现 5 条命令。每复现一条，就写一句“它改变了什么/显示了什么”。
7. 如果今天主题涉及代码：先写题目要求，再写提示，再写自己的尝试，最后才看参考答案；如果是理论：先自己做例题，再对答案。
8. 最后用 5 句话总结今天学到的东西，并写下明天最应该继续的问题。

## 阅读任务
- 阅读你选择的主资源的目录、介绍部分、第一个入门小节。
- 把所有新术语写到 \`notes.md\`，每个术语后面写一句自己的解释。
- 如果遇到公式，用普通语言解释每个符号代表什么，例如 P(y|x) 表示给定 x 时 y 的概率。

## 视频任务
- 今天优先使用上面的 MIT Missing Semester 页面，不要自己刷视频。
- 如果你确实想看视频，使用课程页面中的 lecture video，而不是随机搜索结果。
- 每个例子暂停一次，写下“输入是什么、输出是什么、这个例子说明什么”。

## 实践/代码任务
- 如果是代码主题：先在 \`notes.md\` 写“题目要求”，再创建 \`scratch_day_${dayNumber}.py\` 或对应语言文件，写一个最小例子并运行。
- 参考答案或代码必须放在你自己尝试之后。不要直接照抄。
- 如果是理论主题：创建 \`worked_example.md\`，先自己完整写一个例题或概念图，再写“参考答案对照”。
- 完成标准：你能把这个小成果拿给别人看，而不是只说“我看过了”。

## 检查清单
- [ ] 我选了一个可信主资源，并保存了链接。
- [ ] 我写了至少 5 个关键词和 3 个问题。
- [ ] 我完成了一个小练习、例题、代码文件或概念图。
- [ ] 我写了今天的 5 句话总结。

## 自测问题
1. 今天这个主题最核心的一句话是什么？
2. 我选择的主资源为什么可靠？
3. 如果明天继续学，我最该补哪一个缺口？

## 今日交付物
- \`study-day-${dayNumber}/notes.md\`
- 一个小练习、代码文件、例题或概念图
- 明天要继续追的问题列表

## 今日总结 / 复习提纲
- 今天你应该完成了：选择主资源、记录关键词、在 macOS Terminal 或本地文件中做一个练习、写出 3 个不懂的问题。
- 复习时按这个顺序看：1. 今日目标；2. 资源链接；3. 你自己的尝试；4. 参考答案对照；5. 明天要继续的问题。
- 如果只复习 5 分钟：读 5 个关键词、1 个练习题目、1 个错误或卡住点。`;
}

async function generateReviewedMarkdownDay(input: GenerateStudyPlanInput, dayNumber: number) {
  const firstDraft = await callOpenAICompatible(buildMarkdownDayPrompt(input, dayNumber), { json: false });
  let reviewed = await callOpenAICompatible(buildReviewMarkdownDayPrompt(input, dayNumber, firstDraft), { json: false });
  if (!hasEnoughDetail(reviewed)) {
    reviewed = await callOpenAICompatible(buildReviewMarkdownDayPrompt(input, dayNumber, `${reviewed}\n\nThe previous version is still too short or missing links. Rewrite it with much more detail.`), { json: false });
  }
  return hasEnoughDetail(reviewed) ? reviewed : buildLocalMarkdownFallback(input, dayNumber);
}

function markdownToStudyDay(input: GenerateStudyPlanInput, markdown: string, dayNumber: number): GeneratedDayInput {
  const zh = input.preferredLanguage === "zh";
  const firstHeading = markdown.match(/^#{1,3}\s+(.+)$/m)?.[1]?.trim();
  const title = firstHeading || (zh ? `第 ${dayNumber} 天：详细学习教案` : `Day ${dayNumber}: Detailed study plan`);
  const plain = markdown.replace(/^#{1,6}\s+/gm, "").replace(/\*\*/g, "").trim();
  const goal = plain.split(/\n+/).find((line) => line.trim().length > 20)?.trim() || (zh ? "按照今日教案一步一步完成学习任务。" : "Follow today's lesson plan step by step.");
  const urls = extractUrls(markdown).slice(0, 8);
  const fallbackQuery = encodeURIComponent(`${input.topic} ${input.goal} official tutorial GitHub course`);
  const resources = (urls.length ? urls : [
    { title: zh ? "Google 精确搜索主题权威资源" : "Precise Google search for authoritative resources", url: `https://www.google.com/search?q=${fallbackQuery}`, context: "" },
    { title: zh ? "GitHub 示例项目搜索" : "GitHub example search", url: `https://github.com/search?q=${encodeURIComponent(input.topic)}&type=repositories`, context: "" },
    { title: zh ? "MIT Missing Semester：Shell 与工具基础" : "MIT Missing Semester: shell and tools", url: "https://missing.csail.mit.edu/2020/course-shell/", context: "" }
  ]).map((link, index) => {
    const resourceTitle = (link.title || link.url.replace(/^https?:\/\//, "") || (zh ? `资源 ${index + 1}` : `Resource ${index + 1}`)).replace(/https?:\/\/\S+/g, "").trim() || link.url.replace(/^https?:\/\//, "");
    return {
      id: randomUUID(),
      type: link.url.includes("github.com") ? "github" as const : link.url.includes("youtube.com") || link.url.includes("bilibili.com") ? "video" as const : "webpage" as const,
      title: resourceTitle,
      url: link.url,
      instruction: link.context && link.context.length > 20
        ? link.context.slice(0, 420)
        : zh
          ? `用途：辅助完成今天关于“${resourceTitle}”的任务。怎么用：只看和今日教案相关的小节，提取命令、函数、概念或例子。产出：在笔记中写 3 条要点和 1 个你亲手做过的动作。`
          : `Purpose: support today's task about "${resourceTitle}". Use only the section relevant to the lesson plan, extract commands/APIs/concepts/examples, and write 3 notes plus 1 action you reproduced.`,
      estimatedMinutes: index === 0 ? 45 : 30
    };
  });

  return {
    day: dayNumber,
    title,
    goal,
    estimatedMinutes: Math.round(input.dailyAvailableHours * 60),
    resources,
    steps: [markdown],
    readingTasks: [zh ? "阅读任务已写在上方 Markdown 教案中：按教案指定资源、章节和笔记要求执行。" : "Reading tasks are included in the Markdown lesson plan above; follow its resources, sections, and note requirements."],
    videoTasks: [zh ? "视频任务已写在上方 Markdown 教案中：按教案指定链接、时间段和复现要求执行。" : "Video tasks are included in the Markdown lesson plan above; follow its links, timestamps, and reproduction requirements."],
    codeTasks: [zh ? "实践/代码任务已写在上方 Markdown 教案中：按教案创建文件、运行命令并保存结果。" : "Practice/code tasks are included in the Markdown lesson plan above; create files, run commands, and save results as instructed."],
    checklist: [
      zh ? "我已经按 Markdown 教案完成今日所有明确步骤" : "I completed all explicit steps in the Markdown lesson plan",
      zh ? "我保存了今日交付物、笔记或代码结果" : "I saved today's deliverables, notes, or code results",
      zh ? "我回答了教案里的自测问题" : "I answered the self-test questions in the lesson plan"
    ],
    selfTestQuestions: [zh ? "按照今日教案，自测问题写在上方 Markdown 中；如果没有，请自己补 3 个能检验今天内容的问题。" : "Self-test questions are in the Markdown plan above; if missing, write 3 questions that test today's content."],
    deliverables: [zh ? "按上方 Markdown 教案要求保存的笔记、代码、截图、实验记录或 README 片段。" : "Notes, code, screenshots, experiment logs, or README snippets requested by the Markdown lesson plan."]
  };
}

function extractJsonLike(content: string) {
  const trimmed = content.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
  return trimmed.startsWith("{")
    ? trimmed
    : trimmed.slice(Math.max(0, trimmed.indexOf("{")), trimmed.lastIndexOf("}") + 1);
}

function parseJsonObjectLocal<T>(content: string): T {
  const jsonLike = extractJsonLike(content);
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

async function parseJsonObject<T>(content: string, repairContext: string): Promise<T> {
  try {
    return parseJsonObjectLocal<T>(content);
  } catch (initialError) {
    const repairedContent = await callOpenAICompatible(`Repair this malformed JSON into valid JSON only. Do not add commentary. Preserve all useful user-facing content, Chinese text, URLs, LaTeX, arrays, and object keys. If an array item is malformed, turn it into a string instead of dropping it.

Expected shape/context:
${repairContext}

Malformed JSON/content:
${content.slice(0, 50000)}
`);

    try {
      return parseJsonObjectLocal<T>(repairedContent);
    } catch {
      throw initialError;
    }
  }
}

function repairCommonJsonEscapes(value: string) {
  return value
    .replace(/[“”]/g, "\"")
    .replace(/[‘’]/g, "'")
    .replace(/,\s*([}\]])/g, "$1")
    .replace(/\\(?!["\\/bfnrtu])/g, "\\\\");
}

type GeneratedDayInput = Omit<Partial<StudyDay>, "checklist"> & { checklist?: string[] };

function fallbackGeneratedDays(input: GenerateStudyPlanInput): GeneratedDayInput[] {
  const zh = input.preferredLanguage === "zh";

  return Array.from({ length: Math.max(1, Math.min(input.durationDays, 7)) }, (_, index) => {
    const day = index + 1;
    return {
      day,
      title: zh ? `第 ${day} 天：AI 输出修复后占位计划` : `Day ${day}: AI output recovery plan`,
      goal: zh
        ? `AI 返回的计划内容语法不完整，系统已保存一个可执行占位日，避免页面中断。请点击“生成/调整后续 7 天”或占位日上的“生成 Day 起 7 天”重试生成更完整内容。`
        : `The AI returned malformed JSON, so the app saved a usable placeholder instead of breaking the page. Use AI adjust future plan to retry.`,
      estimatedMinutes: Math.round(input.dailyAvailableHours * 60),
      resources: [
        {
          id: randomUUID(),
          type: "webpage",
          title: zh ? "Google 精确搜索当前主题" : "Precise Google search for this topic",
          url: `https://www.google.com/search?q=${encodeURIComponent(`${input.topic} ${input.goal} tutorial official documentation`)}`,
          instruction: zh ? "打开搜索结果，优先选择官方文档、大学课程、GitHub 示例或权威教程。" : "Open results and prioritize official docs, university courses, GitHub examples, or reputable tutorials.",
          estimatedMinutes: 30
        },
        {
          id: randomUUID(),
          type: "video",
          title: zh ? "YouTube/Bilibili 视频检索" : "YouTube video search",
          url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${input.topic} beginner tutorial project`)}`,
          instruction: zh ? "选择时长适中、目录清晰的视频；暂停复现每个示例。" : "Choose a clear tutorial with chapters; pause and reproduce each example.",
          estimatedMinutes: 45
        },
        {
          id: randomUUID(),
          type: "github",
          title: zh ? "GitHub 示例检索" : "GitHub example search",
          url: `https://github.com/search?q=${encodeURIComponent(input.topic)}&type=repositories`,
          instruction: zh ? "找 README 清楚、最近维护、star 或 fork 较多的示例项目。" : "Find examples with clear README, recent maintenance, and meaningful stars/forks.",
          estimatedMinutes: 30
        }
      ],
      steps: [
        zh ? `操作：恢复今天的学习入口。步骤：1. 阅读本占位说明；2. 打开资源区的官方/搜索链接；3. 选择一个最权威资源作为今天主线；4. 写下“今天要完成的 3 个可验证动作”。完成标准：你有一个明确资源、一个笔记文件和一个可执行任务清单。保存/提交：notes/day${day}-recovery.md。` : `Action: recover today's study entry point. Steps: 1. Read this recovery note. 2. Open the official/search resources. 3. Pick the best source as today's spine. 4. Write three verifiable actions. Done when: you have one source, one notes file, and one executable task list. Save: notes/day${day}-recovery.md.`,
        zh ? `操作：重新触发 AI 规划。步骤：1. 在“后续规划反馈”里写“请重新生成详细计划，上一轮输出损坏”；2. 点击“生成/调整后续 7 天”；3. 等进度条完成。完成标准：新的 Day ${day} 任务包含详细步骤、资源、完成标准。保存/提交：无需提交代码。` : `Action: retry AI planning. Steps: 1. In future plan feedback, write that the previous output was malformed and needs detailed regeneration. 2. Click generate/adjust next 7 days. 3. Wait for completion. Done when: the new day has detailed steps, resources, and acceptance criteria.`
      ],
      readingTasks: [
        zh ? `资料：资源区第一个搜索链接。步骤：优先打开官方文档或大学课程页面，阅读目录和入门章节。完成标准：写下 5 个关键词、3 个你已经会的点、3 个不会的点。` : `Resource: first search link. Steps: prioritize official docs or university course pages, read the table of contents and beginner section. Done when: write 5 keywords, 3 known points, and 3 unknown points.`
      ],
      videoTasks: [
        zh ? `视频：资源区视频搜索链接。步骤：选择一个不超过 60 分钟且有章节的视频，观看前 15-25 分钟，暂停复现第一个例子。完成标准：笔记里有视频标题、链接、3 条要点和一个复现实验。` : `Video: video search link. Steps: choose a chaptered video under 60 minutes, watch 15-25 minutes, and reproduce the first example. Done when: notes include title, link, 3 points, and one reproduction.`
      ],
      codeTasks: [
        zh ? `如果今天主题涉及代码：创建 scratch/day${day}.py。步骤：1. 写一个最小可运行例子；2. 用 print 输出关键中间结果；3. 在文件顶部写注释说明输入、输出和运行命令。完成标准：运行 python scratch/day${day}.py 不报错。` : `If the topic involves code: create scratch/day${day}.py. Steps: 1. Write one minimal runnable example. 2. Print key intermediate results. 3. Add comments for input, output, and command. Done when: python scratch/day${day}.py runs without errors.`
      ],
      checklist: [
        zh ? "已选择一个权威主资源并记录链接" : "Selected one authoritative primary resource and saved the link",
        zh ? "已写下今天的关键词、已会内容和不会内容" : "Wrote keywords, known points, and unknown points",
        zh ? "已重新触发 AI 详细规划或写下手动学习清单" : "Retried AI detailed planning or wrote a manual study checklist"
      ],
      selfTestQuestions: [
        zh ? "如果只能用 3 句话解释今天主题，我会怎么说？" : "If I had to explain today's topic in 3 sentences, what would I say?",
        zh ? "我选择的资源为什么比随机博客更可靠？" : "Why is my selected resource more reliable than a random blog?"
      ],
      deliverables: [
        zh ? `notes/day${day}-recovery.md，包含资源链接、关键词、不会的问题和下一步计划。` : `notes/day${day}-recovery.md with resource links, keywords, open questions, and next plan.`
      ],
      adjustmentNote: zh
        ? "AI 返回格式不稳定，系统已自动保存可执行占位内容，避免页面中断。你可以直接点击“生成/调整后续 7 天”重新生成这一段。"
        : "AI returned an unstable format, so the app saved usable fallback content instead of interrupting the page. Click AI adjust future plan to regenerate this section."
    };
  });
}

export const openAICompatibleProvider: AIProvider = {
  async generateStudyPlan(input: GenerateStudyPlanInput): Promise<StudyPlan> {
    const now = new Date().toISOString();
    const projectId = randomUUID();
    const generatedDays: GeneratedDayInput[] = [];

    for (let day = 1; day <= Math.max(1, input.durationDays); day += 1) {
      try {
        const markdown = await generateReviewedMarkdownDay(input, day);
        generatedDays.push(markdownToStudyDay(input, markdown, day));
      } catch {
        generatedDays.push(...fallbackGeneratedDays({ ...input, durationDays: 1 }).map((item) => ({ ...item, day })));
      }
    }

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
      days: normalizeGeneratedDays(projectId, generatedDays, input.dailyAvailableHours * 60)
    };
  },

  async summarizeDocument(input: SummarizeDocumentInput): Promise<DocumentSummary> {
    const content = await callOpenAICompatible(
      `Summarize this learning material for study planning. Return valid JSON: {"summary":"...","keywords":["..."]}.
File: ${input.fileName}
Text:
${input.text.slice(0, 12000)}`
    );
    try {
      return await parseJsonObject<DocumentSummary>(content, `{"summary":"...","keywords":["..."]}`);
    } catch {
      return {
        summary: input.text.slice(0, 1500) || `Uploaded material: ${input.fileName}`,
        keywords: []
      };
    }
  },

  async adjustPlan(input: AdjustPlanInput): Promise<AdjustedPlan> {
    if (!input.nextDay) {
      return { suggestion: input.preferredLanguage === "zh" ? "这是最后一天，不需要调整后续计划。" : "This is the final day; no next day to adjust." };
    }

    const zh = input.preferredLanguage === "zh";
    try {
      const firstDraft = await callOpenAICompatible(`${zh ? "你是一个极其细致、耐心的中文学习教练。" : "You are an extremely detailed and patient study coach."}

${zh ? "根据用户今天的完成反馈，重写明天的学习教案。" : "Rewrite tomorrow's lesson plan based on today's completion feedback."}

${zh ? "重要：不要返回 JSON。直接返回 Markdown 教案。格式自由，但必须非常具体、一步一步、能让新手照着做。" : "Important: do not return JSON. Return a Markdown lesson plan. The format is flexible, but it must be very concrete and step-by-step."}

${zh ? "项目信息" : "Project"}:
${JSON.stringify(input.project ?? {}, null, 2)}

${zh ? "用户设备环境" : "User computer environment"}:
macOS. ${zh ? "所有安装、终端命令、路径、快捷键和软件配置默认按 Mac 写。" : "Write installation, terminal commands, paths, shortcuts, and software setup for Mac by default."}

${zh ? "今天完成情况" : "Completed day"}:
${JSON.stringify(input.completedDay, null, 2)}

${zh ? "当前明天计划" : "Current next day"}:
${JSON.stringify(input.nextDay, null, 2)}

${zh ? "用户反馈" : "User feedback"}:
${input.userReflection || (zh ? "用户没有填写额外反馈，请根据完成率、难度和用时调整。" : "No extra feedback; adjust based on completion, difficulty, and time spent.")}

${zh ? "要求" : "Requirements"}:
- ${zh ? "尊重用户反馈。如果用户说太简单、已经会了、不喜欢，就替换成更合适内容。" : "Respect user feedback. If the user says it is too easy, already known, or disliked, replace it with more appropriate content."}
- ${zh ? "写清楚每一步：打开哪里、读哪一节、写哪个文件、运行什么命令、做到什么算完成。" : "For every step, say where to open, which section to read, which file to write, which command to run, and what counts as done."}
- ${zh ? "包含优质资源链接、阅读任务、视频任务、实践/代码任务、检查清单、自测问题、交付物、今日总结/复习提纲。" : "Include high-quality links, reading tasks, video tasks, practice/code tasks, checklist, self-test questions, deliverables, and daily recap/review outline."}
- ${zh ? "视频尽量给具体视频或具体课程页，不要让用户自己从搜索结果里挑；如果只能给搜索链接，必须指定应该找的标题、频道、时长和筛选标准。" : "Videos should be specific video/course URLs when possible; do not make the user choose from search results. If search is unavoidable, specify exact title, channel, duration, and selection criteria."}
- ${zh ? "实践题必须先给题目/任务要求，再给提示，最后才给参考答案或代码。不要直接给答案让用户照抄。" : "Practice must give problem statement first, then hints, then reference answer/code. Do not give only copyable answers."}
- ${zh ? "不要输出泛泛建议，不要只写大纲。" : "Do not output generic advice or only an outline."}
`, { json: false });
      const reviewInput = {
        topic: input.project?.topic || input.nextDay.title,
        goal: input.project?.goal || input.nextDay.goal,
        currentLevel: input.project?.currentLevel || "",
        durationDays: 1,
        dailyAvailableHours: input.nextDay.estimatedMinutes / 60,
        preference: input.project?.preference,
        preferredLanguage: input.preferredLanguage
      };
      const reviewedDraft = await callOpenAICompatible(buildReviewMarkdownDayPrompt(reviewInput, input.nextDay.day, firstDraft), { json: false });
      const markdown = hasEnoughDetail(reviewedDraft)
        ? reviewedDraft
        : buildLocalMarkdownFallback(reviewInput, input.nextDay.day);

      const normalized = normalizeGeneratedDays(
        input.nextDay.projectId,
        [{ ...markdownToStudyDay({
          topic: input.project?.topic || input.nextDay.title,
          goal: input.project?.goal || input.nextDay.goal,
          currentLevel: input.project?.currentLevel || "",
          durationDays: 1,
          dailyAvailableHours: input.nextDay.estimatedMinutes / 60,
          preference: input.project?.preference,
          preferredLanguage: input.preferredLanguage
        }, markdown, input.nextDay.day), day: input.nextDay.day }],
        input.nextDay.estimatedMinutes
      )[0];

      return {
        suggestion: zh ? "AI 已用自由 Markdown 教案重写明天计划。" : "AI rewrote tomorrow with a freeform Markdown lesson plan.",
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
    } catch {
      // Fall back to the older JSON path below if Markdown generation itself fails.
    }

    const content = await callOpenAICompatible(`You are an adaptive study coach.
Use the user's completion feedback to rewrite the next day's plan so it is specific, useful, and not generic.
The user wants an AI learning coach, not a todo list. Rewrite tomorrow so the user can follow it step by step without searching or deciding what to do.

Language: ${zh ? "Simplified Chinese" : "English"}
User computer environment: macOS. Write installation, terminal commands, paths, shortcuts, and software setup for Mac by default.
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
- Extreme detail is required. The user wants long, procedural instructions. Every task string must include concrete action, numbered micro-steps, completion standard, and saved artifact/evidence.
- A rewritten next day should usually contain 8-14 steps for a multi-hour study block. Do not compress a 4-6 hour day into 3 short bullets.
- Prefer this task-string style in Chinese output: "操作：... 步骤：1. ... 2. ... 3. ... 完成标准：... 保存/提交：..."
- Prefer this task-string style in English output: "Action: ... Steps: 1. ... 2. ... 3. ... Done when: ... Save/submit: ..."
- Every nextDay must include at least 3 resources with clickable URLs. Prefer official docs, reputable tutorials, papers, GitHub repos, or exact YouTube/Bilibili/search URLs. Do not return resources without url.
- Resource quality matters. Prefer, in this order: official documentation/course notes; canonical GitHub repos/examples; reputable university/open course pages; well-known tutorials/books; papers or technical reports when appropriate; then video/search links.
- Combine sources across platforms when useful: official docs, GitHub, arXiv/papers, university courses, Real Python/MDN/PyTorch/Hugging Face/etc., YouTube, Bilibili, Google search, and domain-specific websites.
- Avoid random low-quality blogs unless the query is niche and the instruction explains why it is useful.
- For each resource, explain why this resource is selected and exactly what the learner should extract from it.
- For videos, prefer a specific known video URL or a specific course page. Do not say "choose one video". If you must use a search URL, name the exact title/channel/duration the learner should pick.
- If you do not know one exact non-video URL, use a search URL with a specific query, for example "https://www.google.com/search?q=...".
- Resource objects must use this exact shape: {"type":"webpage|video|github|pdf|ppt|code|paper","title":"human title","url":"https://...","instruction":"read/watch exactly which section, timestamp, file, function, or page","estimatedMinutes":30}.
- Reading tasks must name the resource, section/page/file, and exact concepts/APIs/functions/classes to extract.
- Video tasks must name URL/search URL, result/part/timestamp, and what to reproduce after watching.
- Code tasks must include file names, function/class/API names, expected behavior, and code skeletons when useful.
- Practice/code tasks must present the problem statement first, then hints, and only then reference solution/code. Do not make the learner copy an answer without knowing the task.
- If asking for code, specify commands to run, expected terminal output or behavior, and at least one manual test.
- Include a detailed daily recap/review outline that lists what the learner did, what artifacts were created, and how to review in 5 minutes.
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

    let parsed: { suggestion?: string; nextDay?: Partial<StudyDay> };
    try {
      parsed = await parseJsonObject<{ suggestion?: string; nextDay?: Partial<StudyDay> }>(
        content,
        `{"suggestion":"...","nextDay":{"title":"...","goal":"...","estimatedMinutes":240,"resources":[],"steps":[],"readingTasks":[],"videoTasks":[],"codeTasks":[],"checklist":[],"selfTestQuestions":[],"deliverables":[],"adjustmentNote":"..."}}`
      );
      if (!parsed.nextDay) throw new Error("AI JSON did not contain nextDay.");
    } catch (error) {
      parsed = {
        suggestion: zh ? "AI 返回格式不稳定，系统已保留明天计划并加入恢复说明。" : "AI returned unstable JSON; the app preserved tomorrow's plan with a recovery note.",
        nextDay: {
          ...input.nextDay,
          adjustmentNote:
            (input.nextDay.adjustmentNote ? `${input.nextDay.adjustmentNote}\n` : "") +
            (zh
              ? `AI 调整输出 JSON 无法解析，已避免页面报错。请稍后重新点击调整。错误：${error instanceof Error ? error.message : "unknown"}`
              : `AI adjustment JSON was malformed; the page was protected. Retry later. Error: ${error instanceof Error ? error.message : "unknown"}`)
        }
      };
    }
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
