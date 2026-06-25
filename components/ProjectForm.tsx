"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import type { Locale } from "@/lib/i18n";

export function ProjectForm({ locale }: { locale: Locale }) {
  const zh = locale === "zh";
  const router = useRouter();
  const [templateKey, setTemplateKey] = useState("pytorch-28-day");
  const [durationMode, setDurationMode] = useState<"manual" | "ai">("manual");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  async function onSubmit(formData: FormData) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    formData.set("durationMode", durationMode);
    formData.set("durationDays", durationMode === "ai" ? "" : String(formData.get("durationDays") || 28));
    formData.set("templateKey", templateKey || "");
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
      router.push(`/projects/${data.project.id}${templateKey ? "" : "?generate=1"}`);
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
            defaultValue={zh ? "PyTorch 深度学习代码训练营" : "PyTorch Deep Learning Bootcamp"}
            className="focus-ring w-full rounded-md border border-line bg-white px-3 py-2"
          />
        </label>
        <label className="space-y-2">
          <span className="text-sm font-medium">{zh ? "学习主题" : "Topic"}</span>
          <input
            name="topic"
            required
            defaultValue={zh ? "PyTorch 和深度学习代码" : "PyTorch and deep learning coding"}
            className="focus-ring w-full rounded-md border border-line bg-white px-3 py-2"
          />
        </label>
      </div>

      <label className="space-y-2 block">
        <span className="text-sm font-medium">{zh ? "学习目标" : "Goal"}</span>
        <textarea
          name="goal"
          required
          rows={3}
          defaultValue={zh ? "能够为了科研和找工作，读懂并独立编写 PyTorch 训练代码。" : "Become able to write and understand PyTorch training code for research and jobs."}
          className="focus-ring w-full rounded-md border border-line bg-white px-3 py-2"
        />
      </label>

      <label className="space-y-2 block">
        <span className="text-sm font-medium">{zh ? "当前水平" : "Current level"}</span>
        <textarea
          name="currentLevel"
          required
          rows={2}
          defaultValue={zh ? "能看懂 Python，但还不能独立写 PyTorch。" : "Can read Python but cannot independently write PyTorch."}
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
            <option value="manual">{zh ? "我手动填写" : "I will choose"}</option>
            <option value="ai">{zh ? "让系统先估算" : "Estimate for me"}</option>
          </select>
          <input
            name="durationDays"
            type="number"
            min={1}
            max={365}
            defaultValue={28}
            disabled={durationMode === "ai" || templateKey === "pytorch-28-day"}
            className="focus-ring w-full rounded-md border border-line bg-white px-3 py-2"
          />
          <span className="block text-xs text-slate-500">
            {templateKey === "pytorch-28-day"
              ? zh ? "PyTorch 示例固定为 28 天。" : "The PyTorch demo is fixed to 28 days."
              : durationMode === "ai"
                ? zh ? "会先快速估算天数，进入项目后自动启动 AI 详细规划。" : "The app estimates a duration quickly, then starts AI planning on the project page."
                : zh ? "不确定也没关系，可以切换为系统估算。" : "Not sure? Switch to estimation."}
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

      <div className="space-y-3">
        <span className="text-sm font-medium">{zh ? "计划来源" : "Plan source"}</span>
        <div className="grid gap-3 md:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              setTemplateKey("pytorch-28-day");
              setDurationMode("manual");
            }}
            className={`rounded-lg border p-4 text-left ${templateKey === "pytorch-28-day" ? "border-pine bg-white" : "border-line bg-white"}`}
          >
            <span className="flex items-center gap-2 font-medium">
              <Sparkles className="h-4 w-4 text-pine" aria-hidden="true" />
              {zh ? "PyTorch 28 天示例" : "PyTorch 28-day demo"}
            </span>
            <span className="mt-2 block text-sm text-slate-600">{zh ? "内置完整模板，包含资源、代码任务和自测问题。" : "Complete built-in template with resources, code tasks, and self-tests."}</span>
          </button>
          <button
            type="button"
            onClick={() => setTemplateKey("")}
            className={`rounded-lg border p-4 text-left ${templateKey === "" ? "border-pine bg-white" : "border-line bg-white"}`}
          >
            <span className="font-medium">{zh ? "AI 生成可复用计划" : "AI-generated reusable plan"}</span>
            <span className="mt-2 block text-sm text-slate-600">
              {zh
                ? "用 server-side AI provider 为 LLM、Agent、课程、考试或任何主题生成每日计划。AI 未配置时会明确提示并使用 fallback。"
                : "Uses the server-side AI provider for any topic. If AI is not configured, the app will warn and use a fallback."}
            </span>
          </button>
        </div>
      </div>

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
