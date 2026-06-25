import { NextResponse } from "next/server";
import { deleteProject, getProject, listMaterials, listStudyDays, updateProjectStatus } from "@/lib/db/queries";
import type { ProjectStatus } from "@/lib/types";
import fs from "fs/promises";
import path from "path";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const project = getProject(projectId);
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  return NextResponse.json({
    project,
    days: listStudyDays(projectId),
    materials: listMaterials(projectId)
  });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const body = (await request.json()) as { status?: ProjectStatus };
  if (body.status) {
    updateProjectStatus(projectId, body.status);
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const deleted = deleteProject(projectId);

  if (!deleted) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  await fs.rm(path.join(process.cwd(), "uploads", projectId), { recursive: true, force: true });

  return NextResponse.json({ ok: true });
}
