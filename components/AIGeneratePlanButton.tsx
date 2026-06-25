"use client";

import { Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";
import type { DocumentMaterial } from "@/lib/types";

export function AIGeneratePlanButton({
  projectId,
  locale,
  aiConfigured,
  initialMaterials,
  autoStart = false
}: {
  projectId: string;
  locale: Locale;
  aiConfigured: boolean;
  initialMaterials?: DocumentMaterial[];
  autoStart?: boolean;
}) {
  const zh = locale === "zh";
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState("");
  const [materials, setMaterials] = useState(initialMaterials || []);
  const [progress, setProgress] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [autoStarted, setAutoStarted] = useState(false);

  const hasTranscribingMaterials = materials.some((material) => material.parseStatus === "transcribing" || material.parseStatus === "uploaded");
  const waitingForMaterials = autoStart && !autoStarted && hasTranscribingMaterials;

  const generatePlan = useCallback(async (options?: { skipConfirm?: boolean }) => {
    if (!aiConfigured) {
      alert(
        zh
          ? "AI provider 还没有配置。请到 Settings 里填写 AI_API_BASE_URL、AI_API_KEY、AI_MODEL_NAME。"
          : "AI provider is not configured. Fill AI_API_BASE_URL, AI_API_KEY, and AI_MODEL_NAME in Settings."
      );
      if (autoStart) {
        window.history.replaceState(null, "", window.location.pathname);
      }
      return;
    }

    if (hasTranscribingMaterials && !options?.skipConfirm) {
      const confirmed = window.confirm(
        zh
          ? "还有学习资料正在转录。现在规划可能不会使用完整资料。要继续吗？"
          : "Some materials are still being transcribed. Planning now may miss them. Continue?"
      );
      if (!confirmed) return;
    }

    if (!options?.skipConfirm) {
      const confirmed = window.confirm(
        zh
          ? "用 AI 调整当前未完成 Day 及之后的计划吗？已完成的天数、笔记和反馈不会修改。"
          : "Use AI to adjust the current unfinished day and later days? Completed days, notes, and feedback will be preserved."
      );
      if (!confirmed) return;
    }

    setGenerating(true);
    setProgress(8);
    setElapsedSeconds(0);
    setMessage(zh ? "已启动后台 AI 规划。你可以离开这个页面，任务会继续在本地 server 跑。" : "Started background AI planning. You can leave this page; the local server keeps working.");
    let response: Response;
    let text = "";
    let data: { error?: string; job?: { id: string; status: string; progress: number; message: string } } = {};
    try {
      response = await fetch(`/api/projects/${projectId}/generate-ai-plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale, background: true, mode: "future-only" })
      });
      text = await response.text();
    } catch (error) {
      setGenerating(false);
      setProgress(0);
      setElapsedSeconds(0);
      setMessage("");
      alert(error instanceof Error ? error.message : zh ? "AI 规划请求失败" : "AI planning request failed");
      if (autoStart) {
        window.history.replaceState(null, "", window.location.pathname);
      }
      return;
    }
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { error: text };
    }

    if (!response.ok) {
      setGenerating(false);
      setProgress(0);
      setElapsedSeconds(0);
      setMessage("");
      alert(
        zh
          ? `AI 规划失败：${data.error || "请检查 Settings 里的 AI_API_BASE_URL / AI_API_KEY / AI_MODEL_NAME"}`
          : `AI planning failed: ${data.error || "check AI settings"}`
      );
      if (autoStart) {
        window.history.replaceState(null, "", window.location.pathname);
      }
      return;
    }

    if (!data.job?.id) {
      setGenerating(false);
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
          setMessage(zh ? "AI 规划完成，正在刷新每日任务..." : "AI plan complete. Refreshing daily tasks...");
          window.location.assign(window.location.pathname);
        }
        if (job.status === "failed") {
          window.clearInterval(poll);
          setGenerating(false);
          setMessage("");
          alert(zh ? `AI 规划失败：${job.error || job.message || "未知错误"}` : `AI planning failed: ${job.error || job.message || "Unknown error"}`);
        }
      } catch {
        setMessage(zh ? "后台任务仍在运行；状态查询暂时失败。" : "Background job is still running; status polling failed temporarily.");
      }
    }, 2000);
  }, [aiConfigured, autoStart, hasTranscribingMaterials, locale, projectId, zh]);

  useEffect(() => {
    if (!generating) return;

    const timer = window.setInterval(() => {
      setElapsedSeconds((current) => current + 1);
      setProgress((current) => {
        if (current < 35) return current + 4;
        if (current < 65) return current + 2;
        if (current < 85) return current + 1;
        if (current < 92) return current + 0.4;
        return current;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [generating]);

  useEffect(() => {
    if (!autoStart || autoStarted) return undefined;
    if (hasTranscribingMaterials) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setAutoStarted(true);
      void generatePlan({ skipConfirm: true });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [autoStart, autoStarted, generatePlan, hasTranscribingMaterials]);

  useEffect(() => {
    if (!hasTranscribingMaterials) return undefined;

    const refreshMaterials = async () => {
      const response = await fetch(`/api/projects/${projectId}/materials`);
      if (!response.ok) return;
      const data = await response.json();
      setMaterials(data.materials || []);
    };

    const timer = window.setInterval(refreshMaterials, 2500);
    void refreshMaterials();

    return () => window.clearInterval(timer);
  }, [hasTranscribingMaterials, projectId]);

  const progressLabel = zh
    ? progress < 25
      ? "整理你的学习目标"
      : progress < 55
        ? "生成每日学习结构"
        : progress < 82
          ? "补充阅读、视频和代码任务"
          : progress < 100
            ? "校验 JSON 并保存计划"
            : "完成"
    : progress < 25
      ? "Reading your goal"
      : progress < 55
        ? "Building daily structure"
        : progress < 82
          ? "Adding resources and tasks"
          : progress < 100
            ? "Validating and saving"
            : "Done";

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={() => generatePlan()}
        disabled={generating}
        className="inline-flex items-center justify-center gap-2 rounded-md border border-pine bg-white px-4 py-2 text-sm text-pine hover:bg-mist disabled:opacity-60"
      >
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        {generating
          ? (zh ? "AI 规划中..." : "Planning...")
          : !aiConfigured
            ? (zh ? "AI 未配置" : "AI not configured")
            : (zh ? "AI 调整后续计划" : "AI adjust future plan")}
      </button>
      {generating ? (
        <div className="w-full min-w-[260px] max-w-sm rounded-lg border border-line bg-white p-3 shadow-sm">
          <div className="flex items-center justify-between gap-3 text-xs text-slate-600">
            <span>{progressLabel}</span>
            <span>{Math.round(progress)}% · {elapsedSeconds}s</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-pine transition-all duration-700 ease-out"
              style={{ width: `${Math.min(100, progress)}%` }}
            />
          </div>
          {message ? <p className="mt-2 text-xs leading-relaxed text-slate-500">{message}</p> : null}
        </div>
      ) : waitingForMaterials ? (
        <div className="w-full min-w-[260px] max-w-sm rounded-lg border border-line bg-white p-3 shadow-sm">
          <div className="flex items-center justify-between gap-3 text-xs text-slate-600">
            <span>{zh ? "等待资料转录" : "Waiting for materials"}</span>
            <span>{zh ? "自动刷新" : "Auto-refreshing"}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full w-1/3 animate-[material-progress_1.2s_ease-in-out_infinite] rounded-full bg-pine" />
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            {zh ? "正在等待学习资料转录完成，完成后会自动启动 AI 规划。" : "Waiting for uploaded materials to finish transcription, then AI planning will start automatically."}
          </p>
        </div>
      ) : message ? (
        <p className="max-w-xs text-xs leading-relaxed text-slate-500">{message}</p>
      ) : null}
    </div>
  );
}
