import type {
  ComplexityLevel,
  Project,
  ProjectTask,
  TeamMember,
} from "@prisma/client";

import {
  COMPLEXITY_MULTIPLIERS,
  FLOW_EFFORT_HOURS,
  MATURITY_MULTIPLIERS,
  PARALLELIZATION_OVERHEAD,
  SCREEN_EFFORT_HOURS,
  STAKEHOLDER_MULTIPLIERS,
  TEAM_EFFICIENCY_BY_LEVEL,
  TSHIRT_BY_HOURS,
} from "@/lib/constants";

function roundHours(value: number) {
  return Math.round(value * 10) / 10;
}

function getParallelizationFactor(teamCount: number) {
  if (teamCount <= 1) return PARALLELIZATION_OVERHEAD[1];
  if (teamCount === 2) return PARALLELIZATION_OVERHEAD[2];
  if (teamCount === 3) return PARALLELIZATION_OVERHEAD[3];
  return PARALLELIZATION_OVERHEAD[4];
}

export function getTeamAdjustment(teamMembers: TeamMember[]) {
  if (teamMembers.length === 0) {
    return 1;
  }

  const efficiency =
    teamMembers.reduce((total, member) => {
      const allocation = member.allocationPercent / 100;
      const levelEfficiency = TEAM_EFFICIENCY_BY_LEVEL[member.level];
      return total + allocation * levelEfficiency * member.efficiencyFactor;
    }, 0) / teamMembers.length;

  const collaborationOverhead = getParallelizationFactor(teamMembers.length);

  return collaborationOverhead / Math.max(efficiency, 0.6);
}

export function getComplexityMultiplier(
  complexityLevel: ComplexityLevel,
  stakeholderComplexity: ComplexityLevel,
  designMaturity: ComplexityLevel,
) {
  return (
    COMPLEXITY_MULTIPLIERS[complexityLevel] *
    STAKEHOLDER_MULTIPLIERS[stakeholderComplexity] *
    MATURITY_MULTIPLIERS[designMaturity]
  );
}

export function getTshirtSize(hours: number) {
  return TSHIRT_BY_HOURS.find((option) => hours <= option.max)?.size ?? "XL";
}

export function calculateTaskHours(params: {
  baseHours: number;
  project: Project;
  teamMembers: TeamMember[];
  rowType: ProjectTask["rowType"];
  complexity?: ComplexityLevel;
  manualHours?: number | null;
  isLocked?: boolean;
}) {
  const {
    baseHours,
    project,
    teamMembers,
    rowType,
    complexity = project.complexityLevel,
    manualHours,
    isLocked,
  } = params;

  const rawBase =
    rowType === "flow"
      ? FLOW_EFFORT_HOURS[complexity]
      : rowType === "screen"
        ? SCREEN_EFFORT_HOURS[complexity]
        : baseHours;

  if (isLocked && typeof manualHours === "number") {
    return {
      estimatedHours: roundHours(rawBase),
      adjustedHours: roundHours(manualHours),
      finalHours: roundHours(manualHours),
      tshirtSize: getTshirtSize(manualHours),
      explanation: [
        `Base effort ${roundHours(rawBase)}h`,
        `Manual override preserved at ${roundHours(manualHours)}h`,
      ],
    };
  }

  const complexityMultiplier = getComplexityMultiplier(
    project.complexityLevel,
    project.stakeholderComplexity,
    project.designMaturity,
  );
  const teamAdjustment = getTeamAdjustment(teamMembers);
  const adjusted = rawBase * complexityMultiplier;
  const final = adjusted * teamAdjustment;

  return {
    estimatedHours: roundHours(rawBase),
    adjustedHours: roundHours(adjusted),
    finalHours: roundHours(final),
    tshirtSize: getTshirtSize(final),
    explanation: [
      `Base effort ${roundHours(rawBase)}h`,
      `Complexity multiplier x${complexityMultiplier.toFixed(2)}`,
      `Team adjustment x${teamAdjustment.toFixed(2)}`,
      `Final ${roundHours(final)}h`,
    ],
  };
}

export function rollupTaskHours(tasks: ProjectTask[]) {
  const map = new Map(tasks.map((task) => [task.id, { ...task }]));
  const childrenByParent = new Map<string, ProjectTask[]>();

  for (const task of tasks) {
    if (!task.parentTaskId) continue;
    const current = childrenByParent.get(task.parentTaskId) ?? [];
    current.push(task);
    childrenByParent.set(task.parentTaskId, current);
  }

  const visited = new Set<string>();

  function visit(id: string): number {
    if (visited.has(id)) {
      return map.get(id)?.finalHours ?? 0;
    }

    visited.add(id);
    const task = map.get(id);
    if (!task) return 0;
    const children = childrenByParent.get(id) ?? [];
    if (children.length === 0) return task.finalHours;

    const total = children.reduce((sum, child) => sum + visit(child.id), 0);
    task.finalHours = roundHours(total);
    task.adjustedHours = roundHours(total);
    map.set(id, task);
    return total;
  }

  for (const task of tasks) {
    visit(task.id);
  }

  return Array.from(map.values());
}
