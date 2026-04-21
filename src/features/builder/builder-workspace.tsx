"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  ChevronDown,
  ChevronUp,
  Download,
  Loader2,
  Plus,
  RefreshCcw,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import type { BuilderProjectPayload, ProjectTaskInput } from "@/lib/domain";
import { ASSUMPTION_CATEGORIES } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useBuilderStore } from "@/features/builder/use-builder-store";
import { cn } from "@/lib/utils";

function generateId() {
  return crypto.randomUUID();
}

// ─── Row type helpers ─────────────────────────────────────────────────────────

function isPhaseRow(row: ProjectTaskInput) {
  return row.rowType === "phase";
}

function getIndentPx(rowType: ProjectTaskInput["rowType"]): number {
  switch (rowType) {
    case "phase":    return 0;
    case "task":     return 20;
    case "subtask":
    case "note":     return 40;
    case "flow":     return 56;
    case "screen":   return 72;
    default:         return 20;
  }
}

function getTaskPrefix(row: ProjectTaskInput): string {
  if (row.rowType === "flow")   return "↪ ";
  if (row.rowType === "screen") return "• ";
  return "";
}

function getMetaField(row: ProjectTaskInput, key: string): string {
  if (!row.metadata || typeof row.metadata !== "object") return "";
  const v = (row.metadata as Record<string, unknown>)[key];
  return typeof v === "string" ? v : "";
}

function setMetaField(row: ProjectTaskInput, key: string, value: string) {
  return {
    ...(row.metadata && typeof row.metadata === "object" ? row.metadata : {}),
    [key]: value,
  };
}

// ─── Phase colour map ─────────────────────────────────────────────────────────

const PHASE_COLORS: Record<string, string> = {
  explore:   "bg-indigo-900",
  establish: "bg-violet-900",
  execute:   "bg-blue-900",
  evolve:    "bg-teal-900",
};

function phaseColor(phaseKey: string) {
  return PHASE_COLORS[phaseKey] ?? "bg-slate-900";
}

// ─── Main component ───────────────────────────────────────────────────────────

export function BuilderWorkspace({ initialData }: { initialData: BuilderProjectPayload }) {
  const initialized = useRef(false);
  const [isSaving, startSaving] = useTransition();
  const [confidence, setConfidence] = useState(initialData.confidence);
  const [contextExpanded, setContextExpanded] = useState(false);

  const {
    initialize,
    replaceAll,
    projectMeta,
    projectId,
    status,
    summaryNotes,
    tasks,
    teamMembers,
    flows,
    screens,
    assumptions,
    outOfScopeRows,
    historicalMatches,
    updateTask,
    addTask,
    deleteTask,
    moveTask,
    setStatus,
    setAssumptions,
    setOutOfScopeRows,
  } = useBuilderStore();

  // Initialise once
  useEffect(() => {
    if (!initialized.current) {
      initialize(initialData);
      initialized.current = true;
    }
  }, [initialData, initialize]);

  const totalHours = useMemo(
    () => tasks.filter((t) => t.rowType !== "phase").reduce((s, t) => s + t.finalHours, 0),
    [tasks],
  );

  // Autosave (debounced)
  useEffect(() => {
    if (!initialized.current) return;
    const timeout = setTimeout(() => {
      startSaving(async () => {
        const res = await fetch(`/api/projects/${projectId}/builder`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status, summaryNotes, tasks, teamMembers, flows, screens, assumptions, outOfScopeRows }),
        });
        if (!res.ok) { toast.error("Autosave failed"); return; }
        const payload = await res.json();
        replaceAll(payload);
        setConfidence(payload.confidence);
      });
    }, 1600);
    return () => clearTimeout(timeout);
  }, [assumptions, flows, outOfScopeRows, projectId, replaceAll, screens, status, summaryNotes, tasks, teamMembers]);

  // Recalculate immediately
  function handleRecalculate() {
    startSaving(async () => {
      const res = await fetch(`/api/projects/${projectId}/builder`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, summaryNotes, tasks, teamMembers, flows, screens, assumptions, outOfScopeRows }),
      });
      if (!res.ok) { toast.error("Recalculation failed"); return; }
      const payload = await res.json();
      replaceAll(payload);
      setConfidence(payload.confidence);
      toast.success("Recalculated — manual overrides preserved.");
    });
  }

  // Add a blank row after the currently last task in a phase
  function addRow(phaseKey = "execute", parentTaskId: string | null = null, phaseCode = "3") {
    const phaseRows = tasks.filter((t) => t.phaseKey === phaseKey);
    const maxOrder = phaseRows.reduce((max, t) => Math.max(max, t.order), tasks.length);
    addTask({
      id: generateId(),
      projectId,
      phaseKey,
      parentTaskId,
      code: `${phaseCode}.—`,
      title: "",
      deliverable: "",
      notes: "",
      assumptions: "",
      isIncluded: true,
      isCustom: true,
      estimatedHours: 0,
      adjustedHours: 0,
      finalHours: 0,
      priority: "medium",
      order: maxOrder + 1,
      rowType: parentTaskId ? "subtask" : "task",
      source: "manual",
      tshirtSize: "M",
      assignedTeamJson: [],
      isLocked: false,
      isReviewed: false,
      metadata: null,
    });
  }

  // Add a blank subtask under the given parent row
  function addSubRow(parent: ProjectTaskInput) {
    const phaseRows = tasks.filter((t) => t.phaseKey === parent.phaseKey);
    const maxOrder = phaseRows.reduce((max, t) => Math.max(max, t.order), tasks.length);
    addTask({
      id: generateId(),
      projectId,
      phaseKey: parent.phaseKey,
      parentTaskId: parent.id!,
      code: `${parent.code}.—`,
      title: "",
      deliverable: "",
      notes: "",
      assumptions: "",
      isIncluded: true,
      isCustom: true,
      estimatedHours: 0,
      adjustedHours: 0,
      finalHours: 0,
      priority: "medium",
      order: maxOrder + 1,
      rowType: "subtask",
      source: "manual",
      tshirtSize: "M",
      assignedTeamJson: [],
      isLocked: false,
      isReviewed: false,
      metadata: null,
    });
  }

  // ── Columns ──────────────────────────────────────────────────────────────

  const columns = useMemo<ColumnDef<ProjectTaskInput>[]>(() => [
    // Code
    {
      accessorKey: "code",
      header: "#",
      size: 60,
      cell: ({ row }) =>
        isPhaseRow(row.original) ? null : (
          <span className="font-mono text-[11px] text-slate-400">{row.original.code}</span>
        ),
    },
    // Task title
    {
      accessorKey: "title",
      header: "Task / Activity",
      cell: ({ row }) => {
        if (isPhaseRow(row.original)) return null; // phase row is rendered via the tr itself
        const indent = getIndentPx(row.original.rowType);
        const prefix = getTaskPrefix(row.original);
        return (
          <div className="flex items-center gap-1" style={{ paddingLeft: indent }}>
            {prefix && <span className="shrink-0 text-slate-400">{prefix}</span>}
            <Input
              value={row.original.title}
              onChange={(e) => updateTask(row.original.id!, { title: e.target.value })}
              placeholder="Task name…"
              className={cn(
                "h-8 border-transparent bg-transparent px-1 text-sm shadow-none focus:border-slate-200 focus:bg-white",
                row.original.source === "ai" && "text-violet-700",
              )}
            />
            {row.original.source === "ai" && (
              <span className="shrink-0 rounded bg-violet-100 px-1 py-0.5 text-[10px] font-medium text-violet-600">AI</span>
            )}
          </div>
        );
      },
    },
    // Deliverable
    {
      accessorKey: "deliverable",
      header: "Deliverable",
      cell: ({ row }) =>
        isPhaseRow(row.original) ? null : (
          <Input
            value={row.original.deliverable}
            onChange={(e) => updateTask(row.original.id!, { deliverable: e.target.value })}
            placeholder="Deliverable…"
            className="h-8 border-transparent bg-transparent px-1 text-sm shadow-none focus:border-slate-200 focus:bg-white"
          />
        ),
    },
    // Assumptions / notes
    {
      accessorKey: "notes",
      header: "Assumptions / Notes",
      cell: ({ row }) =>
        isPhaseRow(row.original) ? null : (
          <Input
            value={row.original.notes || row.original.assumptions || ""}
            onChange={(e) => updateTask(row.original.id!, { notes: e.target.value })}
            placeholder="Assumptions…"
            className="h-8 border-transparent bg-transparent px-1 text-sm shadow-none focus:border-slate-200 focus:bg-white"
          />
        ),
    },
    // T-shirt size
    {
      accessorKey: "tshirtSize",
      header: "Size",
      size: 72,
      cell: ({ row }) =>
        isPhaseRow(row.original) ? null : (
          <Input
            value={row.original.tshirtSize}
            onChange={(e) => updateTask(row.original.id!, { tshirtSize: e.target.value.toUpperCase() })}
            className="h-8 w-16 border-transparent bg-transparent px-1 text-center text-sm font-semibold shadow-none focus:border-slate-200 focus:bg-white"
          />
        ),
    },
    // Hours
    {
      accessorKey: "finalHours",
      header: "Hours",
      size: 88,
      cell: ({ row }) => {
        if (isPhaseRow(row.original)) {
          return (
            <span className="block pr-2 text-right text-sm font-semibold text-white/80">
              {row.original.finalHours > 0 ? `${row.original.finalHours}h` : ""}
            </span>
          );
        }
        return (
          <div className="flex items-center justify-end gap-1">
            {row.original.isLocked && (
              <span className="text-[10px] text-amber-400" title="Manual override">↑</span>
            )}
            <Input
              type="number"
              value={row.original.finalHours || ""}
              onChange={(e) =>
                updateTask(row.original.id!, {
                  finalHours: Number(e.target.value),
                  manualHours: Number(e.target.value),
                  isLocked: true,
                })
              }
              placeholder="0"
              className="h-8 w-20 border-transparent bg-transparent px-1 text-right text-sm font-semibold shadow-none focus:border-slate-200 focus:bg-white"
            />
          </div>
        );
      },
    },
    // Actions
    {
      id: "actions",
      size: 72,
      header: "",
      cell: ({ row }) =>
        isPhaseRow(row.original) ? null : (
          <div className="flex items-center justify-end gap-0.5 opacity-0 transition-opacity group-hover/row:opacity-100">
            <button
              type="button"
              onClick={() => addSubRow(row.original)}
              className="rounded p-1 text-slate-300 hover:text-violet-500"
              title="Add subrow"
            >
              <Plus className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => moveTask(row.original.id!, "up")}
              className="rounded p-1 text-slate-400 hover:text-slate-600"
              title="Move up"
            >
              <ChevronUp className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => moveTask(row.original.id!, "down")}
              className="rounded p-1 text-slate-400 hover:text-slate-600"
              title="Move down"
            >
              <ChevronDown className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => deleteTask(row.original.id!)}
              className="rounded p-1 text-slate-300 hover:text-rose-500"
              title="Delete row"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        ),
    },
  ], [addSubRow, deleteTask, moveTask, updateTask]);

  const sortedTasks = useMemo(
    () => [...tasks].sort((a, b) => a.order - b.order),
    [tasks],
  );

  const table = useReactTable({
    data: sortedTasks,
    columns,
    getCoreRowModel: getCoreRowModel(),
    columnResizeMode: "onChange",
  });

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex min-h-0 flex-1 flex-col">

      {/* ── Top bar ─────────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold text-slate-950">
            {projectMeta?.name ?? "Estimate"}
          </p>
          <p className="text-xs text-slate-400">{projectMeta?.clientName}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge
            className={cn(
              "rounded-full px-2.5 py-1 text-xs",
              confidence === "high"   && "bg-emerald-100 text-emerald-700 hover:bg-emerald-100",
              confidence === "medium" && "bg-amber-100  text-amber-700  hover:bg-amber-100",
              confidence === "low"    && "bg-rose-100   text-rose-700   hover:bg-rose-100",
            )}
          >
            {confidence} confidence
          </Badge>
          <Badge variant="secondary" className="rounded-full px-2.5 py-1 text-xs">
            {totalHours.toFixed(1)}h total
          </Badge>
          <Badge variant="secondary" className="rounded-full px-2.5 py-1 text-xs">
            {isSaving ? "Saving…" : "Saved"}
          </Badge>
          <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
            <SelectTrigger className="h-8 w-36 rounded-xl text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="ready_for_review">Ready for review</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>
          <Button asChild size="sm" className="rounded-xl">
            <a href={`/api/projects/${projectId}/export`}>
              <Download className="mr-1.5 size-3.5" />
              Export XLSX
            </a>
          </Button>
        </div>
      </div>

      {/* ── Collapsible context strip ────────────────────────────── */}
      <button
        type="button"
        onClick={() => setContextExpanded((v) => !v)}
        className="flex w-full items-center gap-3 border-b border-slate-100 bg-slate-50/80 px-6 py-2 text-left transition hover:bg-slate-100/60"
      >
        <span className="text-xs font-medium text-slate-500">
          {projectMeta?.projectType} · {projectMeta?.platformType} · {projectMeta?.complexityLevel} complexity
        </span>
        <span className="mx-1 text-slate-300">|</span>
        <span className="text-xs text-slate-400">
          {teamMembers.map((m) => `${m.name} (${m.level})`).join(", ")}
        </span>
        {historicalMatches.length > 0 && (
          <>
            <span className="mx-1 text-slate-300">|</span>
            <span className="text-xs text-slate-400">
              Closest match: {historicalMatches[0].title} ({historicalMatches[0].totalHours}h)
            </span>
          </>
        )}
        <span className="ml-auto text-slate-400">
          {contextExpanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
        </span>
      </button>

      {contextExpanded && (
        <div className="border-b border-slate-100 bg-slate-50 px-6 py-4">
          <div className="grid gap-6 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Brief</p>
              <p className="mt-1 leading-5 text-slate-600">{projectMeta?.brief || "—"}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Team</p>
              <div className="mt-1 space-y-1">
                {teamMembers.map((m) => (
                  <p key={m.name} className="text-slate-600">
                    {m.name} — {m.role} ({m.level}, {m.allocationPercent}%)
                  </p>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Historical matches</p>
              <div className="mt-1 space-y-1">
                {historicalMatches.slice(0, 3).map((h) => (
                  <p key={h.id} className="text-slate-600">
                    {h.title} — {h.totalHours}h <span className="text-slate-400">(score {h.score})</span>
                  </p>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Assumptions</p>
              <div className="mt-1 space-y-1">
                {assumptions.slice(0, 4).map((a, i) => (
                  <p key={a.id ?? i} className="text-slate-600">{a.text}</p>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Toolbar ─────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-6 py-2">
        <Button
          size="sm"
          variant="outline"
          className="rounded-xl"
          onClick={() => addRow("execute", null, "3")}
        >
          <Plus className="mr-1.5 size-3.5" />
          Add Row
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="rounded-xl"
          disabled={isSaving}
          onClick={handleRecalculate}
        >
          <RefreshCcw className="mr-1.5 size-3.5" />
          Recalculate
        </Button>
        <div className="ml-auto flex items-center gap-3 text-xs text-slate-400">
          <span>{tasks.filter((t) => t.rowType !== "phase").length} rows</span>
          <span>{assumptions.length} assumptions</span>
          <span>{outOfScopeRows.length} out of scope</span>
        </div>
      </div>

      {/* ── Spreadsheet ─────────────────────────────────────────── */}
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full min-w-[900px] border-collapse text-sm">
          {/* Column headers */}
          <thead className="sticky top-0 z-10 bg-white">
            <tr className="border-b border-slate-200">
              {table.getFlatHeaders().map((header) => (
                <th
                  key={header.id}
                  style={{ width: header.getSize() !== 150 ? header.getSize() : undefined }}
                  className="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400"
                >
                  {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => {
              const original = row.original;
              if (isPhaseRow(original)) {
                // Phase row spans the full table — dark section header
                return (
                  <tr key={row.id} className={cn("group/row", phaseColor(original.phaseKey))}>
                    {/* Code cell: empty for phase */}
                    <td className="px-3 py-2" />
                    {/* Phase title spans task + deliverable + notes cells */}
                    <td className="px-3 py-2.5" colSpan={3}>
                      <span className="text-xs font-bold uppercase tracking-[0.2em] text-white">
                        {original.title}
                      </span>
                    </td>
                    {/* T-shirt */}
                    <td className="px-3 py-2" />
                    {/* Hours rollup */}
                    <td className="px-3 py-2 text-right">
                      <span className="text-sm font-semibold text-white/70">
                        {original.finalHours > 0 ? `${original.finalHours}h` : ""}
                      </span>
                    </td>
                    {/* Actions cell with inline add */}
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        title="Add task to this phase"
                        onClick={() => addRow(original.phaseKey, null, original.code)}
                        className="rounded px-2 py-0.5 text-[11px] font-medium text-white/50 hover:bg-white/10 hover:text-white"
                      >
                        + Add
                      </button>
                    </td>
                  </tr>
                );
              }

              // Regular task / subtask / flow / screen row
              return (
                <tr
                  key={row.id}
                  className={cn(
                    "group/row border-b border-slate-100 transition-colors hover:bg-slate-50/60",
                    original.rowType === "flow"   && "bg-slate-50/40",
                    original.rowType === "screen" && "bg-white",
                    original.rowType === "note"   && "bg-amber-50/40",
                    original.source   === "ai"    && "bg-violet-50/30",
                  )}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-2 py-0.5 align-middle">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
          {/* Footer: out of scope section */}
          {outOfScopeRows.length > 0 && (
            <>
              <tbody>
                <tr className="bg-slate-700">
                  <td className="px-3 py-2.5" colSpan={7}>
                    <span className="text-xs font-bold uppercase tracking-[0.2em] text-white/80">Out of scope</span>
                  </td>
                </tr>
                {outOfScopeRows.map((item, i) => (
                  <tr key={item.id ?? i} className="group/row border-b border-slate-100 bg-slate-50/30 hover:bg-slate-50">
                    <td className="px-3 py-1">
                      <span className="font-mono text-[11px] text-slate-300">—</span>
                    </td>
                    <td className="px-2 py-0.5" colSpan={3}>
                      <Input
                        value={item.title}
                        onChange={(e) =>
                          setOutOfScopeRows(outOfScopeRows.map((r, j) => j === i ? { ...r, title: e.target.value } : r))
                        }
                        placeholder="Out of scope item…"
                        className="h-8 border-transparent bg-transparent px-1 text-sm text-slate-500 shadow-none focus:border-slate-200 focus:bg-white"
                      />
                    </td>
                    <td colSpan={2} />
                    <td className="px-2 py-0.5">
                      <button
                        type="button"
                        onClick={() => setOutOfScopeRows(outOfScopeRows.filter((_, j) => j !== i))}
                        className="rounded p-1 text-slate-300 opacity-0 transition-opacity hover:text-rose-500 group-hover/row:opacity-100"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </>
          )}
          {/* Footer: add out-of-scope + assumptions */}
          <tfoot>
            <tr>
              <td colSpan={7} className="px-3 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setOutOfScopeRows([...outOfScopeRows, { id: generateId(), title: "", notes: "", order: outOfScopeRows.length + 1 }])
                    }
                    className="rounded-lg border border-dashed border-slate-300 px-3 py-1 text-xs text-slate-400 transition hover:border-slate-400 hover:text-slate-600"
                  >
                    + Out of scope item
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setAssumptions([...assumptions, { id: generateId(), text: "", category: "scope", order: assumptions.length + 1 }])
                    }
                    className="rounded-lg border border-dashed border-slate-300 px-3 py-1 text-xs text-slate-400 transition hover:border-slate-400 hover:text-slate-600"
                  >
                    + Assumption
                  </button>
                </div>
              </td>
            </tr>
            {/* Assumptions inline list */}
            {assumptions.length > 0 && (
              <tr>
                <td colSpan={7} className="border-t border-slate-100 px-3 pb-6 pt-3">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Assumptions</p>
                  <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                    {assumptions.map((item, i) => (
                      <div key={item.id ?? i} className="group flex items-center gap-2">
                        <Select
                          value={item.category}
                          onValueChange={(v) =>
                            setAssumptions(assumptions.map((a, j) => j === i ? { ...a, category: v as typeof a.category } : a))
                          }
                        >
                          <SelectTrigger className="h-7 w-28 shrink-0 rounded-lg border-slate-200 text-[11px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ASSUMPTION_CATEGORIES.map((c) => (
                              <SelectItem key={c} value={c}>{c}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Input
                          value={item.text}
                          onChange={(e) =>
                            setAssumptions(assumptions.map((a, j) => j === i ? { ...a, text: e.target.value } : a))
                          }
                          placeholder="Assumption text…"
                          className="h-7 flex-1 rounded-lg border-slate-200 px-2 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setAssumptions(assumptions.filter((_, j) => j !== i))}
                          className="shrink-0 rounded p-1 text-slate-300 opacity-0 transition group-hover:opacity-100 hover:text-rose-500"
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </td>
              </tr>
            )}
            {/* Total row */}
            <tr className="border-t-2 border-slate-200">
              <td colSpan={5} className="px-3 py-3">
                <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">Total</span>
              </td>
              <td className="px-3 py-3 text-right">
                <span className="text-base font-bold text-slate-900">{totalHours.toFixed(1)}h</span>
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
