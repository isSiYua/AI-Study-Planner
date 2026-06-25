import Link from "next/link";
import { ArrowRight, CalendarDays } from "lucide-react";
import type { ProjectWithProgress } from "@/lib/types";
import { ProgressBar } from "./ProgressBar";
import type { Locale } from "@/lib/i18n";

export function ProjectCard({ project, locale }: { project: ProjectWithProgress; locale: Locale }) {
  const zh = locale === "zh";
  return (
    <Link
      href={`/projects/${project.id}`}
      className="block rounded-lg border border-line bg-white p-5 shadow-sm transition hover:border-pine hover:shadow-md focus-ring"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-pine">
            {zh ? ({ active: "进行中", paused: "已暂停", completed: "已完成" }[project.status]) : project.status}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-ink">{project.title}</h2>
          <p className="mt-2 text-sm text-slate-600">{project.topic}</p>
        </div>
        <span className="rounded-md bg-mist px-2 py-1 text-xs text-slate-600">{zh ? `第 ${project.currentDay} 天` : `Day ${project.currentDay}`}</span>
      </div>
      <p className="mt-4 line-clamp-2 text-sm text-slate-700">{project.goal}</p>
      <div className="mt-5 space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>{zh ? `已完成 ${project.completedDays} / ${project.totalDays} 天` : `${project.completedDays} / ${project.totalDays} days complete`}</span>
          <span>{project.progressPercent}%</span>
        </div>
        <ProgressBar value={project.progressPercent} />
      </div>
      <div className="mt-5 flex items-center justify-between text-sm">
        <span className="flex items-center gap-2 text-slate-600">
          <CalendarDays className="h-4 w-4" aria-hidden="true" />
          {zh ? `${project.durationDays} 天 · 每天 ${project.dailyAvailableHours} 小时` : `${project.durationDays} days · ${project.dailyAvailableHours}h/day`}
        </span>
        <span className="inline-flex items-center gap-1 font-medium text-pine">
          {zh ? "打开" : "Open"} <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
