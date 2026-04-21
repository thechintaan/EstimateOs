"use client";

import { create } from "zustand";

import type {
  AssumptionInput,
  BuilderProjectPayload,
  FlowInput,
  OutOfScopeInput,
  ProjectTaskInput,
  ScreenInput,
  TeamMemberInput,
} from "@/lib/domain";

type BuilderState = {
  projectId: string;
  status: BuilderProjectPayload["status"];
  summaryNotes: string;
  teamMembers: TeamMemberInput[];
  tasks: ProjectTaskInput[];
  flows: FlowInput[];
  screens: ScreenInput[];
  assumptions: AssumptionInput[];
  outOfScopeRows: OutOfScopeInput[];
  historicalMatches: BuilderProjectPayload["historicalMatches"];
  projectMeta: BuilderProjectPayload["project"];
  totalHours: number;
  selectedTaskId: string | null;
  initialize: (payload: BuilderProjectPayload) => void;
  updateTask: (id: string, patch: Partial<ProjectTaskInput>) => void;
  addTask: (task: ProjectTaskInput) => void;
  deleteTask: (id: string) => void;
  moveTask: (id: string, direction: "up" | "down") => void;
  setSummaryNotes: (value: string) => void;
  setStatus: (status: BuilderProjectPayload["status"]) => void;
  setSelectedTaskId: (taskId: string | null) => void;
  setAssumptions: (items: AssumptionInput[]) => void;
  setOutOfScopeRows: (items: OutOfScopeInput[]) => void;
  setFlows: (items: FlowInput[]) => void;
  setScreens: (items: ScreenInput[]) => void;
  replaceAll: (payload: BuilderProjectPayload) => void;
};

function mapPayload(payload: BuilderProjectPayload) {
  return {
    projectId: payload.id,
    status: payload.status,
    summaryNotes: payload.summaryNotes,
    teamMembers: payload.teamMembers,
    tasks: payload.tasks.map((task) => ({
      ...task,
      parentTaskId: task.parentTaskId ?? null,
      flowId: task.flowId ?? null,
      screenId: task.screenId ?? null,
      assignedTeamJson: Array.isArray(task.assignedTeamJson)
        ? (task.assignedTeamJson as string[])
        : [],
      metadata:
        task.metadata && typeof task.metadata === "object"
          ? (task.metadata as Record<string, unknown>)
          : null,
    })),
    flows: payload.flows,
    screens: payload.screens,
    assumptions: payload.assumptions,
    outOfScopeRows: payload.outOfScopeRows,
    historicalMatches: payload.historicalMatches,
    projectMeta: payload.project,
    totalHours: payload.totalHours,
    selectedTaskId: payload.tasks[0]?.id ?? null,
  };
}

export const useBuilderStore = create<BuilderState>((set) => ({
  projectId: "",
  status: "draft",
  summaryNotes: "",
  teamMembers: [],
  tasks: [],
  flows: [],
  screens: [],
  assumptions: [],
  outOfScopeRows: [],
  historicalMatches: [],
  projectMeta: null as never,
  totalHours: 0,
  selectedTaskId: null,
  initialize: (payload) => set(mapPayload(payload)),
  replaceAll: (payload) => set(mapPayload(payload)),
  updateTask: (id, patch) =>
    set((state) => ({
      tasks: state.tasks.map((task) => (task.id === id ? { ...task, ...patch } : task)),
    })),
  addTask: (task) =>
    set((state) => ({
      tasks: [...state.tasks, task],
      selectedTaskId: task.id ?? null,
    })),
  deleteTask: (id) =>
    set((state) => ({
      tasks: state.tasks.filter((task) => task.id !== id && task.parentTaskId !== id),
      selectedTaskId: state.selectedTaskId === id ? null : state.selectedTaskId,
    })),
  moveTask: (id, direction) =>
    set((state) => {
      const tasks = [...state.tasks].sort((left, right) => left.order - right.order);
      const index = tasks.findIndex((task) => task.id === id);
      if (index < 0) return state;
      const nextIndex = direction === "up" ? index - 1 : index + 1;
      if (nextIndex < 0 || nextIndex >= tasks.length) return state;
      [tasks[index], tasks[nextIndex]] = [tasks[nextIndex], tasks[index]];
      return {
        tasks: tasks.map((task, order) => ({ ...task, order: order + 1 })),
      };
    }),
  setSummaryNotes: (value) => set({ summaryNotes: value }),
  setStatus: (status) => set({ status }),
  setSelectedTaskId: (selectedTaskId) => set({ selectedTaskId }),
  setAssumptions: (assumptions) => set({ assumptions }),
  setOutOfScopeRows: (outOfScopeRows) => set({ outOfScopeRows }),
  setFlows: (flows) => set({ flows }),
  setScreens: (screens) => set({ screens }),
}));
