import { notFound } from "next/navigation";
import { getProject, listMaterials, listStudyDays } from "@/lib/db/queries";
import { ProjectWorkspace } from "@/components/ProjectWorkspace";
import { getLocale } from "@/lib/i18n";
import { getRuntimeAISettings } from "@/lib/ai/settings";

export const dynamic = "force-dynamic";

export default async function ProjectPage({
  params,
  searchParams
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ generate?: string }>;
}) {
  const { projectId } = await params;
  const { generate } = await searchParams;
  const locale = await getLocale();
  const project = getProject(projectId);
  if (!project) notFound();

  const days = listStudyDays(project.id);
  const materials = listMaterials(project.id);
  const settings = getRuntimeAISettings();
  const aiConfigured = Boolean(settings.baseUrl && settings.apiKeyConfigured && settings.modelName);
  return (
    <ProjectWorkspace
      project={project}
      initialDays={days}
      initialMaterials={materials}
      locale={locale}
      aiConfigured={aiConfigured}
      autoGenerateAI={generate === "1"}
    />
  );
}
