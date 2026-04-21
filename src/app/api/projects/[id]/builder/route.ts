import { NextResponse } from "next/server";

import { updateBuilderProject } from "@/server/data/projects";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const payload = await request.json();
  const project = await updateBuilderProject({
    projectId: id,
    ...payload,
  });

  return NextResponse.json(project);
}
