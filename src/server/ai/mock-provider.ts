import type { Flow, Project, ProjectTask, Screen, TeamMember } from "@prisma/client";

import type {
  FlowInput,
  HistoricalMatch,
  ProjectTaskInput,
  ScreenInput,
  SuggestionRequest,
  SuggestionResponse,
} from "@/lib/domain";

import { FLOW_EFFORT_HOURS, SCREEN_EFFORT_HOURS } from "@/lib/constants";
import type { SuggestionProvider } from "@/server/ai/provider";

type MockProviderDependencies = {
  project: Project;
  tasks: ProjectTask[];
  flows: Flow[];
  screens: Screen[];
  teamMembers: TeamMember[];
  historicalMatches: HistoricalMatch[];
};

// ─── helpers ─────────────────────────────────────────────────────────────────

function teamEfficiencyLabel(members: TeamMember[]): string {
  if (members.length === 0) return "unknown team";
  const levels = members.map((m) => m.level);
  if (levels.includes("lead"))   return "lead-led team";
  if (levels.includes("senior")) return "senior-led team";
  return "mid-level team";
}

function hoursForTeam(base: number, members: TeamMember[]): number {
  const avgEff = members.length > 0
    ? members.reduce((s, m) => s + m.efficiencyFactor * (m.allocationPercent / 100), 0) / members.length
    : 1;
  return Math.round(base / Math.max(avgEff, 0.6));
}

function makeSubtask(
  phaseKey: string,
  parentTaskId: string | null,
  parentCode: string,
  suffix: string,
  title: string,
  deliverable: string,
  notes: string,
  hours: number,
  order: number,
  projectId: string,
): ProjectTaskInput {
  return {
    phaseKey,
    parentTaskId,
    code: `${parentCode}.${suffix}`,
    title,
    deliverable,
    notes,
    assumptions: notes,
    isIncluded: true,
    isCustom: true,
    estimatedHours: hours,
    adjustedHours: hours,
    finalHours: hours,
    priority: "medium",
    order,
    rowType: "subtask",
    source: "ai",
    tshirtSize: hours <= 8 ? "S" : hours <= 16 ? "M" : "L",
    isLocked: false,
    isReviewed: false,
    projectId,
  };
}

function makeFlow(name: string, complexity: FlowInput["complexity"], screenCount: number, order: number): FlowInput {
  return { name, complexity, screenCountEstimate: screenCount, order };
}

function makeFlowRow(
  phaseKey: string,
  parentTaskId: string | null,
  parentCode: string,
  index: number,
  name: string,
  hours: number,
  order: number,
  projectId: string,
): ProjectTaskInput {
  return {
    phaseKey,
    parentTaskId,
    code: `${parentCode}.${index}`,
    title: name,
    deliverable: `Wireframe / design sequence for "${name}"`,
    notes: "Includes all states: empty, loading, error, success",
    assumptions: "Includes all states: empty, loading, error, success",
    isIncluded: true,
    isCustom: true,
    estimatedHours: hours,
    adjustedHours: hours,
    finalHours: hours,
    priority: "high",
    order,
    rowType: "flow",
    source: "ai",
    tshirtSize: hours <= 8 ? "M" : "L",
    isLocked: false,
    isReviewed: false,
    projectId,
  };
}

function makeScreenRow(
  phaseKey: string,
  parentTaskId: string | null,
  parentCode: string,
  index: number,
  name: string,
  hours: number,
  order: number,
  projectId: string,
): ProjectTaskInput {
  return {
    phaseKey,
    parentTaskId,
    code: `${parentCode}.${index}`,
    title: name,
    deliverable: `Designed screen: ${name}`,
    notes: "Includes hover, focused, disabled states where applicable",
    assumptions: "Includes hover, focused, disabled states where applicable",
    isIncluded: true,
    isCustom: true,
    estimatedHours: hours,
    adjustedHours: hours,
    finalHours: hours,
    priority: "medium",
    order,
    rowType: "screen",
    source: "ai",
    tshirtSize: hours <= 4 ? "S" : "M",
    isLocked: false,
    isReviewed: false,
    projectId,
  };
}

// ─── Phase-specific generators ─────────────────────────────────────────────

function generateExploreSubtasks(
  tasks: ProjectTask[],
  brief: string,
  members: TeamMember[],
  projectId: string,
): ProjectTaskInput[] {
  const rows: ProjectTaskInput[] = [];
  let order = 9000;

  const researchTask = tasks.find((t) => t.phaseKey === "explore" && t.title.toLowerCase().includes("research"));
  const auditTask    = tasks.find((t) => t.phaseKey === "explore" && t.title.toLowerCase().includes("audit"));

  if (researchTask) {
    const needsCustomer   = brief.includes("user") || brief.includes("customer") || brief.includes("interview");
    const needsDomain     = brief.includes("domain") || brief.includes("industry") || brief.includes("market");
    const needsCompetitor = brief.includes("competitor") || brief.includes("market") || brief.includes("benchm");

    if (needsCustomer || true) {
      rows.push(makeSubtask("explore", researchTask.id, researchTask.code, "A",
        "Stakeholder interviews", "Interview findings report",
        "Minimum 4 stakeholder sessions. Assumes scheduling access within sprint 1.",
        hoursForTeam(8, members), order++, projectId));
    }
    if (needsCustomer) {
      rows.push(makeSubtask("explore", researchTask.id, researchTask.code, "B",
        "User research sessions", "User research synthesis",
        "Minimum 5 user interviews or usability sessions.",
        hoursForTeam(12, members), order++, projectId));
    }
    if (needsDomain || needsCompetitor) {
      rows.push(makeSubtask("explore", researchTask.id, researchTask.code, "C",
        "Competitor & domain analysis", "Benchmarking report with opportunity gaps",
        "3–5 direct competitors reviewed.",
        hoursForTeam(6, members), order++, projectId));
    }
    rows.push(makeSubtask("explore", researchTask.id, researchTask.code, "D",
      "Research synthesis", "Affinity map + insight clusters",
      "Synthesis session with team. Output: top 5–8 prioritised insights.",
      hoursForTeam(8, members), order++, projectId));
  }

  if (auditTask) {
    rows.push(makeSubtask("explore", auditTask.id, auditTask.code, "A",
      "Heuristic evaluation", "Heuristic evaluation report (Nielsen 10)",
      "Covers current product only. Assumes access to staging environment.",
      hoursForTeam(6, members), order++, projectId));
    rows.push(makeSubtask("explore", auditTask.id, auditTask.code, "B",
      "Accessibility audit", "WCAG 2.1 AA compliance notes",
      "Automated + manual spot-check. Does not include remediation.",
      hoursForTeam(4, members), order++, projectId));
  }

  return rows;
}

function generateExecuteSubtasks(
  tasks: ProjectTask[],
  brief: string,
  members: TeamMember[],
  projectId: string,
): { rows: ProjectTaskInput[]; flows: FlowInput[]; screens: ScreenInput[] } {
  const rows: ProjectTaskInput[] = [];
  const flowSuggestions: FlowInput[] = [];
  const screenSuggestions: ScreenInput[] = [];
  let order = 9100;

  const wireframeTask = tasks.find((t) => t.phaseKey === "execute" && t.title.toLowerCase().includes("wireframe"));
  const interfaceTask = tasks.find((t) => t.phaseKey === "execute" && t.title.toLowerCase().includes("interface"));
  const vlsTask       = tasks.find((t) => t.phaseKey === "execute" && t.title.toLowerCase().includes("visual language"));
  const archTask      = tasks.find((t) => t.phaseKey === "execute" && t.title.toLowerCase().includes("architecture") || t.title.toLowerCase().includes("design arch"));

  const isFromScratch = brief.includes("scratch") || brief.includes("new product") || brief.includes("from the ground");
  const hasOnboarding = brief.includes("onboard") || brief.includes("signup") || brief.includes("sign up");
  const hasDashboard  = brief.includes("dashboard") || brief.includes("analytics") || brief.includes("overview");
  const hasSettings   = brief.includes("setting") || brief.includes("profile") || brief.includes("account");
  const hasAdmin      = brief.includes("admin") || brief.includes("management") || brief.includes("workflow");

  // VLS subtasks (from scratch always needs this)
  if (vlsTask && isFromScratch) {
    rows.push(makeSubtask("execute", vlsTask.id, vlsTask.code, "A",
      "Visual direction exploration", "Moodboards + 3 style directions",
      "Client review required before proceeding. One revision round included.",
      hoursForTeam(10, members), order++, projectId));
    rows.push(makeSubtask("execute", vlsTask.id, vlsTask.code, "B",
      "Design system foundations", "Token system: colour, type, spacing, radius",
      "Based on approved visual direction. Component library setup not included in this task.",
      hoursForTeam(12, members), order++, projectId));
    rows.push(makeSubtask("execute", vlsTask.id, vlsTask.code, "C",
      "Core component library", "Button, input, card, nav, modal components",
      "~15–20 base components. Complex organisms billed separately per flow.",
      hoursForTeam(16, members), order++, projectId));
  }

  // Architecture subtasks
  if (archTask) {
    rows.push(makeSubtask("execute", archTask.id, archTask.code, "A",
      "Information architecture", "Site map / app map",
      "Covers top-level navigation and main modules only.",
      hoursForTeam(6, members), order++, projectId));
    rows.push(makeSubtask("execute", archTask.id, archTask.code, "B",
      "User flow mapping", "Flow diagrams for key journeys",
      "Based on research insights. Covers 3–5 primary journeys.",
      hoursForTeam(8, members), order++, projectId));
  }

  // Wireframe flows / screens
  if (wireframeTask) {
    const wfFlows: Array<{ name: string; screens: string[]; complexity: FlowInput["complexity"] }> = [];

    if (hasOnboarding) {
      wfFlows.push({
        name: "Onboarding flow",
        complexity: "medium",
        screens: ["Welcome screen", "Account setup", "Invite team members", "First-run confirmation"],
      });
    }
    if (hasDashboard) {
      wfFlows.push({
        name: "Dashboard flow",
        complexity: "high",
        screens: ["Dashboard home", "Filter / sort state", "Empty state", "Data detail view"],
      });
    }
    if (hasAdmin) {
      wfFlows.push({
        name: "Admin / management flow",
        complexity: "high",
        screens: ["Admin overview", "Create / edit form", "Confirmation / review", "Success state"],
      });
    }
    if (hasSettings) {
      wfFlows.push({
        name: "Settings flow",
        complexity: "low",
        screens: ["Profile settings", "Notifications", "Security / password"],
      });
    }
    if (wfFlows.length === 0) {
      wfFlows.push({
        name: "Primary flow",
        complexity: "medium",
        screens: ["Entry screen", "Core action screen", "Confirmation screen"],
      });
    }

    wfFlows.forEach((flow, fi) => {
      const flowHours = FLOW_EFFORT_HOURS[flow.complexity];
      const flowRow = makeFlowRow("execute", wireframeTask.id, wireframeTask.code, fi + 1,
        flow.name, hoursForTeam(flowHours, members), order++, projectId);
      rows.push(flowRow);
      flowSuggestions.push(makeFlow(flow.name, flow.complexity, flow.screens.length, fi + 1));

      flow.screens.forEach((screenName, si) => {
        const screenHours = SCREEN_EFFORT_HOURS["medium"];
        rows.push(makeScreenRow("execute", flowRow.id ?? null, flowRow.code, si + 1,
          screenName, hoursForTeam(screenHours, members), order++, projectId));
        screenSuggestions.push({ name: screenName, complexity: "medium", order: order });
      });
    });
  }

  // Interface design — same flows, higher fidelity hours
  if (interfaceTask) {
    const ifFlows: Array<{ name: string; screens: string[] }> = [];

    if (hasOnboarding) ifFlows.push({ name: "Onboarding — hi-fi", screens: ["Welcome", "Setup", "Invite", "Success"] });
    if (hasDashboard)  ifFlows.push({ name: "Dashboard — hi-fi",  screens: ["Dashboard home", "Detail view", "Empty state"] });
    if (hasAdmin)      ifFlows.push({ name: "Admin workflow — hi-fi", screens: ["List view", "Detail / form", "Confirmation"] });
    if (ifFlows.length === 0) ifFlows.push({ name: "Primary flow — hi-fi", screens: ["Main screen", "Action screen", "Confirmation"] });

    ifFlows.forEach((flow, fi) => {
      const flowRow = makeFlowRow("execute", interfaceTask.id, interfaceTask.code, fi + 1,
        flow.name, hoursForTeam(14, members), order++, projectId);
      rows.push(flowRow);

      flow.screens.forEach((screenName, si) => {
        rows.push(makeScreenRow("execute", flowRow.id ?? null, flowRow.code, si + 1,
          screenName, hoursForTeam(SCREEN_EFFORT_HOURS["high"], members), order++, projectId));
      });
    });
  }

  return { rows, flows: flowSuggestions, screens: screenSuggestions };
}

function generateEvolveSubtasks(
  tasks: ProjectTask[],
  members: TeamMember[],
  projectId: string,
): ProjectTaskInput[] {
  const rows: ProjectTaskInput[] = [];
  let order = 9200;

  const docTask   = tasks.find((t) => t.phaseKey === "evolve" && t.title.toLowerCase().includes("doc"));
  const validTask = tasks.find((t) => t.phaseKey === "evolve" && t.title.toLowerCase().includes("user"));

  if (docTask) {
    rows.push(makeSubtask("evolve", docTask.id, docTask.code, "A",
      "Design decision log", "Annotated Figma file with design rationale",
      "Covers all major decisions made post-wireframe.",
      hoursForTeam(6, members), order++, projectId));
    rows.push(makeSubtask("evolve", docTask.id, docTask.code, "B",
      "Developer handoff notes", "Component specs + interaction notes",
      "Assume Figma as handoff tool. Does not include dev walkthrough sessions.",
      hoursForTeam(8, members), order++, projectId));
  }

  if (validTask) {
    rows.push(makeSubtask("evolve", validTask.id, validTask.code, "A",
      "Usability testing on prototype", "Test report with prioritised findings",
      "Minimum 5 participants. Recruiting handled by client.",
      hoursForTeam(12, members), order++, projectId));
  }

  return rows;
}

// ─── Provider ─────────────────────────────────────────────────────────────────

export class MockSuggestionProvider implements SuggestionProvider {
  constructor(private readonly deps: MockProviderDependencies) {}

  async getSuggestions(request: SuggestionRequest): Promise<SuggestionResponse> {
    const { project, tasks, teamMembers, historicalMatches } = this.deps;
    const brief = project.brief.toLowerCase();
    const teamLabel = teamEfficiencyLabel(teamMembers);
    const historicalHint = historicalMatches[0];

    const explanation = [
      `Generated for ${project.projectType} · ${project.platformType} · ${project.complexityLevel} complexity.`,
      `Team: ${teamLabel}. Hours adjusted for allocation and experience level.`,
      historicalHint
        ? `Closest historical reference: ${historicalHint.title} (${historicalHint.totalHours}h).`
        : "No strong historical match found — using template defaults.",
      "All generated rows are editable. Delete or adjust any that don't apply.",
    ];

    // ── Full breakdown generation (default mode) ─────────────────

    if (request.mode === "subtasks") {
      const exploreRows = generateExploreSubtasks(tasks, brief, teamMembers, project.id);

      const { rows: executeRows, flows, screens } = generateExecuteSubtasks(
        tasks, brief, teamMembers, project.id,
      );

      const evolveRows = generateEvolveSubtasks(tasks, teamMembers, project.id);

      return {
        mode: request.mode,
        rows: [...exploreRows, ...executeRows, ...evolveRows],
        flows,
        screens,
        explanation,
        confidence: historicalHint ? "medium" : "low",
      };
    }

    // ── Flows only ───────────────────────────────────────────────

    if (request.mode === "flows") {
      return {
        mode: request.mode,
        rows: [],
        flows: [
          makeFlow("Onboarding setup flow",   "medium", 4, 1),
          makeFlow("Core product flow",        "high",   5, 2),
          makeFlow("Settings & account flow",  "low",    3, 3),
        ],
        screens: [],
        explanation,
        confidence: "medium",
      };
    }

    // ── Screens only ─────────────────────────────────────────────

    if (request.mode === "screens") {
      const focusTask = tasks.find((t) => t.id === request.taskId);
      const phaseKey  = focusTask?.phaseKey ?? "execute";
      const code      = focusTask?.code ?? "3";

      return {
        mode: request.mode,
        rows: [
          makeScreenRow(phaseKey, focusTask?.id ?? null, code, 1, "Welcome screen",          2, 9900, project.id),
          makeScreenRow(phaseKey, focusTask?.id ?? null, code, 2, "Main action screen",       4, 9901, project.id),
          makeScreenRow(phaseKey, focusTask?.id ?? null, code, 3, "Empty state",              2, 9902, project.id),
          makeScreenRow(phaseKey, focusTask?.id ?? null, code, 4, "Error / failure state",    2, 9903, project.id),
          makeScreenRow(phaseKey, focusTask?.id ?? null, code, 5, "Confirmation screen",      2, 9904, project.id),
        ],
        flows: [],
        screens: [],
        explanation,
        confidence: "medium",
      };
    }

    // ── Effort hints ──────────────────────────────────────────────

    if (request.mode === "effort") {
      const focusTask = tasks.find((t) => t.id === request.taskId);
      const phaseKey  = focusTask?.phaseKey ?? "execute";
      const code      = focusTask?.code ?? "3";

      return {
        mode: request.mode,
        rows: [{
          phaseKey,
          parentTaskId: focusTask?.id ?? null,
          code: `${code}.buffer`,
          title: "Review & iteration buffer",
          deliverable: "Time allocation for stakeholder feedback and revisions",
          notes: "Assumes 2 structured review loops. Add 20–30% for high-stakeholder projects.",
          assumptions: "Assumes 2 structured review loops.",
          isIncluded: true,
          isCustom: true,
          estimatedHours: hoursForTeam(8, teamMembers),
          adjustedHours:  hoursForTeam(8, teamMembers),
          finalHours:     hoursForTeam(8, teamMembers),
          priority: "high",
          order: 9990,
          rowType: "note",
          source: "ai",
          tshirtSize: "S",
          isLocked: false,
          isReviewed: false,
          projectId: project.id,
        }],
        flows: [],
        screens: [],
        explanation,
        confidence: historicalHint ? "medium" : "low",
      };
    }

    return {
      mode: request.mode,
      rows: [],
      flows: [],
      screens: [],
      explanation: ["Mode not recognised."],
      confidence: "low",
    };
  }
}
