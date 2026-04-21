import { NextResponse } from "next/server";

import { createProject, listProjects } from "@/server/data/projects";

export async function GET() {
  const projects = await listProjects();
  return NextResponse.json(projects);
}

export async function POST(request: Request) {
  const payload = await request.json();
  const project = await createProject(payload);
  return NextResponse.json(project, { status: 201 });
}
