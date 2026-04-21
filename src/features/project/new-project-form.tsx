"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ChevronRight, Loader2, Plus, Trash2, X } from "lucide-react";

import type { ComplexityLevel } from "@prisma/client";

import type { TeamMemberInput } from "@/lib/domain";
import {
  COMPLEXITY_OPTIONS,
  PLATFORM_TYPES,
  PROJECT_TYPES,
  ROLE_OPTIONS,
  TEAM_LEVEL_OPTIONS,
} from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const schema = z.object({
  name: z.string().min(2, "At least 2 characters"),
  clientName: z.string().min(2, "At least 2 characters"),
  brief: z.string().min(10, "At least 10 characters"),
});

const PHASES = [
  {
    key: "explore",
    label: "Explore",
    tagline: "Understand the problem",
    headerColor: "bg-indigo-900 text-white",
    defaultActivities: [
      "Usability & accessibility audit",
      "User & stakeholder research",
      "Competitive & domain research",
      "Synthesis & opportunity framing",
    ],
  },
  {
    key: "establish",
    label: "Establish",
    tagline: "Define the approach",
    headerColor: "bg-violet-900 text-white",
    defaultActivities: [
      "Solution mapping & vision prototype",
      "Stakeholder workshops",
      "Execution plan & sprint structure",
      "Team structure & timeline",
    ],
  },
  {
    key: "execute",
    label: "Execute",
    tagline: "Build the design",
    headerColor: "bg-blue-900 text-white",
    defaultActivities: [
      "Information architecture & user journeys",
      "Visual language & design system",
      "Wireframes & interaction design",
      "Interface design & dev-ready specs",
    ],
  },
  {
    key: "evolve",
    label: "Evolve",
    tagline: "Measure and improve",
    headerColor: "bg-teal-900 text-white",
    defaultActivities: [
      "Production monitoring & analytics",
      "Usability testing",
      "Design & tech debt review",
      "New feature additions",
    ],
  },
] as const;

type TemplateGroup = {
  phaseKey: string;
  phaseLabel: string;
  tasks: { id: string; title: string }[];
};

function RadioChip({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      className={cn(
        "rounded-xl border px-3.5 py-2 text-sm transition select-none",
        checked
          ? "border-slate-900 bg-slate-900 font-medium text-white"
          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50",
      )}
    >
      {label}
    </button>
  );
}

export function NewProjectForm({
  templateGroups,
  initialProjectType,
  initialPlatformType,
  initialComplexityLevel,
}: {
  templateGroups: TemplateGroup[];
  initialProjectType?: string;
  initialPlatformType?: string;
  initialComplexityLevel?: ComplexityLevel;
}) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [isPending, startTransition] = useTransition();

  // Step 1
  const [projectType, setProjectType] = useState(initialProjectType ?? "redesign");
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(
    initialPlatformType ? [initialPlatformType] : ["web app"],
  );
  const [complexityLevel, setComplexityLevel] = useState<ComplexityLevel>(
    initialComplexityLevel ?? "medium",
  );
  const [stakeholderComplexity, setStakeholderComplexity] = useState<ComplexityLevel>("medium");
  const [designMaturity, setDesignMaturity] = useState<ComplexityLevel>("medium");

  // Step 2
  const [selectedPhases, setSelectedPhases] = useState<string[]>(["explore", "execute"]);
  const [phaseActivities, setPhaseActivities] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(PHASES.map((p) => [p.key, [...p.defaultActivities]])),
  );
  const [newActivityText, setNewActivityText] = useState<Record<string, string>>({});
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>(
    templateGroups.flatMap((g) => g.tasks.map((t) => t.id)),
  );

  // Step 3
  const [modules, setModules] = useState<string[]>(["Onboarding", "Dashboard", "Settings"]);
  const [newModuleText, setNewModuleText] = useState("");

  // Step 4
  const [teamMembers, setTeamMembers] = useState<TeamMemberInput[]>([
    {
      name: "Lead Designer",
      role: "Lead Product Designer",
      level: "lead",
      allocationPercent: 80,
      hourlyCapacity: 32,
      efficiencyFactor: 1.1,
    },
    {
      name: "Product Designer",
      role: "Senior Product Designer",
      level: "senior",
      allocationPercent: 100,
      hourlyCapacity: 36,
      efficiencyFactor: 1,
    },
  ]);

  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", clientName: "", brief: "" },
  });

  const errors = form.formState.errors;
  const TOTAL_STEPS = 5;
  const STEP_LABELS = ["Project context", "Phases & activities", "Flows & modules", "Team", "Review"];

  function togglePlatform(platform: string) {
    setSelectedPlatforms((prev) =>
      prev.includes(platform) ? prev.filter((p) => p !== platform) : [...prev, platform],
    );
  }

  function togglePhase(key: string, checked: boolean) {
    setSelectedPhases((prev) =>
      checked ? [...new Set([...prev, key])] : prev.filter((k) => k !== key),
    );
    const group = templateGroups.find((g) => g.phaseKey === key);
    if (group) {
      const taskIds = group.tasks.map((t) => t.id);
      setSelectedTaskIds((prev) =>
        checked ? [...new Set([...prev, ...taskIds])] : prev.filter((id) => !taskIds.includes(id)),
      );
    }
  }

  function addActivity(phaseKey: string) {
    const text = (newActivityText[phaseKey] ?? "").trim();
    if (!text) return;
    setPhaseActivities((prev) => ({ ...prev, [phaseKey]: [...prev[phaseKey], text] }));
    setNewActivityText((prev) => ({ ...prev, [phaseKey]: "" }));
  }

  function removeActivity(phaseKey: string, index: number) {
    setPhaseActivities((prev) => ({
      ...prev,
      [phaseKey]: prev[phaseKey].filter((_, i) => i !== index),
    }));
  }

  function addModule() {
    const text = newModuleText.trim();
    if (!text) return;
    setModules((prev) => [...prev, text]);
    setNewModuleText("");
  }

  async function handleContinue() {
    if (step === 1) {
      const ok = await form.trigger(["name", "clientName", "brief"]);
      if (!ok) return;
      if (selectedPlatforms.length === 0) {
        toast.error("Select at least one platform");
        return;
      }
    }
    if (step === 2 && selectedPhases.length === 0) {
      toast.error("Select at least one phase");
      return;
    }
    setStep((s) => Math.min(TOTAL_STEPS, s + 1));
  }

  const submit = form.handleSubmit((values) => {
    startTransition(async () => {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          projectType,
          platformType: JSON.stringify(selectedPlatforms),
          complexityLevel,
          stakeholderComplexity,
          designMaturity,
          selectedPhaseKeys: selectedPhases,
          selectedTaskTemplateIds: selectedTaskIds,
          modules,
          teamMembers,
        }),
      });

      if (!response.ok) {
        toast.error("Could not create the project. Please try again.");
        return;
      }

      const project = await response.json();
      toast.success("Project created — opening builder");
      router.push(`/projects/${project.id}`);
    });
  });

  return (
    <div className="flex flex-1 flex-col">
      {/* Step indicator */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-100 px-8 py-3">
        {STEP_LABELS.map((label, i) => (
          <div key={i} className="flex shrink-0 items-center gap-1.5">
            <div
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                step > i + 1 || step === i + 1
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 text-slate-400",
              )}
            >
              {i + 1}
            </div>
            <span
              className={cn(
                "whitespace-nowrap text-sm",
                step === i + 1 ? "font-medium text-slate-900" : "text-slate-400",
              )}
            >
              {label}
            </span>
            {i < STEP_LABELS.length - 1 && (
              <ChevronRight className="size-3 shrink-0 text-slate-300" />
            )}
          </div>
        ))}
      </div>

      <form onSubmit={submit} className="flex flex-1 flex-col">
        <div className="flex-1 overflow-auto px-8 py-8">

          {/* ── Step 1: Project context ─────────────────────────────── */}
          {step === 1 && (
            <div className="mx-auto max-w-2xl space-y-8">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Project context</h2>
                <p className="mt-1 text-sm text-slate-500">
                  The brief drives task structure and estimates.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="name">Project name</Label>
                  <Input
                    id="name"
                    {...form.register("name")}
                    placeholder="e.g. B2B Onboarding Redesign"
                    className={cn("h-11 rounded-2xl", errors.name && "border-rose-300")}
                  />
                  {errors.name && <p className="text-xs text-rose-500">{errors.name.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="clientName">Client name</Label>
                  <Input
                    id="clientName"
                    {...form.register("clientName")}
                    placeholder="e.g. Northstar Labs"
                    className={cn("h-11 rounded-2xl", errors.clientName && "border-rose-300")}
                  />
                  {errors.clientName && (
                    <p className="text-xs text-rose-500">{errors.clientName.message}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="brief">Project brief</Label>
                <Textarea
                  id="brief"
                  {...form.register("brief")}
                  placeholder="Describe the goal, current state, and known flows — e.g. onboarding, dashboard, settings, admin panel."
                  className={cn("min-h-28 rounded-2xl", errors.brief && "border-rose-300")}
                />
                {errors.brief && <p className="text-xs text-rose-500">{errors.brief.message}</p>}
              </div>

              {/* Project type — radio chips */}
              <div className="space-y-2">
                <Label>Project type</Label>
                <div className="flex flex-wrap gap-2">
                  {PROJECT_TYPES.map((type) => (
                    <RadioChip
                      key={type}
                      label={type}
                      checked={projectType === type}
                      onChange={() => setProjectType(type)}
                    />
                  ))}
                </div>
              </div>

              {/* Platform — multi-select checkboxes */}
              <div className="space-y-2">
                <Label>
                  Platform{" "}
                  <span className="ml-1 text-xs font-normal text-slate-400">
                    (select all that apply)
                  </span>
                </Label>
                <div className="flex flex-wrap gap-2">
                  {PLATFORM_TYPES.map((platform) => {
                    const checked = selectedPlatforms.includes(platform);
                    return (
                      <label
                        key={platform}
                        className={cn(
                          "flex cursor-pointer select-none items-center gap-2 rounded-xl border px-3.5 py-2 text-sm transition",
                          checked
                            ? "border-slate-900 bg-slate-900 font-medium text-white"
                            : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50",
                        )}
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => togglePlatform(platform)}
                          className={cn(
                            checked &&
                              "border-white data-[state=checked]:bg-white data-[state=checked]:text-slate-900",
                          )}
                        />
                        {platform}
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Complexity radios */}
              <div className="grid gap-6 sm:grid-cols-3">
                {(
                  [
                    {
                      label: "Product complexity",
                      value: complexityLevel,
                      setter: setComplexityLevel,
                    },
                    {
                      label: "Stakeholder complexity",
                      value: stakeholderComplexity,
                      setter: setStakeholderComplexity,
                    },
                    {
                      label: "Design maturity",
                      value: designMaturity,
                      setter: setDesignMaturity,
                    },
                  ] as const
                ).map(({ label, value, setter }) => (
                  <div key={label} className="space-y-2">
                    <Label>{label}</Label>
                    <div className="flex gap-1.5">
                      {COMPLEXITY_OPTIONS.map((opt) => (
                        <RadioChip
                          key={opt}
                          label={opt}
                          checked={value === opt}
                          onChange={() => setter(opt)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Step 2: Phases & activities ──────────────────────────── */}
          {step === 2 && (
            <div className="mx-auto max-w-2xl space-y-4">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Phases & activities</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Toggle phases and customise activities. Deliverables become tasks in the builder.
                </p>
              </div>

              {PHASES.map((phase) => {
                const isSelected = selectedPhases.includes(phase.key);
                const group = templateGroups.find((g) => g.phaseKey === phase.key);
                return (
                  <div key={phase.key} className="overflow-hidden rounded-2xl border border-slate-200">
                    {/* Phase header */}
                    <label
                      className={cn(
                        "flex cursor-pointer items-center gap-3 px-5 py-4",
                        isSelected ? phase.headerColor : "bg-slate-100",
                      )}
                    >
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={(c) => togglePhase(phase.key, !!c)}
                        className="border-white data-[state=checked]:bg-white data-[state=checked]:text-slate-900"
                      />
                      <div>
                        <p
                          className={cn(
                            "text-sm font-bold uppercase tracking-widest",
                            isSelected ? "text-white" : "text-slate-600",
                          )}
                        >
                          {phase.label}
                        </p>
                        <p className={cn("text-xs", isSelected ? "text-white/70" : "text-slate-400")}>
                          {phase.tagline}
                        </p>
                      </div>
                    </label>

                    {/* Activities */}
                    {isSelected && (
                      <div className="px-5 py-4">
                        <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                          Activities
                        </p>
                        <div className="space-y-1">
                          {phaseActivities[phase.key].map((activity, i) => (
                            <div key={i} className="group flex items-center gap-2.5 py-1">
                              <Checkbox defaultChecked className="shrink-0" />
                              <span className="flex-1 text-sm text-slate-700">{activity}</span>
                              <button
                                type="button"
                                onClick={() => removeActivity(phase.key, i)}
                                className="shrink-0 rounded p-0.5 text-slate-300 opacity-0 transition group-hover:opacity-100 hover:text-rose-400"
                              >
                                <X className="size-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                        <div className="mt-3 flex items-center gap-2">
                          <Input
                            value={newActivityText[phase.key] ?? ""}
                            onChange={(e) =>
                              setNewActivityText((prev) => ({
                                ...prev,
                                [phase.key]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addActivity(phase.key);
                              }
                            }}
                            placeholder="Add activity…"
                            className="h-8 flex-1 rounded-xl text-sm"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="rounded-xl"
                            onClick={() => addActivity(phase.key)}
                          >
                            <Plus className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Deliverables */}
                    {isSelected && group && group.tasks.length > 0 && (
                      <div className="border-t border-slate-100 px-5 py-4">
                        <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                          Deliverables
                        </p>
                        <div className="space-y-2">
                          {group.tasks.map((task) => (
                            <label
                              key={task.id}
                              className="flex cursor-pointer items-center gap-2.5"
                            >
                              <Checkbox
                                checked={selectedTaskIds.includes(task.id)}
                                onCheckedChange={(c) =>
                                  setSelectedTaskIds((prev) =>
                                    c
                                      ? [...prev, task.id]
                                      : prev.filter((id) => id !== task.id),
                                  )
                                }
                              />
                              <span className="text-sm text-slate-700">{task.title}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* ── Step 3: Flows & modules ─────────────────────────────── */}
          {step === 3 && (
            <div className="mx-auto max-w-2xl space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Flows & modules</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Define the key product areas. Wireframes and visual design tasks will be broken
                  down per module in the builder.
                </p>
              </div>

              <div className="space-y-2">
                {modules.map((module, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-500">
                      {i + 1}
                    </div>
                    <Input
                      value={module}
                      onChange={(e) =>
                        setModules((prev) => prev.map((m, j) => (j === i ? e.target.value : m)))
                      }
                      placeholder="e.g. Onboarding"
                      className="h-10 flex-1 rounded-2xl"
                    />
                    <button
                      type="button"
                      onClick={() => setModules((prev) => prev.filter((_, j) => j !== i))}
                      className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-500"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                ))}
                <div className="flex items-center gap-2 pt-1">
                  <Input
                    value={newModuleText}
                    onChange={(e) => setNewModuleText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addModule();
                      }
                    }}
                    placeholder="Add a module or flow…"
                    className="h-10 flex-1 rounded-2xl"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-2xl"
                    onClick={addModule}
                  >
                    <Plus className="mr-1.5 size-3.5" /> Add
                  </Button>
                </div>
                {modules.length === 0 && (
                  <p className="pt-1 text-sm italic text-slate-400">
                    No modules defined — wireframe tasks will be flat rows.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ── Step 4: Team ────────────────────────────────────────── */}
          {step === 4 && (
            <div className="mx-auto max-w-2xl space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Team</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Hours are adjusted by level and allocation.
                </p>
              </div>

              <div className="space-y-3">
                {teamMembers.map((member, index) => (
                  <div
                    key={index}
                    className="grid items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-[1fr_1fr_1fr_80px_80px_36px]"
                  >
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-500">Name</Label>
                      <Input
                        value={member.name}
                        onChange={(e) => {
                          const next = [...teamMembers];
                          next[index] = { ...next[index], name: e.target.value };
                          setTeamMembers(next);
                        }}
                        className="h-9 rounded-xl text-sm"
                        placeholder="Name"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-500">Role</Label>
                      <Select
                        value={member.role}
                        onValueChange={(v) => {
                          const next = [...teamMembers];
                          next[index] = { ...next[index], role: v };
                          setTeamMembers(next);
                        }}
                      >
                        <SelectTrigger className="h-9 rounded-xl text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ROLE_OPTIONS.map((o) => (
                            <SelectItem key={o} value={o}>
                              {o}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-500">Level</Label>
                      <Select
                        value={member.level}
                        onValueChange={(v) => {
                          const next = [...teamMembers];
                          next[index] = {
                            ...next[index],
                            level: v as TeamMemberInput["level"],
                          };
                          setTeamMembers(next);
                        }}
                      >
                        <SelectTrigger className="h-9 rounded-xl text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TEAM_LEVEL_OPTIONS.map((o) => (
                            <SelectItem key={o} value={o}>
                              {o}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-500">Alloc %</Label>
                      <Input
                        type="number"
                        value={member.allocationPercent}
                        onChange={(e) => {
                          const next = [...teamMembers];
                          next[index] = {
                            ...next[index],
                            allocationPercent: Number(e.target.value),
                          };
                          setTeamMembers(next);
                        }}
                        className="h-9 rounded-xl text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-500">Hrs/wk</Label>
                      <Input
                        type="number"
                        value={member.hourlyCapacity}
                        onChange={(e) => {
                          const next = [...teamMembers];
                          next[index] = {
                            ...next[index],
                            hourlyCapacity: Number(e.target.value),
                          };
                          setTeamMembers(next);
                        }}
                        className="h-9 rounded-xl text-sm"
                      />
                    </div>
                    <div className="flex items-end pb-1">
                      <button
                        type="button"
                        onClick={() =>
                          setTeamMembers((prev) => prev.filter((_, i) => i !== index))
                        }
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-rose-500"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-2xl"
                  onClick={() =>
                    setTeamMembers((prev) => [
                      ...prev,
                      {
                        name: "",
                        role: "Product Designer",
                        level: "mid",
                        allocationPercent: 100,
                        hourlyCapacity: 32,
                        efficiencyFactor: 1,
                      },
                    ])
                  }
                >
                  <Plus className="mr-1.5 size-3.5" /> Add team member
                </Button>
              </div>
            </div>
          )}

          {/* ── Step 5: Review & create ─────────────────────────────── */}
          {step === 5 && (
            <div className="mx-auto max-w-2xl space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Review & create</h2>
                <p className="mt-1 text-sm text-slate-500">
                  EstimateOS will open the builder with your structure pre-filled.
                </p>
              </div>

              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
                <div className="px-5 py-4">
                  <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                    Project
                  </p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {form.watch("name") || "—"}
                  </p>
                  <p className="text-sm text-slate-500">{form.watch("clientName")}</p>
                  {form.watch("brief") && (
                    <p className="mt-2 line-clamp-2 text-sm leading-5 text-slate-600">
                      {form.watch("brief")}
                    </p>
                  )}
                </div>
                <div className="px-5 py-4">
                  <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                    Type & platform
                  </p>
                  <p className="mt-1 text-sm text-slate-700">
                    {projectType} · {selectedPlatforms.join(", ")} · {complexityLevel} complexity
                  </p>
                </div>
                <div className="px-5 py-4">
                  <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                    Phases
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {selectedPhases.length === 0 ? (
                      <p className="text-sm text-rose-500">No phases selected</p>
                    ) : (
                      selectedPhases.map((k) => {
                        const phase = PHASES.find((p) => p.key === k);
                        return (
                          <span
                            key={k}
                            className={cn(
                              "rounded-full px-3 py-1 text-xs font-semibold",
                              phase?.headerColor ?? "bg-slate-800 text-white",
                            )}
                          >
                            {phase?.label ?? k}
                          </span>
                        );
                      })
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {selectedTaskIds.length} deliverable
                    {selectedTaskIds.length !== 1 ? "s" : ""} selected
                  </p>
                </div>
                {modules.length > 0 && (
                  <div className="px-5 py-4">
                    <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                      Modules / Flows
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {modules.map((m) => (
                        <span
                          key={m}
                          className="rounded-full border border-slate-200 px-2.5 py-0.5 text-xs text-slate-600"
                        >
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                <div className="px-5 py-4">
                  <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                    Team
                  </p>
                  <div className="mt-1 space-y-0.5">
                    {teamMembers.map((m, i) => (
                      <p key={i} className="text-sm text-slate-700">
                        {m.name || "Unnamed"} — {m.role} ({m.level}, {m.allocationPercent}%)
                      </p>
                    ))}
                  </div>
                </div>
              </div>

              <Button
                type="submit"
                disabled={isPending || selectedPhases.length === 0}
                className="h-12 w-full rounded-2xl"
              >
                {isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
                Create project and open builder
              </Button>
            </div>
          )}
        </div>

        {/* Bottom nav */}
        <div className="flex items-center justify-between border-t border-slate-100 px-8 py-4">
          <Button
            type="button"
            variant="outline"
            className="rounded-2xl"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
          >
            Back
          </Button>
          {step < TOTAL_STEPS && (
            <Button type="button" className="rounded-2xl" onClick={handleContinue}>
              Continue
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
