"use client";

import type { ChecklistItem, DayStatus } from "@/lib/types";
import type { Locale } from "@/lib/i18n";

export function FeedbackPanel({
  actualTimeSpentMinutes,
  difficultyRating,
  completionRate,
  status,
  feedbackDetail,
  completing,
  adjustmentProgress,
  adjustmentElapsedSeconds,
  expectedAdjustment,
  onFeedbackDetailChange,
  onChange,
  onComplete,
  locale
}: {
  actualTimeSpentMinutes?: number;
  difficultyRating?: number;
  completionRate?: number;
  status: DayStatus;
  feedbackDetail: string;
  completing: boolean;
  adjustmentProgress: number;
  adjustmentElapsedSeconds: number;
  expectedAdjustment: boolean;
  onFeedbackDetailChange: (value: string) => void;
  onChange: (values: {
    actualTimeSpentMinutes?: number;
    difficultyRating?: number;
    completionRate?: number;
    status?: DayStatus;
    checklist?: ChecklistItem[];
  }) => void;
  onComplete: () => void;
  locale: Locale;
}) {
  const zh = locale === "zh";
  const actualHours = actualTimeSpentMinutes === undefined ? "" : Math.round((actualTimeSpentMinutes / 60) * 100) / 100;
  const buttonLabel = completing
    ? expectedAdjustment
      ? zh ? "AI 调整中..." : "Adjusting..."
      : zh ? "保存完成中..." : "Saving..."
    : expectedAdjustment
      ? zh ? "标记完成并调整后续" : "Mark complete and adjust"
      : zh ? "保存完成今天" : "Save today's completion";
  const progressLabel = zh
    ? adjustmentProgress < 35
      ? "保存今天的完成反馈"
      : adjustmentProgress < 70
        ? "分析是否需要调整"
        : adjustmentProgress < 100
          ? "AI 正在重写后续任务"
          : "完成"
    : adjustmentProgress < 35
      ? "Saving today's feedback"
      : adjustmentProgress < 70
        ? "Checking whether to adjust"
        : adjustmentProgress < 100
          ? "AI is rewriting follow-up tasks"
          : "Done";

  return (
    <div className="rounded-lg border border-line bg-white p-4">
      <h3 className="font-semibold">{zh ? "完成反馈" : "Completion feedback"}</h3>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <label className="space-y-2">
          <span className="text-sm font-medium">{zh ? "实际小时数" : "Actual hours"}</span>
          <input
            type="number"
            min={0}
            step={0.25}
            value={actualHours}
            onChange={(event) => onChange({ actualTimeSpentMinutes: Math.round(Number(event.target.value) * 60) })}
            className="focus-ring w-full rounded-md border border-line px-3 py-2"
          />
        </label>
        <label className="space-y-2">
          <span className="text-sm font-medium">{zh ? "难度 1-5" : "Difficulty 1-5"}</span>
          <input
            type="number"
            min={1}
            max={5}
            value={difficultyRating ?? 3}
            onChange={(event) => onChange({ difficultyRating: Number(event.target.value) })}
            className="focus-ring w-full rounded-md border border-line px-3 py-2"
          />
        </label>
        <label className="space-y-2">
          <span className="text-sm font-medium">{zh ? "完成百分比" : "Completion %"}</span>
          <input
            type="number"
            min={0}
            max={100}
            value={completionRate ?? 100}
            onChange={(event) => onChange({ completionRate: Number(event.target.value) })}
            className="focus-ring w-full rounded-md border border-line px-3 py-2"
          />
        </label>
      </div>
      <label className="mt-4 block space-y-2">
        <span className="text-sm font-medium">{zh ? "反馈详情 / 明天怎么改" : "Feedback detail / how to adjust tomorrow"}</span>
        <textarea
          rows={4}
          value={feedbackDetail}
          onChange={(event) => onFeedbackDetailChange(event.target.value)}
          placeholder={
            zh
              ? "例如：明天的内容我已经会了，请重新规划为更进阶、更贴近科研/项目的任务；要给我具体资源链接、代码文件、函数名和验收标准。"
              : "Example: I already know tomorrow's content. Replan it into a more advanced research/project task with exact links, files, functions, and acceptance criteria."
          }
          className="focus-ring w-full rounded-md border border-line px-3 py-2 text-sm"
        />
        <span className="block text-xs text-slate-500">
          {zh ? "这段话会发给 AI，用来重写下一天任务。" : "This text is sent to AI to rewrite the next day."}
        </span>
      </label>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onChange({ status: "in_progress" })}
          className={`rounded-md border px-3 py-2 text-sm ${status === "in_progress" ? "border-pine bg-mist" : "border-line"}`}
        >
          {zh ? "进行中" : "In progress"}
        </button>
        <button
          type="button"
          onClick={() => onChange({ status: "skipped" })}
          className={`rounded-md border px-3 py-2 text-sm ${status === "skipped" ? "border-coral bg-[#fff7f4]" : "border-line"}`}
        >
          {zh ? "跳过" : "Skipped"}
        </button>
        <button type="button" disabled={completing} onClick={onComplete} className="ml-auto rounded-md bg-pine px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
          {buttonLabel}
        </button>
      </div>
      {completing ? (
        <div className="mt-4 rounded-lg border border-line bg-mist p-3">
          <div className="flex items-center justify-between gap-3 text-xs text-slate-600">
            <span>{progressLabel}</span>
            <span>{Math.round(adjustmentProgress)}% · {adjustmentElapsedSeconds}s</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
            <div
              className="h-full rounded-full bg-pine transition-all duration-700 ease-out"
              style={{ width: `${Math.min(100, adjustmentProgress)}%` }}
            />
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            {expectedAdjustment
              ? zh ? "检测到反馈明显偏离计划或你填写了调整要求，正在调用 AI。请不要重复点击。" : "Feedback differs from the plan or includes adjustment notes, so AI is being called. Avoid clicking again."
              : zh ? "如果反馈接近原计划，只会保存完成，不会调用 AI。" : "If feedback is close to the plan, this will only save completion and skip AI."}
          </p>
        </div>
      ) : null}
    </div>
  );
}
