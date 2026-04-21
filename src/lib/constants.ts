import type { AssumptionCategory, ComplexityLevel, TeamLevel } from "@prisma/client";

export const APP_NAME = "EstimateOS";

export const PROJECT_TYPES = [
  "new product",
  "redesign",
  "feature enhancement",
  "optimization",
  "discovery only",
  "vision prototype",
  "design system",
  "enterprise workflow",
] as const;

export const PLATFORM_TYPES = [
  "web app",
  "responsive web",
  "mobile app",
  "internal tool",
  "admin panel",
  "multi-platform",
] as const;

export const ROLE_OPTIONS = [
  "Product Designer",
  "Senior Product Designer",
  "Lead Product Designer",
  "UX Researcher",
  "Visual Designer",
  "Design Manager",
] as const;

export const COMPLEXITY_OPTIONS: ComplexityLevel[] = ["low", "medium", "high"];
export const TEAM_LEVEL_OPTIONS: TeamLevel[] = ["junior", "mid", "senior", "lead"];
export const ASSUMPTION_CATEGORIES: AssumptionCategory[] = [
  "scope",
  "dependency",
  "client",
  "design",
  "engineering",
  "timeline",
];

export const PHASE_ORDER = ["explore", "establish", "execute", "evolve"] as const;

export const PHASE_LABELS: Record<(typeof PHASE_ORDER)[number], string> = {
  explore: "Explore",
  establish: "Establish",
  execute: "Execute",
  evolve: "Evolve",
};

export const COMPLEXITY_MULTIPLIERS: Record<ComplexityLevel, number> = {
  low: 0.85,
  medium: 1,
  high: 1.25,
};

export const STAKEHOLDER_MULTIPLIERS: Record<ComplexityLevel, number> = {
  low: 1,
  medium: 1.1,
  high: 1.2,
};

export const MATURITY_MULTIPLIERS: Record<ComplexityLevel, number> = {
  low: 1.2,
  medium: 1,
  high: 0.9,
};

export const TEAM_EFFICIENCY_BY_LEVEL: Record<TeamLevel, number> = {
  junior: 0.8,
  mid: 1,
  senior: 1.15,
  lead: 1.2,
};

export const PARALLELIZATION_OVERHEAD = {
  1: 1,
  2: 1.05,
  3: 1.12,
  4: 1.2,
} as const;

export const FLOW_EFFORT_HOURS: Record<ComplexityLevel, number> = {
  low: 4,
  medium: 8,
  high: 14,
};

export const SCREEN_EFFORT_HOURS: Record<ComplexityLevel, number> = {
  low: 2,
  medium: 4,
  high: 7,
};

export const TSHIRT_BY_HOURS = [
  { max: 8, size: "S" },
  { max: 16, size: "M" },
  { max: 30, size: "L" },
  { max: 999, size: "XL" },
];
