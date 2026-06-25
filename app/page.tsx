import Link from "next/link";
import { Plus } from "lucide-react";
import { listProjects } from "@/lib/db/queries";
import { ProjectCard } from "@/components/ProjectCard";
import { getLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const locale = await getLocale();
  const zh = locale === "zh";
  const projects = listProjects();
  const activeProject = projects.find((project) => project.status === "active");

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-4 border-b border-line pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-pine">{zh ? "学习操作系统" : "Learning OS"}</p>
          <h1 className="mt-2 text-3xl font-semibold text-ink">{zh ? "打开页面，直接开始今天要学的东西。" : "Open the app, start today's study."}</h1>
          <p className="mt-3 max-w-2xl text-slate-600">
            {zh
              ? "可复用的学习项目、每日任务、笔记、进度和 AI 规划接口。PyTorch 只是第一个示例模板。"
              : "Reusable projects, daily tasks, notes, progress, and AI-ready planning without locking the app to PyTorch."}
          </p>
        </div>
        <Link
          href="/projects/new"
          className="inline-flex items-center justify-center gap-2 rounded-md bg-pine px-4 py-2.5 text-sm font-medium text-white hover:bg-[#12564b]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {zh ? "创建项目" : "Create project"}
        </Link>
      </section>

      {activeProject ? (
        <section className="rounded-lg border border-line bg-white p-5">
          <p className="text-sm font-medium text-pine">{zh ? "当前进行中的项目" : "Current active project"}</p>
          <div className="mt-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-semibold">{activeProject.title}</h2>
              <p className="mt-1 text-sm text-slate-600">{zh ? `继续第 ${activeProject.currentDay} 天。` : `Continue with Day ${activeProject.currentDay}.`}</p>
            </div>
            <Link className="rounded-md border border-line px-4 py-2 text-sm hover:bg-mist" href={`/projects/${activeProject.id}`}>
              {zh ? "继续学习" : "Continue"}
            </Link>
          </div>
        </section>
      ) : null}

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">{zh ? "学习项目" : "Projects"}</h2>
          <span className="text-sm text-slate-500">{zh ? `共 ${projects.length} 个` : `${projects.length} total`}</span>
        </div>
        {projects.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} locale={locale} />
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-line bg-white p-8 text-center">
            <h3 className="text-lg font-semibold">{zh ? "还没有学习项目" : "No learning projects yet"}</h3>
            <p className="mt-2 text-sm text-slate-600">{zh ? "创建一个可复用学习项目，或者从 PyTorch 示例模板开始。" : "Create a reusable study project or start from the PyTorch demo template."}</p>
            <Link className="mt-5 inline-flex rounded-md bg-pine px-4 py-2 text-sm font-medium text-white" href="/projects/new">
              {zh ? "创建第一个项目" : "Create first project"}
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
