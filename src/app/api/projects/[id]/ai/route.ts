import { NextResponse } from "next/server";

import { getSuggestionBundle } from "@/server/ai/service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const payload = await request.json();
  const suggestions = await getSuggestionBundle({
    projectId: id,
    mode: payload.mode,
    taskId: payload.taskId,
  });

  return NextResponse.json(suggestions);
}
