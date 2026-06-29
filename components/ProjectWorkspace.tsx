"use client";

import { useState } from "react";
import Link from "next/link";
import { FileText } from "lucide-react";
import type { DocumentMaterial, LearningProject, StudyDay } from "@/lib/types";
import type { Locale } from "@/lib/i18n";
import { DayDetail } from "./DayDetail";
import { DayList } from "./DayList";
import { ProgressBar } from "./ProgressBar";
import { DeleteProjectButton } from "./DeleteProjectButton";
import { AIGeneratePlanButton } from "./AIGeneratePlanButton";
import { ProjectReplanPanel } from "./ProjectReplanPanel";
import { GenerateMoreDaysButton } from "./GenerateMoreDaysButton";

function isRollingPlaceholder(day?: StudyDay) {
  if (!day) return false;
  return Boolean(
    day.title.includes("待滚动生成") ||
    day.title.includes("Pending rolling generation") ||
    day.adjustmentNote?.includes("滚动生成占位") ||
    day.adjustmentNote?.includes("rolling placeholder")
  );
}

export function ProjectWorkspace({
  project,
  initialDays,
  initialMaterials,
  locale,
  aiConfigured,
  autoGenerateAI = false
}: {
  project: LearningProject;
  initialDays: StudyDay[];
  initialMaterials: DocumentMaterial[];
  locale: Locale;
  aiConfigured: boolean;
  autoGenerateAI?: boolean;
}) {
  const zh = locale === "zh";
  const firstOpen = initialDays.find((day) => day.status !== "completed") ?? initialDays[0];
  const [days, setDays] = useState(initialDays);
  const [selectedDay, setSelectedDay] = useState(firstOpen?.day ?? 1);
  const [goalExpanded, setGoalExpanded] = useState(false);
  const current = days.find((day) => day.day === selectedDay) ?? days[0];
  const completed = days.filter((day) => day.status === "completed").length;
  const progress = days.length ? Math.round((completed / days.length) * 100) : 0;
  const goalIsLong = project.goal.length > 220 || project.goal.split(/\r?\n/).length > 4;

  function handleDaySaved(updated: StudyDay) {
    setDays((existing) => existing.map((day) => (day.day === updated.day ? updated : day)));
  }

  return (
    <div className="space-y-6">
      <section className="border-b border-line pb-5">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-sm font-medium text-pine">{project.topic}</p>
            <h1 className="mt-2 text-3xl font-semibold">{project.title}</h1>
            <div className="mt-2 max-w-3xl">
              <p className={`whitespace-pre-wrap text-slate-600 ${goalExpanded ? "" : "max-h-28 overflow-hidden"}`}>
                {project.goal}
              </p>
              {goalIsLong ? (
                <button
                  type="button"
                  onClick={() => setGoalExpanded((expanded) => !expanded)}
                  className="mt-2 text-sm font-medium text-pine hover:underline"
                >
                  {goalExpanded ? (zh ? "收起项目描述" : "Collapse description") : (zh ? "展开完整描述" : "Show full description")}
                </button>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <AIGeneratePlanButton
              projectId={project.id}
              locale={locale}
              aiConfigured={aiConfigured}
              initialMaterials={initialMaterials}
              autoStart={autoGenerateAI}
            />
            <Link
              href={`/projects/${project.id}/materials`}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-line bg-white px-4 py-2 text-sm hover:bg-mist"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              {zh ? "学习资料" : "Materials"}
            </Link>
            <DeleteProjectButton projectId={project.id} projectTitle={project.title} locale={locale} />
          </div>
        </div>
        <div className="mt-5 max-w-xl space-y-2">
          <div className="flex justify-between text-sm text-slate-600">
            <span>{zh ? `已完成 ${completed} / ${days.length} 天` : `${completed} / ${days.length} days complete`}</span>
            <span>{progress}%</span>
          </div>
          <ProgressBar value={progress} />
        </div>
      </section>

      <ProjectReplanPanel projectId={project.id} locale={locale} aiConfigured={aiConfigured} />

      <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
        <DayList days={days} selectedDay={selectedDay} onSelect={setSelectedDay} locale={locale} />
        <div className="space-y-4">
          {isRollingPlaceholder(current) ? (
            <GenerateMoreDaysButton
              projectId={project.id}
              startDay={current.day}
              locale={locale}
              aiConfigured={aiConfigured}
            />
          ) : null}
          {current ? (
            <DayDetail
              key={current.id}
              project={project}
              day={current}
              onDaySaved={handleDaySaved}
              onNextDayAdjusted={handleDaySaved}
              locale={locale}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
