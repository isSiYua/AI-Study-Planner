import { getMaterial, updateMaterialTranscription } from "@/lib/db/queries";
import { transcribeMaterial } from "./transcribeMaterial";

const runningJobs = new Set<string>();

export function startMaterialTranscriptionJob(input: {
  materialId: string;
  sourcePath: string;
  fileName: string;
  fileType: "pdf" | "pptx" | "docx" | "txt" | "md";
  projectId: string;
}) {
  if (runningJobs.has(input.materialId)) return;
  runningJobs.add(input.materialId);

  void (async () => {
    try {
      const material = getMaterial(input.materialId);
      if (!material) return;

      const transcription = await transcribeMaterial({
        sourcePath: input.sourcePath,
        fileName: input.fileName,
        fileType: input.fileType,
        projectId: input.projectId
      });

      updateMaterialTranscription(input.materialId, {
        markdownPath: transcription.markdownPath,
        latexPath: transcription.latexPath,
        parseStatus: transcription.status,
        summary: transcription.summary
      });
    } catch (error) {
      updateMaterialTranscription(input.materialId, {
        parseStatus: "failed",
        summary: error instanceof Error ? error.message : "Material transcription failed."
      });
    } finally {
      runningJobs.delete(input.materialId);
    }
  })();
}
