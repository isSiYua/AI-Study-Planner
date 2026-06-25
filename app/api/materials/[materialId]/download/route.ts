import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { getMaterial } from "@/lib/db/queries";
import { zipDirectory } from "@/lib/documents/zip";

export const runtime = "nodejs";

const contentTypes: Record<string, string> = {
  original: "application/octet-stream",
  markdown: "text/markdown; charset=utf-8",
  latex: "text/plain; charset=utf-8",
  package: "application/zip"
};

export async function GET(request: Request, { params }: { params: Promise<{ materialId: string }> }) {
  const { materialId } = await params;
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "original";
  const material = getMaterial(materialId);

  if (!material) {
    return NextResponse.json({ error: "Material not found" }, { status: 404 });
  }

  const baseName = path.parse(material.fileName).name;
  if (type === "package") {
    if (!material.markdownPath) {
      return NextResponse.json({ error: "Transcript package is not available" }, { status: 404 });
    }

    const transcriptDir = path.dirname(material.markdownPath);
    const archive = await zipDirectory(transcriptDir);
    return new NextResponse(archive, {
      headers: {
        "Content-Type": contentTypes.package,
        "Content-Disposition": `attachment; filename="${encodeURIComponent(`${baseName}-transcript.zip`)}"`
      }
    });
  }

  const selectedPath =
    type === "markdown"
      ? material.markdownPath
      : type === "latex"
        ? material.latexPath
        : material.storagePath;

  if (!selectedPath) {
    return NextResponse.json({ error: "Requested file is not available" }, { status: 404 });
  }

  const file = await fs.readFile(selectedPath);
  const fileName =
    type === "markdown"
      ? `${baseName}.md`
      : type === "latex"
        ? `${baseName}.tex`
        : material.fileName;

  return new NextResponse(file, {
    headers: {
      "Content-Type": contentTypes[type] || "application/octet-stream",
      "Content-Disposition": `attachment; filename="${encodeURIComponent(fileName)}"`
    }
  });
}
