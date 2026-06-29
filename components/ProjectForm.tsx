"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/i18n";

export function ProjectForm({ locale }: { locale: Locale }) {
  const zh = locale === "zh";
  const router = useRouter();
  const [durationMode, setDurationMode] = useState<"manual" | "ai">("ai");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  async function onSubmit(formData: FormData) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    formData.set("durationMode", durationMode);
    formData.set("durationDays", durationMode === "ai" ? "" : String(formData.get("durationDays") || 28));
    formData.set("templateKey", "");
    formData.set("locale", locale);

    let response: Response;
    let data: { project?: { id: string }; error?: string; ai?: { used?: boolean; pending?: boolean; error?: string }; materials?: unknown[] } = {};
    try {
      response = await fetch("/api/projects", {
        method: "POST",
        body: formData
      });
      const text = await response.text();
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = { error: text || (zh ? "服务器返回了无效响应" : "Server returned an invalid response") };
      }
    } catch (error) {
      submittingRef.current = false;
      setSubmitting(false);
      alert(error instanceof Error ? error.message : zh ? "创建项目失败" : "Failed to create project");
      return;
    }

    if (response.ok && data.project) {
      if (data.ai && !data.ai.used) {
        if (!data.ai.pending) {
          alert(
            zh
              ? `AI 规划没有成功，已先创建通用 fallback。原因：${data.ai.error || "请检查 Settings 里的 AI 配置"}`
              : `AI planning did not complete, so a generic fallback was created. Reason: ${data.ai.error || "check AI settings"}`
          );
        }
      }
      router.push(`/projects/${data.project.id}?generate=1`);
      router.refresh();
    } else {
      submittingRef.current = false;
      setSubmitting(false);
      alert(data.error || (zh ? "创建项目失败" : "Failed to create project"));
    }
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <form action={onSubmit} className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="space-y-2">
          <span className="text-sm font-medium">{zh ? "项目标题" : "Project title"}</span>
          <input
            name="title"
            required
            placeholder={zh ? "例如：AI Systems Engineer 职业前景规划" : "Example: AI Systems Engineer career roadmap"}
            className="focus-ring w-full rounded-md border border-line bg-white px-3 py-2"
          />
        </label>
        <label className="space-y-2">
          <span className="text-sm font-medium">{zh ? "学习主题" : "Topic"}</span>
          <input
            name="topic"
            required
            placeholder={zh ? "例如：机器人 AI、统计学习、LLM Agent、课程复习" : "Example: robotics AI, statistical learning, LLM agents, course review"}
            className="focus-ring w-full rounded-md border border-line bg-white px-3 py-2"
          />
        </label>
      </div>

      <label className="space-y-2 block">
        <span className="text-sm font-medium">{zh ? "学习目标" : "Goal"}</span>
        <textarea
          name="goal"
          required
          rows={5}
          placeholder={zh ? "把你的目标随便写长一点也可以：想达到什么水平、用于找工作/科研/考试、哪些内容已经会了、哪些不想学、希望每天怎么安排。" : "Write freely: target level, job/research/exam purpose, what you already know, what to skip, and how you want each day arranged."}
          className="focus-ring w-full rounded-md border border-line bg-white px-3 py-2"
        />
      </label>

      <label className="space-y-2 block">
        <span className="text-sm font-medium">{zh ? "当前水平" : "Current level"}</span>
        <textarea
          name="currentLevel"
          required
          rows={2}
          placeholder={zh ? "例如：Python 能写小脚本，数学基础一般，没系统做过项目。" : "Example: can write small Python scripts, math is average, no systematic project experience."}
          className="focus-ring w-full rounded-md border border-line bg-white px-3 py-2"
        />
      </label>

      <div className="grid gap-4 md:grid-cols-3">
        <label className="space-y-2">
          <span className="text-sm font-medium">{zh ? "学习天数" : "Duration days"}</span>
          <select
            value={durationMode}
            onChange={(event) => setDurationMode(event.target.value as "manual" | "ai")}
            className="focus-ring w-full rounded-md border border-line bg-white px-3 py-2"
          >
            <option value="ai">{zh ? "让系统先估算" : "Estimate for me"}</option>
            <option value="manual">{zh ? "我手动填写" : "I will choose"}</option>
          </select>
          <input
            name="durationDays"
            type="number"
            min={1}
            max={365}
            defaultValue={28}
            disabled={durationMode === "ai"}
            className="focus-ring w-full rounded-md border border-line bg-white px-3 py-2"
          />
          <span className="block text-xs text-slate-500">
            {durationMode === "ai"
              ? zh ? "默认由系统先估算天数，进入项目后自动启动 AI 详细规划。" : "By default, the app estimates duration and then starts AI planning on the project page."
              : zh ? "只有你明确知道学习周期时才需要手动填写。" : "Use manual duration only when you already know the learning period."}
          </span>
        </label>
        <label className="space-y-2">
          <span className="text-sm font-medium">{zh ? "每天小时数" : "Hours per day"}</span>
          <input
            name="dailyAvailableHours"
            type="number"
            min={0.25}
            step={0.25}
            defaultValue={4}
            className="focus-ring w-full rounded-md border border-line bg-white px-3 py-2"
          />
        </label>
        <label className="space-y-2">
          <span className="text-sm font-medium">{zh ? "开始日期" : "Start date"}</span>
          <input
            name="startDate"
            type="date"
            defaultValue={today}
            className="focus-ring w-full rounded-md border border-line bg-white px-3 py-2"
          />
        </label>
      </div>

      <label className="space-y-2 block">
        <span className="text-sm font-medium">{zh ? "偏好" : "Preference"}</span>
        <select name="preference" className="focus-ring w-full rounded-md border border-line bg-white px-3 py-2">
          <option value={zh ? "平衡练习、代码、复习和科研/求职准备" : "balanced practice, code, review, and job/research readiness"}>{zh ? "平衡型" : "Balanced"}</option>
          <option value={zh ? "代码更多，偏项目实践" : "code-heavy project-oriented"}>{zh ? "代码多一点" : "Code-heavy"}</option>
          <option value={zh ? "理论更多，认真做笔记" : "theory-heavy with careful notes"}>{zh ? "理论多一点" : "Theory-heavy"}</option>
          <option value={zh ? "考试导向，重视回忆和复习" : "exam-oriented with recall and review"}>{zh ? "考试导向" : "Exam-oriented"}</option>
          <option value={zh ? "项目导向，每天有交付物" : "project-oriented with deliverables"}>{zh ? "项目导向" : "Project-oriented"}</option>
        </select>
      </label>

      <section className="rounded-lg border border-line bg-white p-4">
        <h2 className="font-medium">{zh ? "学习资料（可选）" : "Learning materials (optional)"}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {zh
            ? "可以在创建项目时先上传课程 PDF、PPTX、DOCX、笔记或 Markdown。项目创建后会先后台转录资料，AI 规划会使用这些资料，不用创建后再规划第二次。"
            : "Upload PDFs, PPTX, DOCX, notes, or Markdown before creating the project. The app will transcribe them in the background and use them for AI planning."}
        </p>
        <input
          name="materials"
          type="file"
          multiple
          accept=".pdf,.pptx,.docx,.txt,.md"
          className="focus-ring mt-3 w-full rounded-md border border-line bg-white px-3 py-2 text-sm"
        />
      </section>

      <section className="rounded-lg border border-line bg-white p-4">
        <h2 className="font-medium">{zh ? "AI 规划方式" : "AI planning mode"}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {zh
            ? "新项目默认使用 AI 生成可复用学习计划。创建后会进入项目页并自动启动详细规划；如果上传了资料，会先等资料转录完成再规划。"
            : "New projects use AI-generated reusable plans by default. After creation, the project page starts detailed planning automatically; uploaded materials are transcribed first."}
        </p>
      </section>

      <div className="flex justify-end">
        <button
          disabled={submitting}
          className="rounded-md bg-pine px-5 py-2.5 text-sm font-medium text-white hover:bg-[#12564b] disabled:opacity-60"
        >
          {submitting ? (zh ? "创建中..." : "Creating...") : (zh ? "创建学习项目" : "Create learning project")}
        </button>
      </div>
    </form>
  );
}
