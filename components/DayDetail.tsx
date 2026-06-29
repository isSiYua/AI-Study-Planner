"use client";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import type { LearningProject, StudyDay } from "@/lib/types";
import type { Locale } from "@/lib/i18n";
import { ChecklistEditor } from "./ChecklistEditor";
import { FeedbackPanel } from "./FeedbackPanel";
import { ResourceList } from "./ResourceList";
import { RichText } from "./RichText";
import { MarkdownContent } from "./MarkdownContent";

function formatTaskItem(item: unknown) {
  if (typeof item === "string") return item;
  if (item === null || item === undefined) return "";
  if (typeof item !== "object") return String(item);

  const value = item as Record<string, unknown>;
  const preferredKeys = [
    "title",
    "task",
    "instruction",
    "description",
    "material",
    "exactContent",
    "pageSections",
    "api",
    "functionName",
    "expectedOutput"
  ];

  const lines = preferredKeys
    .filter((key) => value[key] !== undefined && value[key] !== null && value[key] !== "")
    .map((key) => {
      const raw = value[key];
      const content = Array.isArray(raw)
        ? raw.join("；")
        : typeof raw === "object"
          ? JSON.stringify(raw)
          : String(raw);
      return `${key}: ${content}`;
    });

  return lines.length ? lines.join("\n") : JSON.stringify(value, null, 2);
}

function TaskList({ title, items }: { title: string; items: unknown[] }) {
  if (!items.length) return null;
  return (
    <section className="space-y-2">
      <h3 className="font-semibold">{title}</h3>
      <ul className="space-y-2 text-sm text-slate-700">
        {items.map((item, index) => (
          <li key={`${title}-${index}`} className="whitespace-pre-wrap rounded-md border border-line bg-white px-3 py-2">
            <RichText value={formatTaskItem(item)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function isMarkdownLesson(value: string) {
  const trimmed = value.trim();
  return Boolean(
    trimmed.length > 900 ||
    trimmed.match(/^#{1,6}\s+/m) ||
    trimmed.includes("```") ||
    trimmed.match(/\n\s*[-*+]\s+/) ||
    trimmed.match(/\n\s*\d+\.\s+/)
  );
}

function isGenericMarkdownReference(items: unknown[]) {
  if (!items.length) return true;
  return items.every((item) => {
    const text = formatTaskItem(item);
    return /Markdown\s*(教案|lesson plan)|写在上方|included in the Markdown|included above/i.test(text);
  });
}

export function DayDetail({
  project,
  day,
  onDaySaved,
  onNextDayAdjusted,
  locale
}: {
  project: LearningProject;
  day: StudyDay;
  onDaySaved: (day: StudyDay) => void;
  onNextDayAdjusted?: (day: StudyDay) => void;
  locale: Locale;
}) {
  const zh = locale === "zh";
  const [draft, setDraft] = useState(day);
  const [feedbackDetail, setFeedbackDetail] = useState("");
  const [saving, setSaving] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [adjustmentProgress, setAdjustmentProgress] = useState(0);
  const [adjustmentElapsedSeconds, setAdjustmentElapsedSeconds] = useState(0);
  const [message, setMessage] = useState("");

  async function saveDay(next = draft) {
    setSaving(true);
    const response = await fetch(`/api/projects/${project.id}/days/${next.day}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next)
    });
    const data = await response.json();
    setSaving(false);
    if (response.ok) {
      onDaySaved(data.day);
      setMessage(zh ? "已保存" : "Saved");
    } else {
      setMessage(data.error || (zh ? "保存失败" : "Save failed"));
    }
  }

  async function completeDay() {
    setCompleting(true);
    setAdjustmentProgress(8);
    setAdjustmentElapsedSeconds(0);
    let response: Response;
    let data: {
      day?: StudyDay;
      adjustment?: { nextDay?: StudyDay; suggestion?: string; jobId?: string; source?: string };
      error?: string;
    } = {};
    try {
      response = await fetch(`/api/projects/${project.id}/complete-day`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          status: draft.status === "skipped" ? "skipped" : "completed",
          userReflection: feedbackDetail,
          locale
        })
      });
      data = await response.json();
    } catch (error) {
      setCompleting(false);
      setMessage(error instanceof Error ? error.message : zh ? "提交失败" : "Completion failed");
      return;
    }
    if (response.ok) {
      setAdjustmentProgress(100);
      if (!data.day) {
        setMessage(zh ? "服务器没有返回当天数据" : "Server did not return day data");
        setCompleting(false);
        return;
      }
      onDaySaved(data.day);
      if (data.adjustment?.nextDay) {
        onNextDayAdjusted?.(data.adjustment.nextDay);
      }
      setDraft(data.day);
      setMessage(data.adjustment?.suggestion || (zh ? "已完成" : "Completed"));
      if (data.adjustment?.jobId) {
        const jobId = data.adjustment.jobId;
        const poll = window.setInterval(async () => {
          try {
            const jobResponse = await fetch(`/api/projects/${project.id}/complete-day?jobId=${encodeURIComponent(jobId)}`);
            const jobData = await jobResponse.json();
            const job = jobData.job as { status: string; progress: number; message?: string; error?: string; result?: { adjustedDay?: number } } | undefined;
            if (!job) return;
            setAdjustmentProgress(job.progress);
            if (job.message) setMessage(job.message);
            if (job.status === "completed") {
              window.clearInterval(poll);
              setAdjustmentProgress(100);
              setCompleting(false);
              if (job.result?.adjustedDay) {
                window.location.reload();
              }
            }
            if (job.status === "failed") {
              window.clearInterval(poll);
              setCompleting(false);
              setMessage(job.error || job.message || (zh ? "AI 调整失败" : "AI adjustment failed"));
            }
          } catch {
            setMessage(zh ? "后台调整仍在运行；状态查询暂时失败。" : "Background adjustment is still running; status polling failed temporarily.");
          }
        }, 2000);
        return;
      }
    } else {
      setMessage(data.error || (zh ? "提交失败" : "Completion failed"));
    }
    setCompleting(false);
  }

  const completedChecks = draft.checklist.filter((item) => item.completed).length;
  const primaryStep = draft.steps.length === 1 ? formatTaskItem(draft.steps[0]) : "";
  const usesMarkdownLesson = Boolean(primaryStep && isMarkdownLesson(primaryStep));
  const showReadingTasks = !usesMarkdownLesson || !isGenericMarkdownReference(draft.readingTasks);
  const showVideoTasks = !usesMarkdownLesson || !isGenericMarkdownReference(draft.videoTasks);
  const showCodeTasks = !usesMarkdownLesson || !isGenericMarkdownReference(draft.codeTasks);
  const showDeliverables = !usesMarkdownLesson || !isGenericMarkdownReference(draft.deliverables);
  const showSelfTests = !usesMarkdownLesson || !isGenericMarkdownReference(draft.selfTestQuestions);
  const expectedAdjustment = Boolean(feedbackDetail.trim()) || draft.status === "skipped" || (() => {
    const actual = Number(draft.actualTimeSpentMinutes || 0);
    const estimated = Number(draft.estimatedMinutes || 0);
    const ratio = estimated > 0 && actual > 0 ? actual / estimated : 1;
    const difficulty = Number(draft.difficultyRating || 3);
    const completion = Number(draft.completionRate || 100);
    return completion < 80 || (difficulty >= 4 && ratio > 1.1) || (difficulty >= 4 && completion < 90) || (difficulty <= 2 && completion >= 90 && ratio < 0.75) || (completion >= 95 && ratio < 0.6);
  })();

  useEffect(() => {
    if (!completing) return;

    const timer = window.setInterval(() => {
      setAdjustmentElapsedSeconds((current) => current + 1);
      setAdjustmentProgress((current) => {
        if (current < 35) return current + 5;
        if (current < 70) return current + (expectedAdjustment ? 2 : 8);
        if (current < 92) return current + (expectedAdjustment ? 0.8 : 4);
        return current;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [completing, expectedAdjustment]);

  return (
    <article className="space-y-6">
      <section className="rounded-lg border border-line bg-white p-5">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
          <div>
            <p className="text-sm font-medium text-pine">{zh ? `第 ${draft.day} 天 · 预计 ${Math.round(draft.estimatedMinutes / 60 * 10) / 10} 小时` : `Day ${draft.day} · ${Math.round(draft.estimatedMinutes / 60 * 10) / 10}h planned`}</p>
            <h1 className="mt-2 text-2xl font-semibold">{draft.title}</h1>
            <p className="mt-3 whitespace-pre-wrap text-slate-700"><RichText value={draft.goal} /></p>
          </div>
          <div className="rounded-md bg-mist px-3 py-2 text-sm text-slate-600">
            {zh ? `清单 ${completedChecks}/${draft.checklist.length}` : `${completedChecks}/${draft.checklist.length} checklist`}
          </div>
        </div>
        {draft.adjustmentNote ? (
          <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{draft.adjustmentNote}</p>
        ) : null}
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="space-y-6">
          {usesMarkdownLesson ? (
            <section className="space-y-3">
              <h3 className="font-semibold">{zh ? "今日教案" : "Today's lesson plan"}</h3>
              <MarkdownContent value={primaryStep} />
            </section>
          ) : (
            <TaskList title={zh ? "今天怎么做" : "Steps"} items={draft.steps} />
          )}
          {showReadingTasks ? <TaskList title={zh ? "阅读任务" : "Reading tasks"} items={draft.readingTasks} /> : null}
          {showVideoTasks ? <TaskList title={zh ? "视频任务" : "Video tasks"} items={draft.videoTasks} /> : null}
          {showCodeTasks ? <TaskList title={zh ? "代码任务" : "Code tasks"} items={draft.codeTasks} /> : null}
          {showDeliverables ? <TaskList title={zh ? "交付物" : "Deliverables"} items={draft.deliverables} /> : null}
          {showSelfTests ? <TaskList title={zh ? "自测问题" : "Self-test questions"} items={draft.selfTestQuestions} /> : null}
          <section className="space-y-2">
            <h3 className="font-semibold">{zh ? "笔记" : "Notes"}</h3>
            <textarea
              value={draft.notes}
              onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
              rows={8}
              placeholder={zh ? "写下你学到了什么、哪里困难、之后要复习什么。" : "Write what you learned, what felt hard, and what to revisit."}
              className="focus-ring w-full rounded-md border border-line bg-white px-3 py-2 text-sm"
            />
          </section>
        </div>

        <div className="space-y-6">
          <section className="space-y-3">
            <h3 className="font-semibold">{zh ? "资源" : "Resources"}</h3>
            <ResourceList resources={draft.resources} locale={locale} />
          </section>
          <section className="space-y-3">
            <h3 className="font-semibold">{zh ? "检查清单" : "Checklist"}</h3>
            <ChecklistEditor items={draft.checklist} onChange={(checklist) => setDraft({ ...draft, checklist })} />
          </section>
        </div>
      </section>

      <FeedbackPanel
        actualTimeSpentMinutes={draft.actualTimeSpentMinutes}
        difficultyRating={draft.difficultyRating}
        completionRate={draft.completionRate}
        status={draft.status}
        feedbackDetail={feedbackDetail}
        completing={completing}
        adjustmentProgress={adjustmentProgress}
        adjustmentElapsedSeconds={adjustmentElapsedSeconds}
        expectedAdjustment={expectedAdjustment}
        onFeedbackDetailChange={setFeedbackDetail}
        onChange={(values) => setDraft({ ...draft, ...values })}
        onComplete={completeDay}
        locale={locale}
      />

      <div className="sticky bottom-4 flex items-center justify-end gap-3">
        {message ? <span className="rounded-md bg-white px-3 py-2 text-sm text-slate-600 shadow-sm">{message}</span> : null}
        <button
          type="button"
          disabled={saving}
          onClick={() => saveDay()}
          className="inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-medium text-white shadow-sm disabled:opacity-60"
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          {saving ? (zh ? "保存中..." : "Saving...") : (zh ? "保存今天" : "Save day")}
        </button>
      </div>
    </article>
  );
}
