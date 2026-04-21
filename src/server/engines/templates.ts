import type { ProjectTaskInput } from "@/lib/domain";

import { PHASE_LABELS, PHASE_ORDER } from "@/lib/constants";

type SeededTemplateInput = {
  projectId: string;
  selectedPhaseKeys: string[];
  selectedTemplateIds: string[];
  templates: DbTaskTemplate[];
  modules?: string[];
};

type DbTaskTemplate = {
  id: string;
  phaseKey: string;
  title: string;
  defaultDeliverable: string;
  defaultHours: number;
  defaultTshirtSize: string;
  requiresFlowBreakdown: boolean;
  order: number;
};

function buildCode(parts: string[]) {
  return parts
    .map((part) => part.trim())
    .filter(Boolean)
    .join(".");
}

export function generateProjectTaskRows({
  projectId,
  selectedPhaseKeys,
  selectedTemplateIds,
  templates,
  modules = [],
}: SeededTemplateInput) {
  const filteredTemplates = templates.filter((template) =>
    selectedTemplateIds.includes(template.id),
  ) as unknown as DbTaskTemplate[];

  const rows: ProjectTaskInput[] = [];
  let order = 1;

  for (const [phaseIndex, phaseKey] of PHASE_ORDER.entries()) {
    if (!selectedPhaseKeys.includes(phaseKey)) continue;

    const phaseCode = `${phaseIndex + 1}`;
    const phaseRowId = `phase-${phaseKey}`;

    rows.push({
      projectId,
      phaseKey,
      parentTaskId: null,
      code: phaseCode,
      title: PHASE_LABELS[phaseKey],
      deliverable: `${PHASE_LABELS[phaseKey]} phase`,
      notes: "",
      assumptions: "",
      isIncluded: true,
      isCustom: false,
      estimatedHours: 0,
      adjustedHours: 0,
      finalHours: 0,
      priority: "medium",
      order: order++,
      rowType: "phase",
      source: "template",
      tshirtSize: "L",
      isLocked: false,
      isReviewed: false,
      metadata: { localParentId: phaseRowId },
    });

    filteredTemplates
      .filter((template) => template.phaseKey === phaseKey)
      .sort((left, right) => left.order - right.order)
      .forEach((template, taskIndex) => {
        const shouldBreakdown =
          template.requiresFlowBreakdown && modules.length > 0;

        if (shouldBreakdown) {
          // Pre-assign a real UUID so subtask rows can reference it directly
          const taskId = crypto.randomUUID();
          const hoursPerModule = Math.round((template.defaultHours / modules.length) * 10) / 10;

          rows.push({
            id: taskId,
            projectId,
            phaseKey,
            parentTaskId: phaseRowId,
            code: buildCode([phaseCode, `${taskIndex + 1}`]),
            title: template.title,
            deliverable: template.defaultDeliverable,
            notes: "",
            assumptions: "",
            isIncluded: true,
            isCustom: false,
            estimatedHours: 0,
            adjustedHours: 0,
            finalHours: 0,
            priority: "medium",
            order: order++,
            rowType: "task",
            source: "template",
            tshirtSize: template.defaultTshirtSize,
            isLocked: false,
            isReviewed: false,
            metadata: { templateId: template.id },
          });

          modules.forEach((moduleName, moduleIndex) => {
            rows.push({
              projectId,
              phaseKey,
              parentTaskId: taskId,
              code: buildCode([phaseCode, `${taskIndex + 1}`, `${moduleIndex + 1}`]),
              title: moduleName,
              deliverable: `${template.title} — ${moduleName}`,
              notes: "",
              assumptions: "",
              isIncluded: true,
              isCustom: false,
              estimatedHours: hoursPerModule,
              adjustedHours: hoursPerModule,
              finalHours: hoursPerModule,
              priority: "medium",
              order: order++,
              rowType: "subtask",
              source: "template",
              tshirtSize: template.defaultTshirtSize,
              isLocked: false,
              isReviewed: false,
              metadata: { templateId: template.id, module: moduleName },
            });
          });
        } else {
          rows.push({
            projectId,
            phaseKey,
            parentTaskId: phaseRowId,
            code: buildCode([phaseCode, `${taskIndex + 1}`]),
            title: template.title,
            deliverable: template.defaultDeliverable,
            notes: "",
            assumptions: "",
            isIncluded: true,
            isCustom: false,
            estimatedHours: template.defaultHours,
            adjustedHours: template.defaultHours,
            finalHours: template.defaultHours,
            priority: "medium",
            order: order++,
            rowType: "task",
            source: "template",
            tshirtSize: template.defaultTshirtSize,
            isLocked: false,
            isReviewed: false,
            metadata: { templateId: template.id },
          });
        }
      });
  }

  return rows;
}
