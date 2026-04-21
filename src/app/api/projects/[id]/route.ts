import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { duplicateProject, getProjectBuilder } from "@/server/data/projects";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const project = await getProjectBuilder(id);
  if (!project) {
    return NextResponse.json({ message: "Project not found" }, { status: 404 });
  }

  return NextResponse.json(project);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await request.json();

  if (body?.action === "duplicate") {
    const project = await duplicateProject(id);
    return NextResponse.json(project, { status: 201 });
  }

  return NextResponse.json({ message: "Unsupported action" }, { status: 400 });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await request.json();

  if (body?.action === "archive") {
    await prisma.project.update({
      where: { id },
      data: { status: "archived" },
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ message: "Unsupported action" }, { status: 400 });
}
