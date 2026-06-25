import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { deleteMaterial } from "@/lib/db/queries";

export const runtime = "nodejs";

async function removeFile(filePath?: string) {
  if (!filePath) return;
  await fs.rm(filePath, { force: true });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ materialId: string }> }) {
  const { materialId } = await params;
  const material = deleteMaterial(materialId);

  if (!material) {
    return NextResponse.json({ error: "Material not found" }, { status: 404 });
  }

  await Promise.allSettled([
    removeFile(material.storagePath),
    removeFile(material.markdownPath),
    removeFile(material.latexPath),
    material.markdownPath
      ? fs.rm(path.dirname(material.markdownPath), { recursive: true, force: true })
      : Promise.resolve()
  ]);

  return NextResponse.json({ ok: true });
}
