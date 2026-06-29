"use client";

import type { StudyDay } from "@/lib/types";
import type { Locale } from "@/lib/i18n";

const statusStyles = {
  not_started: "bg-slate-100 text-slate-600",
  in_progress: "bg-amber-100 text-amber-800",
  completed: "bg-emerald-100 text-emerald-800",
  skipped: "bg-rose-100 text-rose-800"
};

export function DayList({
  days,
  selectedDay,
  onSelect,
  locale
}: {
  days: StudyDay[];
  selectedDay: number;
  onSelect: (day: number) => void;
  locale: Locale;
}) {
  const zh = locale === "zh";
  return (
    <aside className="max-h-[calc(100vh-150px)] overflow-auto rounded-lg border border-line bg-white">
      <div className="sticky top-0 border-b border-line bg-white px-3 py-3">
        <h2 className="font-semibold">{zh ? "每日计划" : "Daily plan"}</h2>
      </div>
      <div className="divide-y divide-line">
        {days.map((day) => (
          <button
            key={day.id}
            type="button"
            onClick={() => onSelect(day.day)}
            className={`block w-full px-3 py-3 text-left hover:bg-mist ${selectedDay === day.day ? "bg-mist" : ""}`}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium">{zh ? `第 ${day.day} 天` : `Day ${day.day}`}</span>
              <span className={`rounded-md px-1.5 py-0.5 text-[10px] ${statusStyles[day.status]}`}>
                {zh ? ({ not_started: "未开始", in_progress: "进行中", completed: "已完成", skipped: "已跳过" }[day.status]) : day.status.replace("_", " ")}
              </span>
            </div>
            <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-600">{day.title.replace(/^Day \d+:\s*/, "")}</p>
          </button>
        ))}
      </div>
    </aside>
  );
}
