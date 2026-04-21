import { NextResponse } from "next/server";

import { getProjectBuilder } from "@/server/data/projects";
import { buildWorkbookBuffer } from "@/server/export/workbook";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const project = await getProjectBuilder(id);
  if (!project) {
    return NextResponse.json({ message: "Project not found" }, { status: 404 });
  }

  const buffer = await buildWorkbookBuffer({
    project: project.project,
    teamMembers: project.teamMembers,
    tasks: project.tasks,
    assumptions: project.assumptions,
    outOfScopeRows: project.outOfScopeRows,
  });

  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${project.project.name
        .replace(/\s+/g, "-")
        .toLowerCase()}-estimate.xlsx"`,
    },
  });
}
