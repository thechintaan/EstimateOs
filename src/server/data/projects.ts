import { Prisma } from "@prisma/client";
import type { ProjectTask } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import type {
  AssumptionInput,
  BuilderProjectPayload,
  FlowInput,
  OutOfScopeInput,
  ProjectFormValues,
  ProjectTaskInput,
  ScreenInput,
  TeamMemberInput,
} from "@/lib/domain";
import { calculateTaskHours, rollupTaskHours } from "@/server/engines/estimation";
import { scoreHistoricalMatches } from "@/server/engines/historical";
import { generateProjectTaskRows } from "@/server/engines/templates";

function asJsonValue<T>(value: T): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value));
}

function mapParentIds(rows: ProjectTaskInput[]) {
  // Build a map from localParentId key → stable UUID (only rows that declare themselves as a parent)
  const idMap = new Map<string, string>();
  for (const row of rows) {
    const key = row.metadata?.localParentId;
    if (key && typeof key === "string" && !idMap.has(key)) {
      idMap.set(key, crypto.randomUUID());
    }
  }

  return rows.map((row) => {
    const ownKey = typeof row.metadata?.localParentId === "string"
      ? (row.metadata.localParentId as string)
      : null;

    // Own ID: if this row declares a localParentId key, use the stable UUID for that key
    const ownId = ownKey ? (idMap.get(ownKey) ?? crypto.randomUUID()) : crypto.randomUUID();

    // Resolve parentTaskId: string keys like "phase-explore" → real UUID
    const rawParent = row.parentTaskId;
    const resolvedParent =
      typeof rawParent === "string" && idMap.has(rawParent)
        ? (idMap.get(rawParent) ?? null)
        : rawParent;

    return {
      ...row,
      id: row.id ?? ownId,
      parentTaskId: resolvedParent,
    };
  });
}

function teamDefaults(teamMembers: TeamMemberInput[]) {
  return teamMembers.map((member) => ({
    name: member.name,
    role: member.role,
    level: member.level,
    allocationPercent: member.allocationPercent,
    hourlyCapacity: member.hourlyCapacity,
    efficiencyFactor: member.efficiencyFactor,
  }));
}

function taskPayload(
  projectId: string,
  rows: ProjectTaskInput[],
  project: Awaited<ReturnType<typeof prisma.project.create>>,
  teamMembers: TeamMemberInput[],
): Prisma.ProjectTaskCreateManyInput[] {
  return rows.map((row) => {
    const calculated = calculateTaskHours({
      baseHours: row.estimatedHours,
      project,
      teamMembers: teamMembers as never,
      rowType: row.rowType,
      manualHours: row.manualHours ?? null,
      isLocked: row.isLocked,
    });

    return {
      id: row.id ?? crypto.randomUUID(),
      projectId,
      phaseKey: row.phaseKey,
      parentTaskId: row.parentTaskId,
      flowId: row.flowId ?? null,
      screenId: row.screenId ?? null,
      code: row.code,
      title: row.title,
      deliverable: row.deliverable,
      notes: row.notes,
      assumptions: row.assumptions,
      isIncluded: row.isIncluded,
      isCustom: row.isCustom,
      estimatedHours: calculated.estimatedHours,
      adjustedHours: calculated.adjustedHours,
      finalHours: calculated.finalHours,
      manualHours: row.manualHours ?? null,
      priority: row.priority,
      order: row.order,
      rowType: row.rowType,
      source: row.source,
      tshirtSize: calculated.tshirtSize,
      assignedTeamJson: row.assignedTeamJson
        ? asJsonValue(row.assignedTeamJson)
        : Prisma.JsonNull,
      isLocked: row.isLocked,
      isReviewed: row.isReviewed,
      metadata: row.metadata ? asJsonValue(row.metadata) : Prisma.JsonNull,
    };
  });
}

function deriveConfidence(tasks: ProjectTask[]) {
  const nonPhaseTasks = tasks.filter((task) => task.rowType !== "phase");
  const reviewed = nonPhaseTasks.filter((task) => task.isReviewed).length;
  const aiGenerated = nonPhaseTasks.filter((task) => task.source === "ai").length;

  if (nonPhaseTasks.length > 0 && reviewed === nonPhaseTasks.length) {
    return "high" as const;
  }

  if (aiGenerated > nonPhaseTasks.length / 2) {
    return "low" as const;
  }

  return "medium" as const;
}

export async function listProjects() {
  const projects = await prisma.project.findMany({
    include: {
      tasks: true,
    },
    orderBy: { updatedAt: "desc" },
  });

  return projects.map((project) => ({
    ...project,
    totalHours: project.tasks
      .filter((task) => task.rowType !== "phase")
      .reduce((total, task) => total + task.finalHours, 0),
    phaseKeys: Array.from(new Set(project.tasks.map((task) => task.phaseKey))),
  }));
}

export async function getTemplates() {
  return prisma.taskTemplate.findMany({
    orderBy: [{ phaseKey: "asc" }, { order: "asc" }],
    select: {
      id: true,
      phaseKey: true,
      title: true,
      defaultDeliverable: true,
      defaultHours: true,
      defaultTshirtSize: true,
      requiresFlowBreakdown: true,
      order: true,
    },
  });
}

export async function createProject(values: ProjectFormValues) {
  const project = await prisma.project.create({
    data: {
      name: values.name,
      clientName: values.clientName,
      brief: values.brief,
      projectType: values.projectType,
      platformType: values.platformType,
      complexityLevel: values.complexityLevel,
      stakeholderComplexity: values.stakeholderComplexity,
      designMaturity: values.designMaturity,
      selectedPhaseKeys: asJsonValue(values.selectedPhaseKeys),
      status: "draft",
      confidence: "low",
      summaryNotes: "",
    },
  });

  const templateRows = generateProjectTaskRows({
    projectId: project.id,
    selectedPhaseKeys: values.selectedPhaseKeys,
    selectedTemplateIds: values.selectedTaskTemplateIds,
    templates: await getTemplates(),
    modules: values.modules ?? [],
  });

  const mappedRows = mapParentIds(templateRows);

  await prisma.teamMember.createMany({
    data: teamDefaults(values.teamMembers).map((member) => ({
      projectId: project.id,
      ...member,
    })),
  });

  await prisma.projectTask.createMany({
    data: taskPayload(project.id, mappedRows, project, values.teamMembers),
  });

  await prisma.assumption.createMany({
    data: [
      {
        projectId: project.id,
        text: "Includes up to 2 structured stakeholder review loops per major phase.",
        category: "client",
        order: 1,
      },
      {
        projectId: project.id,
        text: "Engineering feasibility reviews will happen asynchronously unless flagged otherwise.",
        category: "engineering",
        order: 2,
      },
    ],
  });

  return project;
}

export async function getProjectBuilder(projectId: string): Promise<BuilderProjectPayload | null> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      teamMembers: true,
      tasks: { orderBy: { order: "asc" } },
      flows: { orderBy: { order: "asc" } },
      screens: { orderBy: { order: "asc" } },
      assumptions: { orderBy: { order: "asc" } },
      outOfScopeRows: { orderBy: { order: "asc" } },
    },
  });

  if (!project) {
    return null;
  }

  const rolledTasks = rollupTaskHours(project.tasks);
  const historicalMatches = scoreHistoricalMatches(
    project,
    project.teamMembers,
    rolledTasks,
    await prisma.historicalEstimate.findMany(),
  );
  const reviewedTaskGroups = rolledTasks.filter((task) => task.isReviewed).length;

  return {
    id: project.id,
    status: project.status,
    confidence: deriveConfidence(rolledTasks),
    summaryNotes: project.summaryNotes,
    project,
    teamMembers: project.teamMembers,
    tasks: rolledTasks,
    flows: project.flows,
    screens: project.screens,
    assumptions: project.assumptions,
    outOfScopeRows: project.outOfScopeRows,
    totalHours: rolledTasks
      .filter((task) => task.rowType !== "phase")
      .reduce((total, task) => total + task.finalHours, 0),
    reviewedTaskGroups,
    taskGroupCount: rolledTasks.filter((task) => task.rowType !== "phase").length,
    historicalMatches,
  };
}

export async function updateBuilderProject(input: {
  projectId: string;
  status: "draft" | "ready_for_review" | "archived";
  summaryNotes: string;
  tasks: ProjectTaskInput[];
  teamMembers: TeamMemberInput[];
  flows: FlowInput[];
  screens: ScreenInput[];
  assumptions: AssumptionInput[];
  outOfScopeRows: OutOfScopeInput[];
}) {
  const project = await prisma.project.findUnique({ where: { id: input.projectId } });
  if (!project) {
    throw new Error("Project not found");
  }

  const preparedTasks = taskPayload(
    input.projectId,
    input.tasks.map((task) => ({
      ...task,
      projectId: input.projectId,
      id: task.id ?? crypto.randomUUID(),
    })),
    project,
    input.teamMembers,
  );

  const rolledTasks = rollupTaskHours(preparedTasks as ProjectTask[]);
  const confidence = deriveConfidence(rolledTasks as ProjectTask[]);

  await prisma.$transaction([
    prisma.teamMember.deleteMany({ where: { projectId: input.projectId } }),
    prisma.projectTask.deleteMany({ where: { projectId: input.projectId } }),
    prisma.flow.deleteMany({ where: { projectId: input.projectId } }),
    prisma.screen.deleteMany({ where: { projectId: input.projectId } }),
    prisma.assumption.deleteMany({ where: { projectId: input.projectId } }),
    prisma.outOfScopeRow.deleteMany({ where: { projectId: input.projectId } }),
    prisma.project.update({
      where: { id: input.projectId },
      data: {
        status: input.status,
        summaryNotes: input.summaryNotes,
        confidence,
      },
    }),
    prisma.teamMember.createMany({
      data: input.teamMembers.map((member) => ({
        projectId: input.projectId,
        name: member.name,
        role: member.role,
        level: member.level,
        allocationPercent: member.allocationPercent,
        hourlyCapacity: member.hourlyCapacity,
        efficiencyFactor: member.efficiencyFactor,
      })),
    }),
    prisma.projectTask.createMany({
      data: rolledTasks.map((task) => ({
        ...task,
        assignedTeamJson: task.assignedTeamJson
          ? asJsonValue(task.assignedTeamJson)
          : Prisma.JsonNull,
        metadata: task.metadata ? asJsonValue(task.metadata) : Prisma.JsonNull,
      })),
    }),
    prisma.flow.createMany({
      data: input.flows.map((flow) => ({
        id: flow.id ?? crypto.randomUUID(),
        projectId: input.projectId,
        name: flow.name,
        complexity: flow.complexity,
        screenCountEstimate: flow.screenCountEstimate,
        order: flow.order,
      })),
    }),
    prisma.screen.createMany({
      data: input.screens.map((screen) => ({
        id: screen.id ?? crypto.randomUUID(),
        projectId: input.projectId,
        flowId: screen.flowId ?? null,
        name: screen.name,
        complexity: screen.complexity,
        order: screen.order,
      })),
    }),
    prisma.assumption.createMany({
      data: input.assumptions.map((assumption) => ({
        id: assumption.id ?? crypto.randomUUID(),
        projectId: input.projectId,
        text: assumption.text,
        category: assumption.category,
        order: assumption.order,
      })),
    }),
    prisma.outOfScopeRow.createMany({
      data: input.outOfScopeRows.map((row) => ({
        id: row.id ?? crypto.randomUUID(),
        projectId: input.projectId,
        title: row.title,
        notes: row.notes,
        order: row.order,
      })),
    }),
  ]);

  return getProjectBuilder(input.projectId);
}

export async function duplicateProject(projectId: string) {
  const builder = await getProjectBuilder(projectId);
  if (!builder) {
    throw new Error("Project not found");
  }

  const project = await prisma.project.create({
    data: {
      name: `${builder.project.name} Copy`,
      clientName: builder.project.clientName,
      brief: builder.project.brief,
      projectType: builder.project.projectType,
      platformType: builder.project.platformType,
      complexityLevel: builder.project.complexityLevel,
      stakeholderComplexity: builder.project.stakeholderComplexity,
      designMaturity: builder.project.designMaturity,
      status: "draft",
      selectedPhaseKeys: builder.project.selectedPhaseKeys
        ? asJsonValue(builder.project.selectedPhaseKeys)
        : Prisma.JsonNull,
      summaryNotes: builder.project.summaryNotes,
      confidence: builder.confidence,
    },
  });

  await updateBuilderProject({
    projectId: project.id,
    status: "draft",
    summaryNotes: builder.summaryNotes,
    tasks: builder.tasks.map((task) => ({
      ...task,
      projectId: project.id,
      id: crypto.randomUUID(),
      assignedTeamJson: Array.isArray(task.assignedTeamJson)
        ? (task.assignedTeamJson as string[])
        : [],
      metadata:
        task.metadata && typeof task.metadata === "object"
          ? (task.metadata as Record<string, unknown>)
          : null,
    })),
    teamMembers: builder.teamMembers,
    flows: builder.flows.map((flow) => ({ ...flow, id: crypto.randomUUID() })),
    screens: builder.screens.map((screen) => ({ ...screen, id: crypto.randomUUID(), flowId: null })),
    assumptions: builder.assumptions.map((a) => ({ ...a, id: crypto.randomUUID() })),
    outOfScopeRows: builder.outOfScopeRows.map((r) => ({ ...r, id: crypto.randomUUID() })),
  });

  return project;
}
