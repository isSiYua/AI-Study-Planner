import { randomUUID } from "crypto";
import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { addMaterial } from "@/lib/db/queries";
import { startMaterialTranscriptionJob } from "@/lib/documents/transcriptionJobs";

export const runtime = "nodejs";

const allowedTypes = new Set(["pdf", "pptx", "docx", "txt", "md"]);

export async function POST(request: Request) {
  const form = await request.formData();
  const projectId = String(form.get("projectId") || "");
  const file = form.get("file");

  if (!projectId || !(file instanceof File)) {
    return NextResponse.json({ error: "projectId and file are required" }, { status: 400 });
  }

  const extension = file.name.split(".").pop()?.toLowerCase() || "txt";
  if (!allowedTypes.has(extension)) {
    return NextResponse.json({ error: "Unsupported file type" }, { status: 400 });
  }

  const uploadsDir = path.join(process.cwd(), "uploads", projectId);
  await fs.mkdir(uploadsDir, { recursive: true });

  const safeName = `${randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const storagePath = path.join(uploadsDir, safeName);
  await fs.writeFile(storagePath, Buffer.from(await file.arrayBuffer()));

  const material = addMaterial({
    projectId,
    fileName: file.name,
    fileType: extension as "pdf" | "pptx" | "docx" | "txt" | "md",
    storagePath,
    parseStatus: "transcribing",
    summary: "文件已保存，正在后台生成 Markdown/LaTeX 转录。"
  });

  startMaterialTranscriptionJob({
    materialId: material.id,
    sourcePath: storagePath,
    fileName: file.name,
    fileType: extension as "pdf" | "pptx" | "docx" | "txt" | "md",
    projectId
  });

  return NextResponse.json({ material }, { status: 201 });
}
