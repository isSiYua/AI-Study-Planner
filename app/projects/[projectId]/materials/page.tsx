import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { getProject, listMaterials } from "@/lib/db/queries";
import { MaterialUploadPanel } from "@/components/MaterialUploadPanel";
import { getLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function MaterialsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const locale = await getLocale();
  const zh = locale === "zh";
  const project = getProject(projectId);
  if (!project) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href={`/projects/${project.id}`} className="inline-flex items-center gap-2 text-sm text-pine hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {zh ? "返回项目" : "Back to project"}
      </Link>
      <div>
        <p className="text-sm font-medium text-pine">{project.title}</p>
        <h1 className="mt-2 text-3xl font-semibold">{zh ? "学习资料" : "Materials"}</h1>
        <p className="mt-3 text-slate-600">{zh ? "上传课程 PDF、幻灯片、笔记或 Markdown，后续可用于 AI 规划。" : "Upload course PDFs, slides, notes, or markdown for future AI planning."}</p>
      </div>
      <MaterialUploadPanel projectId={project.id} initialMaterials={listMaterials(project.id)} locale={locale} />
    </div>
  );
}
