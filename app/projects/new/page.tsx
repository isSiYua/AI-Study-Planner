import { ProjectForm } from "@/components/ProjectForm";
import { getLocale } from "@/lib/i18n";

export default async function NewProjectPage() {
  const locale = await getLocale();
  const zh = locale === "zh";
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-sm font-medium text-pine">{zh ? "新建学习项目" : "New learning project"}</p>
        <h1 className="mt-2 text-3xl font-semibold">{zh ? "描述你想学什么。" : "Describe what you want to learn."}</h1>
        <p className="mt-3 text-slate-600">
          {zh ? "直接写你的学习目标、当前水平和资料，系统会用 AI 生成可复用的每日学习计划。" : "Write your goal, current level, and materials; the system will generate a reusable AI study plan."}
        </p>
      </div>
      <section className="rounded-lg border border-line bg-white p-6 shadow-sm">
        <ProjectForm locale={locale} />
      </section>
    </div>
  );
}
