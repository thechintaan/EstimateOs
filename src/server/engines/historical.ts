import type {
  HistoricalEstimate,
  Project,
  ProjectTask,
  TeamMember,
} from "@prisma/client";

import type { HistoricalMatch } from "@/lib/domain";

function normalizePhases(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === "string");
}

function parseStructuredJson(value: unknown) {
  if (!value || typeof value !== "object") {
    return { totalHours: 0, commonSubtasks: [] as string[] };
  }

  const candidate = value as Record<string, unknown>;

  return {
    totalHours:
      typeof candidate.totalHours === "number" ? candidate.totalHours : 0,
    commonSubtasks: Array.isArray(candidate.commonSubtasks)
      ? candidate.commonSubtasks.filter(
          (item): item is string => typeof item === "string",
        )
      : [],
  };
}

function getTeamShape(teamMembers: TeamMember[]) {
  return {
    size: teamMembers.length,
    leadCount: teamMembers.filter((member) => member.level === "lead").length,
    seniorCount: teamMembers.filter((member) => member.level === "senior").length,
  };
}

export function scoreHistoricalMatches(
  project: Project,
  teamMembers: TeamMember[],
  tasks: ProjectTask[],
  items: HistoricalEstimate[],
): HistoricalMatch[] {
  const selectedPhases = new Set(tasks.map((task) => task.phaseKey));
  const teamShape = getTeamShape(teamMembers);

  return items
    .map((item) => {
      let score = 0;
      if (item.projectType === project.projectType) score += 30;
      if (item.platformType === project.platformType) score += 20;
      if (item.complexityLevel === project.complexityLevel) score += 20;

      const itemPhases = normalizePhases(item.selectedPhaseKeys);
      score += itemPhases.filter((phase) => selectedPhases.has(phase)).length * 6;

      const shapeText = item.teamShapeSummary.toLowerCase();
      if (shapeText.includes("lead") && teamShape.leadCount > 0) score += 8;
      if (shapeText.includes("senior") && teamShape.seniorCount > 0) score += 8;
      score += Math.max(0, 8 - Math.abs(shapeText.length - teamShape.size * 10));

      const structured = parseStructuredJson(item.structuredJson);

      return {
        id: item.id,
        title: item.title,
        score,
        totalHours: structured.totalHours,
        projectType: item.projectType,
        platformType: item.platformType,
        complexityLevel: item.complexityLevel,
        commonSubtasks: structured.commonSubtasks,
      };
    })
    .sort((left, right) => right.score - left.score)
    .slice(0, 4);
}
