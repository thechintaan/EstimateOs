import type {
  Assumption,
  ComplexityLevel,
  ConfidenceLevel,
  EstimateSource,
  Flow,
  OutOfScopeRow,
  Project,
  ProjectStatus,
  ProjectTask,
  Screen,
  TaskPriority,
  TeamLevel,
  TeamMember,
} from "@prisma/client";

export type TeamMemberInput = {
  id?: string;
  name: string;
  role: string;
  level: TeamLevel;
  allocationPercent: number;
  hourlyCapacity: number;
  efficiencyFactor: number;
};

export type ProjectTaskInput = {
  id?: string;
  projectId?: string;
  phaseKey: string;
  parentTaskId: string | null;
  flowId?: string | null;
  screenId?: string | null;
  code: string;
  title: string;
  deliverable: string;
  notes: string;
  assumptions: string;
  isIncluded: boolean;
  isCustom: boolean;
  estimatedHours: number;
  adjustedHours: number;
  finalHours: number;
  manualHours?: number | null;
  priority: TaskPriority;
  order: number;
  rowType: ProjectTask["rowType"];
  source: EstimateSource;
  tshirtSize: string;
  assignedTeamJson?: string[];
  isLocked: boolean;
  isReviewed: boolean;
  metadata?: Record<string, unknown> | null;
};

export type FlowInput = {
  id?: string;
  name: string;
  complexity: ComplexityLevel;
  screenCountEstimate: number;
  order: number;
};

export type ScreenInput = {
  id?: string;
  flowId?: string | null;
  name: string;
  complexity: ComplexityLevel;
  order: number;
};

export type AssumptionInput = {
  id?: string;
  text: string;
  category: Assumption["category"];
  order: number;
};

export type OutOfScopeInput = {
  id?: string;
  title: string;
  notes: string;
  order: number;
};

export type ProjectFormValues = Pick<
  Project,
  | "name"
  | "clientName"
  | "brief"
  | "projectType"
  | "platformType"
  | "complexityLevel"
  | "stakeholderComplexity"
  | "designMaturity"
> & {
  selectedPhaseKeys: string[];
  selectedTaskTemplateIds: string[];
  teamMembers: TeamMemberInput[];
  modules: string[];
};

export type BuilderProjectPayload = {
  id: string;
  status: ProjectStatus;
  confidence: ConfidenceLevel;
  summaryNotes: string;
  project: Project;
  teamMembers: TeamMember[];
  tasks: ProjectTask[];
  flows: Flow[];
  screens: Screen[];
  assumptions: Assumption[];
  outOfScopeRows: OutOfScopeRow[];
  totalHours: number;
  reviewedTaskGroups: number;
  taskGroupCount: number;
  historicalMatches: HistoricalMatch[];
};

export type HistoricalMatch = {
  id: string;
  title: string;
  score: number;
  totalHours: number;
  projectType: string;
  platformType: string;
  complexityLevel: ComplexityLevel;
  commonSubtasks: string[];
};

export type SuggestionRequest = {
  mode: "subtasks" | "flows" | "screens" | "effort" | "explain";
  projectId: string;
  taskId?: string;
};

export type SuggestionResponse = {
  mode: SuggestionRequest["mode"];
  rows: ProjectTaskInput[];
  flows: FlowInput[];
  screens: ScreenInput[];
  explanation: string[];
  confidence: "low" | "medium" | "high";
};
