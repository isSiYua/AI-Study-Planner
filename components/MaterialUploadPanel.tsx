"use client";

import { useEffect, useState } from "react";
import { Download, FileArchive, Trash2, Upload } from "lucide-react";
import type { DocumentMaterial } from "@/lib/types";
import type { Locale } from "@/lib/i18n";

function previewSummary(summary?: string) {
  if (!summary) return "";
  const cleaned = summary
    .replace(/\n{3,}/g, "\n\n")
    .replace(/MinerU transcription failed or is not configured:[\s\S]*/i, "MinerU 转录未启用或失败，已使用内置 Markdown fallback。")
    .replace(/^# .+\n+/, "")
    .trim();
  return cleaned.length > 220 ? `${cleaned.slice(0, 220).trim()}...` : cleaned;
}

function statusLabel(status: DocumentMaterial["parseStatus"], zh: boolean) {
  if (status === "transcribing") return zh ? "转录中" : "Transcribing";
  if (status === "uploaded") return zh ? "已上传" : "Uploaded";
  if (status === "parsed") return zh ? "已解析" : "Parsed";
  return zh ? "失败" : "Failed";
}

export function MaterialUploadPanel({
  projectId,
  initialMaterials,
  locale
}: {
  projectId: string;
  initialMaterials: DocumentMaterial[];
  locale: Locale;
}) {
  const zh = locale === "zh";
  const [materials, setMaterials] = useState(initialMaterials);
  const [uploading, setUploading] = useState(false);
  const [uploadElapsedSeconds, setUploadElapsedSeconds] = useState(0);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const hasTranscribingMaterial = materials.some((material) => material.parseStatus === "transcribing");

  useEffect(() => {
    if (!uploading) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setUploadElapsedSeconds((seconds) => seconds + 1);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [uploading]);

  useEffect(() => {
    if (!hasTranscribingMaterial) return undefined;

    const refreshMaterials = async () => {
      const response = await fetch(`/api/projects/${projectId}/materials`);
      if (!response.ok) return;
      const data = await response.json();
      setMaterials(data.materials || []);
    };

    const timer = window.setInterval(refreshMaterials, 2500);
    void refreshMaterials();

    return () => window.clearInterval(timer);
  }, [hasTranscribingMaterial, projectId]);

  async function upload(formData: FormData) {
    setUploading(true);
    setUploadElapsedSeconds(0);
    setMessage("");
    formData.set("projectId", projectId);

    try {
      const response = await fetch("/api/materials/upload", {
        method: "POST",
        body: formData
      });
      const data = await response.json();

      if (response.ok) {
        setMaterials((current) => [data.material, ...current]);
        setMessage(zh ? "文件已保存，正在后台转录。你可以留在本页观察状态，也可以先返回项目。" : "File saved. Transcription is running in the background.");
      } else {
        setMessage(data.error || (zh ? "上传失败" : "Upload failed"));
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : zh ? "上传失败" : "Upload failed");
    } finally {
      setUploading(false);
      setUploadElapsedSeconds(0);
    }
  }

  async function deleteMaterial(materialId: string) {
    if (!window.confirm(zh ? "删除这个学习资料？AI 后续规划将不再使用它。" : "Delete this material? AI planning will stop using it.")) {
      return;
    }

    setDeletingId(materialId);
    setMessage("");

    try {
      const response = await fetch(`/api/materials/${materialId}`, { method: "DELETE" });
      const data = await response.json();

      if (response.ok) {
        setMaterials((current) => current.filter((material) => material.id !== materialId));
        setMessage(zh ? "资料已删除，AI 后续不会再使用它。" : "Material deleted. AI planning will no longer use it.");
      } else {
        setMessage(data.error || (zh ? "删除失败" : "Delete failed"));
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : zh ? "删除失败" : "Delete failed");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <form action={upload} className="rounded-lg border border-line bg-white p-5">
        <h2 className="font-semibold">{zh ? "上传学习资料" : "Upload learning material"}</h2>
        <p className="mt-2 text-sm text-slate-600">
          {zh
            ? "上传后会保存原文件，并生成 AI 可读的 Markdown 转录。配置 MinerU 后可更好保留公式、表格和复杂版式。"
            : "Uploads are saved with an AI-readable Markdown transcript. Configure MinerU for better formulas, tables, and complex layouts."}
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            name="file"
            type="file"
            accept=".pdf,.pptx,.docx,.txt,.md"
            required
            className="focus-ring flex-1 rounded-md border border-line bg-white px-3 py-2 text-sm"
          />
          <button
            disabled={uploading}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-pine px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            {uploading ? (zh ? "上传中..." : "Uploading...") : (zh ? "上传" : "Upload")}
          </button>
        </div>
        {uploading ? (
          <div className="mt-4 rounded-md border border-line bg-mist p-3">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="font-medium text-pine">
                {zh ? "正在保存原文件并生成 Markdown 转录" : "Saving the file and generating a Markdown transcript"}
              </span>
              <span className="text-slate-500">
                {zh ? `已用 ${uploadElapsedSeconds} 秒` : `${uploadElapsedSeconds}s elapsed`}
              </span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
              <div className="h-full w-1/3 animate-[material-progress_1.2s_ease-in-out_infinite] rounded-full bg-pine" />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {zh
                ? "这是运行状态指示，不是预计完成百分比。MinerU 或 PDF 转录可能需要几分钟，请不要重复提交同一个文件。"
                : "This indicates that work is still running, not a fake completion percentage. MinerU or PDF transcription can take minutes; avoid submitting the same file again."}
            </p>
          </div>
        ) : null}
        {message ? <p className="mt-3 text-sm text-slate-600">{message}</p> : null}
      </form>

      <section className="space-y-3">
        <h2 className="font-semibold">{zh ? "学习资料" : "Materials"}</h2>
        {materials.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {materials.map((material) => (
              <article key={material.id} className="rounded-lg border border-line bg-white p-4">
                <div className="flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="break-words font-medium">{material.fileName}</h3>
                    <p className="mt-1 text-xs uppercase tracking-wide text-slate-500">
                      {material.fileType} · {statusLabel(material.parseStatus, zh)}
                      {material.markdownPath ? " · MD" : ""}
                      {material.latexPath ? " · LaTeX" : ""}
                    </p>
                  </div>
                  {material.parseStatus === "transcribing" ? (
                    <div className="rounded-md border border-line bg-mist p-2">
                      <div className="flex items-center justify-between gap-3 text-xs text-slate-600">
                        <span>{zh ? "后台正在转录，完成后会自动出现下载按钮。" : "Background transcription is running. Download buttons will appear when it finishes."}</span>
                        <span>{zh ? "自动刷新" : "Auto-refreshing"}</span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
                        <div className="h-full w-1/3 animate-[material-progress_1.2s_ease-in-out_infinite] rounded-full bg-pine" />
                      </div>
                    </div>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`/api/materials/${material.id}/download?type=original`}
                      className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-xs text-slate-600 hover:bg-mist"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      {zh ? "原文件" : "Original"}
                    </a>
                    {material.markdownPath ? (
                      <a
                        href={`/api/materials/${material.id}/download?type=markdown`}
                        className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-xs text-pine hover:bg-mist"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Markdown
                      </a>
                    ) : null}
                    {material.markdownPath ? (
                      <a
                        href={`/api/materials/${material.id}/download?type=package`}
                        className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-xs text-pine hover:bg-mist"
                      >
                        <FileArchive className="h-3.5 w-3.5" aria-hidden="true" />
                        {zh ? "整包" : "Package"}
                      </a>
                    ) : null}
                    {material.latexPath ? (
                      <a
                        href={`/api/materials/${material.id}/download?type=latex`}
                        className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-xs text-pine hover:bg-mist"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        LaTeX
                      </a>
                    ) : null}
                    <button
                      type="button"
                      disabled={deletingId === material.id}
                      onClick={() => deleteMaterial(material.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50 disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {deletingId === material.id ? (zh ? "删除中" : "Deleting") : zh ? "删除" : "Delete"}
                    </button>
                    <span className="text-xs text-slate-500">{new Date(material.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
                {material.summary ? (
                  <p className="mt-3 max-h-24 overflow-hidden whitespace-pre-wrap text-sm leading-6 text-slate-700">{previewSummary(material.summary)}</p>
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-line bg-white p-6 text-sm text-slate-600">
            {zh ? "还没有上传资料。" : "No uploaded materials yet."}
          </div>
        )}
      </section>
    </div>
  );
}
