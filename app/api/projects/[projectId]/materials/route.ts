import { NextResponse } from "next/server";
import { getProject, listMaterials } from "@/lib/db/queries";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const project = getProject(projectId);

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  return NextResponse.json({ materials: listMaterials(projectId) });
}
