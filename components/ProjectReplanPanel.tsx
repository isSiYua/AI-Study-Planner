"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import type { Locale } from "@/lib/i18n";

export function ProjectReplanPanel({
  projectId,
  locale,
  aiConfigured
}: {
  projectId: string;
  locale: Locale;
  aiConfigured: boolean;
}) {
  const zh = locale === "zh";
  const [feedback, setFeedback] = useState("");
  const [replanning, setReplanning] = useState(false);
  const [activeMode, setActiveMode] = useState<"future-only" | "full" | null>(null);
  const [progress, setProgress] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [message, setMessage] = useState("");

  async function replanProject(mode: "future-only" | "full") {
    if (!aiConfigured) {
      alert(
        zh
          ? "AI provider 还没有配置。请到 Settings 里填写 AI_API_BASE_URL、AI_API_KEY、AI_MODEL_NAME。"
          : "AI provider is not configured. Fill AI_API_BASE_URL, AI_API_KEY, and AI_MODEL_NAME in Settings."
      );
      return;
    }

    const confirmed = window.confirm(
      mode === "future-only"
        ? zh
          ? "从当前未完成 Day 开始，生成/调整最多 7 天详细计划吗？AI 会参考你的反馈和已上传资料；已完成天数不会修改。"
          : "Generate/adjust up to 7 detailed days from the current unfinished day? AI will use your feedback and uploaded materials; completed days are preserved."
        : zh
          ? "确定要重写全部计划吗？这会替换 Day 1 到最后一天，包括已完成天数的任务内容；系统会先详细生成前 7 天，其余天数变成可继续生成的占位。点击确定后会立即显示进度。"
          : "Rewrite the full plan? This replaces Day 1 through the end, including completed day task content. The app will generate the first 7 detailed days and keep the rest as clickable placeholders. Progress appears immediately after confirming."
    );
    if (!confirmed) return;

    setReplanning(true);
    setActiveMode(mode);
    setProgress(8);
    setElapsedSeconds(0);
    setMessage(
      mode === "future-only"
        ? zh ? "已启动后台任务：从当前未完成 Day 起生成/调整最多 7 天。已完成天数会保留。" : "Started background task: generate/adjust up to 7 days from the current unfinished day. Completed days will be preserved."
        : zh ? "已启动后台完整重写：先生成前 7 天详细计划，其余天数保留为可点击生成的占位。" : "Started full rewrite: generate the first 7 detailed days and keep the rest as clickable placeholders."
    );

    let response: Response;
    let text = "";
    try {
      response = await fetch(`/api/projects/${projectId}/generate-ai-plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale, planFeedback: feedback, background: true, mode })
      });
      text = await response.text();
    } catch (error) {
      setReplanning(false);
      setActiveMode(null);
      setMessage("");
      alert(error instanceof Error ? error.message : zh ? "整体规划请求失败" : "Project replanning request failed");
      return;
    }

    let data: { error?: string; job?: { id: string; status: string; progress: number; message: string } } = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { error: text };
    }

    if (!response.ok) {
      setReplanning(false);
      setActiveMode(null);
      setMessage("");
      alert(zh ? `整体重规划失败：${data.error || "请检查 AI 配置"}` : `Project replanning failed: ${data.error || "check AI settings"}`);
      return;
    }

    if (!data.job?.id) {
      setReplanning(false);
      setActiveMode(null);
      setMessage("");
      alert(zh ? "服务器没有返回 jobId" : "Server did not return a jobId");
      return;
    }

    const jobId = data.job.id;
    const poll = window.setInterval(async () => {
      try {
        const jobResponse = await fetch(`/api/projects/${projectId}/generate-ai-plan?jobId=${encodeURIComponent(jobId)}`);
        const jobData = await jobResponse.json();
        const job = jobData.job as { status: string; progress: number; message?: string; error?: string } | undefined;
        if (!job) return;
        setProgress(job.progress);
        setMessage(job.message || "");
        if (job.status === "completed") {
          window.clearInterval(poll);
          setProgress(100);
          setMessage(mode === "future-only" ? (zh ? "后续计划调整完成，正在刷新..." : "Future plan adjusted. Refreshing...") : (zh ? "完整重写完成，正在刷新..." : "Full rewrite complete. Refreshing..."));
          window.location.reload();
        }
        if (job.status === "failed") {
          window.clearInterval(poll);
          setReplanning(false);
          setActiveMode(null);
          setMessage("");
          alert(zh ? `整体重规划失败：${job.error || job.message || "未知错误"}` : `Project replanning failed: ${job.error || job.message || "Unknown error"}`);
        }
      } catch {
        setMessage(zh ? "后台任务仍在运行；状态查询暂时失败。" : "Background job is still running; status polling failed temporarily.");
      }
    }, 2000);
  }

  useEffect(() => {
    if (!replanning) return;

    const timer = window.setInterval(() => {
      setElapsedSeconds((current) => current + 1);
      setProgress((current) => {
        if (current < 35) return current + 4;
        if (current < 65) return current + 2;
        if (current < 90) return current + 0.8;
        return current;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [replanning]);

  const progressLabel = zh
    ? activeMode === "full"
      ? progress < 35
        ? "准备重写全部计划"
        : progress < 65
          ? "重排 Day 1 到最后一天"
          : progress < 100
            ? "补充详细步骤和优质资源"
            : "完成"
      : progress < 35
        ? "读取反馈和新资料"
        : progress < 65
          ? "重排未完成的后续计划"
          : progress < 100
            ? "补充详细步骤和优质资源"
            : "完成"
    : activeMode === "full"
      ? progress < 35
        ? "Preparing full rewrite"
        : progress < 65
          ? "Rebuilding Day 1 through the end"
          : progress < 100
            ? "Adding detailed steps and high-quality resources"
            : "Done"
      : progress < 35
        ? "Reading feedback and new materials"
        : progress < 65
          ? "Rebuilding unfinished future plan"
          : progress < 100
            ? "Adding detailed steps and high-quality resources"
            : "Done";

  return (
    <section className="rounded-lg border border-line bg-white p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{zh ? "后续规划反馈" : "Future plan feedback"}</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            {zh
              ? "默认从当前未完成 Day 开始生成/调整最多 7 天；已经完成的天数、笔记和反馈会保留。占位日可在当天页面继续生成后续 7 天。"
              : "By default this generates/adjusts up to 7 days from the current unfinished day. Completed days, notes, and feedback are preserved. Placeholder days can generate the next 7 days from their own page."}
          </p>
          <textarea
            rows={3}
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            placeholder={
              zh
                ? "可选。例如：Day 1-8 太简单，我已经会了；或者：我刚上传了课程 PDF，请根据新资料调整后续计划。"
                : "Optional. Example: Day 1-8 are too easy; or: I uploaded course PDFs, use them to adjust the future plan."
            }
            className="focus-ring mt-2 w-full rounded-md border border-line px-3 py-2 text-sm"
          />
        </div>
        <button
          type="button"
          disabled={replanning}
          onClick={() => replanProject("future-only")}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-pine bg-white px-4 py-2 text-sm text-pine hover:bg-mist disabled:opacity-60"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {replanning && activeMode === "future-only" ? (zh ? "生成/调整中..." : "Generating...") : (zh ? "生成/调整后续 7 天" : "Generate/adjust next 7 days")}
        </button>
        <button
          type="button"
          disabled={replanning}
          onClick={() => replanProject("full")}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-red-200 bg-white px-4 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-60"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {replanning && activeMode === "full" ? (zh ? "全部重写中..." : "Rewriting all...") : (zh ? "重写全部计划（先 7 天）" : "Rewrite full plan (first 7 days)")}
        </button>
      </div>
      {replanning ? (
        <div className="mt-3 rounded-lg border border-line bg-mist p-3">
          <div className="flex items-center justify-between gap-3 text-xs text-slate-600">
            <span>{progressLabel}</span>
            <span>{Math.round(progress)}% · {elapsedSeconds}s</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
            <div className="h-full rounded-full bg-pine transition-all duration-700 ease-out" style={{ width: `${Math.min(100, progress)}%` }} />
          </div>
          {message ? <p className="mt-2 text-xs leading-relaxed text-slate-500">{message}</p> : null}
        </div>
      ) : null}
    </section>
  );
}
