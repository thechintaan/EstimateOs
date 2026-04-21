import { prisma } from "@/lib/prisma";
import type { SuggestionRequest } from "@/lib/domain";
import { scoreHistoricalMatches } from "@/server/engines/historical";
import { MockSuggestionProvider } from "@/server/ai/mock-provider";

export async function getSuggestionBundle(request: SuggestionRequest) {
  const project = await prisma.project.findUnique({
    where: { id: request.projectId },
    include: {
      teamMembers: true,
      tasks: true,
      flows: true,
      screens: true,
    },
  });

  if (!project) {
    throw new Error("Project not found");
  }

  const historicalItems = await prisma.historicalEstimate.findMany();
  const historicalMatches = scoreHistoricalMatches(
    project,
    project.teamMembers,
    project.tasks,
    historicalItems,
  );

  const provider = new MockSuggestionProvider({
    project,
    tasks: project.tasks,
    flows: project.flows,
    screens: project.screens,
    teamMembers: project.teamMembers,
    historicalMatches,
  });

  return provider.getSuggestions(request);
}
