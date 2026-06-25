"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Locale } from "@/lib/i18n";

export function DeleteProjectButton({
  projectId,
  projectTitle,
  locale
}: {
  projectId: string;
  projectTitle: string;
  locale: Locale;
}) {
  const router = useRouter();
  const zh = locale === "zh";
  const [deleting, setDeleting] = useState(false);

  async function deleteProject() {
    const confirmed = window.confirm(
      zh
        ? `确定删除「${projectTitle}」吗？这个操作会删除项目、每日计划和上传资料记录。`
        : `Delete "${projectTitle}"? This removes the project, daily plan, and material records.`
    );
    if (!confirmed) return;

    setDeleting(true);
    const response = await fetch(`/api/projects/${projectId}`, { method: "DELETE" });
    setDeleting(false);

    if (response.ok) {
      router.push("/");
      router.refresh();
    } else {
      const text = await response.text();
      alert(text || (zh ? "删除失败" : "Delete failed"));
    }
  }

  return (
    <button
      type="button"
      onClick={deleteProject}
      disabled={deleting}
      className="inline-flex items-center justify-center gap-2 rounded-md border border-coral bg-white px-4 py-2 text-sm text-coral hover:bg-[#fff7f4] disabled:opacity-60"
    >
      <Trash2 className="h-4 w-4" aria-hidden="true" />
      {deleting ? (zh ? "删除中..." : "Deleting...") : (zh ? "删除项目" : "Delete project")}
    </button>
  );
}
