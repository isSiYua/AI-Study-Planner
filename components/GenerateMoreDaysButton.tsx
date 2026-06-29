"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import type { Locale } from "@/lib/i18n";

export function GenerateMoreDaysButton({
  projectId,
  startDay,
  locale,
  aiConfigured
}: {
  projectId: string;
  startDay: number;
  locale: Locale;
  aiConfigured: boolean;
}) {
  const zh = locale === "zh";
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [message, setMessage] = useState("");

  async function generateFromDay() {
    if (!aiConfigured) {
      alert(
        zh
          ? "AI provider 还没有配置。请到设置里填写 base URL、API key 和 model。"
          : "AI provider is not configured. Fill base URL, API key, and model in Settings."
      );
      return;
    }

    setGenerating(true);
    setProgress(8);
    setElapsedSeconds(0);
    setMessage(
      zh
        ? `正在从 Day ${startDay} 开始生成最多 7 天详细计划；前面的天数不会修改。`
        : `Generating up to 7 detailed days from Day ${startDay}; earlier days will be preserved.`
    );

    let response: Response;
    let data: { error?: string; job?: { id: string; status: string; progress: number; message: string } } = {};
    try {
      response = await fetch(`/api/projects/${projectId}/generate-ai-plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locale,
          background: true,
          mode: "future-only",
          startDay,
          planFeedback: zh
            ? `从 Day ${startDay} 开始，把滚动生成占位替换为详细、可执行、有资源链接的 7 天计划。不要修改 Day ${startDay - 1} 及以前。`
            : `Starting at Day ${startDay}, replace rolling placeholders with detailed, actionable, linked plans for up to 7 days. Do not modify Day ${startDay - 1} or earlier.`
        })
      });
      data = await response.json();
    } catch (error) {
      setGenerating(false);
      setMessage("");
      alert(error instanceof Error ? error.message : zh ? "生成请求失败" : "Generation request failed");
      return;
    }

    if (!response.ok || !data.job?.id) {
      setGenerating(false);
      setMessage("");
      alert(zh ? `生成失败：${data.error || "服务器没有返回任务 ID"}` : `Generation failed: ${data.error || "server did not return a job id"}`);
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
          setMessage(zh ? "生成完成，正在刷新..." : "Generated. Refreshing...");
          window.location.reload();
        }
        if (job.status === "failed") {
          window.clearInterval(poll);
          setGenerating(false);
          setMessage("");
          alert(zh ? `生成失败：${job.error || job.message || "未知错误"}` : `Generation failed: ${job.error || job.message || "Unknown error"}`);
        }
      } catch {
        setMessage(zh ? "后台任务仍在运行；状态查询暂时失败。" : "Background job is still running; status polling failed temporarily.");
      }
    }, 2000);
  }

  useEffect(() => {
    if (!generating) return;

    const timer = window.setInterval(() => {
      setElapsedSeconds((current) => current + 1);
      setProgress((current) => {
        if (current < 35) return current + 4;
        if (current < 65) return current + 2;
        if (current < 90) return current + 0.7;
        return current;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [generating]);

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="font-semibold text-amber-950">{zh ? "这是滚动生成占位日" : "This is a rolling placeholder day"}</p>
          <p className="mt-1 text-sm leading-6 text-amber-900">
            {zh
              ? `点击按钮后，AI 会从 Day ${startDay} 开始生成最多 7 天详细计划。它只填充当前项目已有天数，不会把项目从 32 天自动延长成更多天。`
              : `Click to generate up to 7 detailed days starting from Day ${startDay}. It fills existing project days only and will not extend the project duration.`}
          </p>
        </div>
        <button
          type="button"
          disabled={generating}
          onClick={generateFromDay}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-pine px-4 py-2 text-sm font-medium text-white hover:bg-pine/90 disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          {generating ? (zh ? "生成中..." : "Generating...") : (zh ? `生成 Day ${startDay} 起 7 天` : `Generate 7 days from Day ${startDay}`)}
        </button>
      </div>
      {generating ? (
        <div className="mt-3 rounded-md border border-amber-200 bg-white/70 p-3">
          <div className="flex items-center justify-between gap-3 text-xs text-amber-900">
            <span>{message || (zh ? "AI 正在生成详细教案" : "AI is generating detailed lessons")}</span>
            <span>{Math.round(progress)}% · {elapsedSeconds}s</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-amber-100">
            <div className="h-full rounded-full bg-pine transition-all duration-700 ease-out" style={{ width: `${Math.min(100, progress)}%` }} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
