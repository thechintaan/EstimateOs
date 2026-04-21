import ExcelJS from "exceljs";
import type {
  Assumption,
  OutOfScopeRow,
  Project,
  ProjectTask,
  TeamMember,
} from "@prisma/client";

function sortRows(tasks: ProjectTask[]) {
  return [...tasks].sort((left, right) => left.order - right.order);
}

function indentTitle(task: ProjectTask) {
  const depth =
    task.rowType === "phase"
      ? 0
      : task.rowType === "task"
        ? 1
        : task.rowType === "subtask"
          ? 2
          : task.rowType === "flow"
            ? 3
            : task.rowType === "screen"
              ? 4
              : 2;

  return `${"  ".repeat(depth)}${task.title}`;
}

export async function buildWorkbookBuffer(input: {
  project: Project;
  teamMembers: TeamMember[];
  tasks: ProjectTask[];
  assumptions: Assumption[];
  outOfScopeRows: OutOfScopeRow[];
}) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "EstimateOS";
  workbook.created = new Date();

  const overview = workbook.addWorksheet("Overview");
  overview.columns = [
    { header: "Field", key: "field", width: 28 },
    { header: "Value", key: "value", width: 52 },
  ];
  overview.addRows([
    { field: "ABOUT THIS DOCUMENT", value: "" },
    { field: "Project Name", value: input.project.name },
    { field: "Client", value: input.project.clientName },
    { field: "Project Brief", value: input.project.brief },
    { field: "Prepared by", value: "EstimateOS" },
    { field: "Prepared on", value: new Date().toLocaleDateString("en-US") },
    { field: "Prepared at", value: "EstimateOS Local Workspace" },
    { field: "", value: "" },
    { field: "T-SHIRT SIZE MAPPING", value: "" },
    { field: "0-20 hrs", value: "XS" },
    { field: "21-40 hrs", value: "S" },
    { field: "41-60 hrs", value: "M" },
    { field: "61-80 hrs", value: "L" },
    { field: "81+ hrs", value: "XL / 2XL" },
    { field: "", value: "" },
    { field: "Project Type", value: input.project.projectType },
    { field: "Platform", value: input.project.platformType },
    { field: "Complexity", value: input.project.complexityLevel },
    { field: "Stakeholder Complexity", value: input.project.stakeholderComplexity },
    { field: "Design Maturity", value: input.project.designMaturity },
    {
      field: "Team",
      value: input.teamMembers.map((member) => `${member.role} (${member.level})`).join(", "),
    },
  ]);

  const estimation = workbook.addWorksheet("Design Scope & Estimations");
  estimation.columns = [
    { header: "#", key: "code", width: 12 },
    { header: "TASKS", key: "title", width: 42 },
    { header: "ACTIONS / DELIVERABLES", key: "deliverable", width: 42 },
    { header: "T-SHIRT SIZING", key: "size", width: 16 },
    { header: "NOTES/ASSUMPTIONS/CONSIDERATIONS", key: "notes", width: 46 },
    { header: "Stakeholder feedback", key: "feedback", width: 24 },
    { header: "Priority", key: "priority", width: 12 },
    { header: "Estimated Hours", key: "hours", width: 16 },
  ];

  estimation.addRow({
    code: "",
    title: String(input.project.platformType ?? "").toUpperCase(),
    deliverable: "",
    size: "",
    notes: "",
    feedback: "",
    priority: "",
    hours: "",
  });

  for (const task of sortRows(input.tasks)) {
    const feedback =
      task.metadata && typeof task.metadata === "object"
        ? ((task.metadata as Record<string, unknown>).stakeholderFeedback as string | undefined) ?? ""
        : "";

    const dataRow = estimation.addRow({
      code: task.code,
      title: indentTitle(task),
      deliverable: task.deliverable,
      size: task.tshirtSize,
      notes: [task.notes, task.assumptions].filter(Boolean).join("\n"),
      feedback,
      priority: task.priority,
      hours: task.finalHours,
    });

    if (task.rowType === "phase") {
      dataRow.font = { bold: true };
      dataRow.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFD0DAE8" },
      };
      dataRow.alignment = { vertical: "middle" };
    }
  }

  estimation.addRow({});
  estimation.addRow({
    title: "Total",
    hours: sortRows(input.tasks).reduce(
      (total, task) => total + (task.rowType === "phase" ? 0 : task.finalHours),
      0,
    ),
  });

  const assumptionsSheet = workbook.addWorksheet("Assumptions");
  assumptionsSheet.columns = [
    { header: "Category", key: "category", width: 18 },
    { header: "Assumption", key: "text", width: 90 },
  ];
  input.assumptions
    .sort((left, right) => left.order - right.order)
    .forEach((item) =>
      assumptionsSheet.addRow({
        category: item.category,
        text: item.text,
      }),
    );

  const outOfScopeSheet = workbook.addWorksheet("Out of Scope");
  outOfScopeSheet.columns = [
    { header: "Item", key: "title", width: 40 },
    { header: "Notes", key: "notes", width: 70 },
  ];
  outOfScopeSheet.spliceRows(1, 1, [
    "#",
    "TASKS",
    "ACTIONS / DELIVERABLES",
    "NOTES/ASSUMPTIONS/CONSIDERATIONS",
  ]);
  input.outOfScopeRows
    .sort((left, right) => left.order - right.order)
    .forEach((item, index) =>
      outOfScopeSheet.addRow({
        title: `${index + 1}. ${item.title}`,
        notes: item.notes,
      }),
    );

  for (const sheet of workbook.worksheets) {
    const header = sheet.getRow(1);
    header.font = { bold: true };
    header.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE8EEF6" },
    };
    header.alignment = { vertical: "middle" };
    sheet.views = [{ state: "frozen", ySplit: 1 }];
  }

  return workbook.xlsx.writeBuffer();
}
