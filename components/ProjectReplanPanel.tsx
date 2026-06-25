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

    if (!feedback.trim()) {
      alert(zh ? "请先写下你对整体计划哪里不满意、想删掉或想加强什么。" : "Write what you dislike, want removed, or want strengthened first.");
      return;
    }

    const confirmed = window.confirm(
      mode === "future-only"
        ? zh
          ? "用 AI 按你的意见调整当前未完成 Day 及之后的计划吗？已完成天数不会修改。"
          : "Use AI to adjust the current unfinished day and later days? Completed days will be preserved."
        : zh
          ? "确定要重写全部计划吗？这会替换 Day 1 到最后一天，包括已完成天数的任务内容。"
          : "Rewrite the full plan? This replaces Day 1 through the end, including completed day task content."
    );
    if (!confirmed) return;

    setReplanning(true);
    setProgress(8);
    setElapsedSeconds(0);
    setMessage(
      mode === "future-only"
        ? zh ? "已启动后台后续计划调整。已完成天数会保留。" : "Started background future-plan adjustment. Completed days will be preserved."
        : zh ? "已启动后台完整重写。本地 server 会继续跑。" : "Started background full rewrite. The local server keeps working."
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
      setMessage("");
      alert(zh ? `整体重规划失败：${data.error || "请检查 AI 配置"}` : `Project replanning failed: ${data.error || "check AI settings"}`);
      return;
    }

    if (!data.job?.id) {
      setReplanning(false);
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
    ? progress < 35
      ? "理解你的整体反馈"
      : progress < 65
        ? "重排每日学习路线"
        : progress < 100
          ? "补充资源链接和具体任务"
          : "完成"
    : progress < 35
      ? "Reading global feedback"
      : progress < 65
        ? "Rebuilding daily route"
        : progress < 100
          ? "Adding links and concrete tasks"
          : "Done";

  return (
    <section className="rounded-lg border border-line bg-white p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{zh ? "后续规划反馈" : "Future plan feedback"}</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            {zh
              ? "默认只调整当前未完成 Day 及之后的计划，已经完成的天数、笔记和反馈会保留。"
              : "By default this adjusts only the current unfinished day and later days. Completed days, notes, and feedback are preserved."}
          </p>
          <textarea
            rows={3}
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            placeholder={
              zh
                ? "例如：Day 1-8 太简单，我已经会了，请删掉这些基础内容；不要学 Python 基础，直接从机器人路径规划、LLM 控制机器人、仿真实验开始。"
                : "Example: Day 1-8 are too easy. Remove these basics and start from robot planning, LLM-controlled robotics, and simulation experiments."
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
          {replanning ? (zh ? "AI 调整中..." : "Adjusting...") : (zh ? "AI 调整后续计划" : "AI adjust future plan")}
        </button>
        <button
          type="button"
          disabled={replanning}
          onClick={() => replanProject("full")}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-red-200 bg-white px-4 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-60"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {zh ? "重写全部计划" : "Rewrite full plan"}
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
