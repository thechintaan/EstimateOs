"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, CopyPlus, FolderOpen, Search } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type Project = {
  id: string;
  name: string;
  clientName: string;
  status: string;
  projectType: string;
  updatedAt: Date;
  totalHours: number;
  phaseKeys: string[];
};

export function ProjectList({ projects }: { projects: Project[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [isPending, startTransition] = useTransition();

  const filtered = projects.filter(
    (p) =>
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.clientName.toLowerCase().includes(query.toLowerCase()),
  );

  function handleDuplicate(projectId: string) {
    startTransition(async () => {
      const response = await fetch(`/api/projects/${projectId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "duplicate" }),
      });
      if (!response.ok) {
        toast.error("Could not duplicate project");
        return;
      }
      toast.success("Project duplicated");
      router.refresh();
    });
  }

  function handleArchive(projectId: string) {
    startTransition(async () => {
      const response = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "archive" }),
      });
      if (!response.ok) {
        toast.error("Could not archive project");
        return;
      }
      toast.success("Project archived");
      router.refresh();
    });
  }

  return (
    <>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle className="text-base font-semibold">Project library</CardTitle>
          <p className="mt-1 text-sm text-slate-500">
            Search, scan status, and jump back into active estimation work.
          </p>
        </div>
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects or clients…"
            className="rounded-2xl pl-9"
          />
        </div>
      </CardHeader>
      <CardContent className="grid gap-4">
        {filtered.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-slate-300 bg-slate-50 p-8 text-sm text-slate-500">
            {query
              ? `No projects match "${query}".`
              : "No estimates yet. Create your first project to generate an editable estimation builder."}
          </div>
        ) : (
          filtered.map((project) => (
            <div
              key={project.id}
              className="grid gap-4 rounded-[24px] border border-slate-200 bg-slate-50/70 p-5 lg:grid-cols-[1.4fr_0.6fr_0.5fr_0.5fr_auto]"
            >
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-slate-950">{project.name}</h3>
                  <Badge
                    variant={project.status === "ready_for_review" ? "default" : "secondary"}
                    className="rounded-full"
                  >
                    {project.status.replaceAll("_", " ")}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-slate-500">{project.clientName}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {project.phaseKeys.map((phase) => (
                    <Badge key={phase} variant="outline" className="rounded-full">
                      {phase}
                    </Badge>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                  Last updated
                </p>
                <p className="mt-2 text-sm font-medium text-slate-700">
                  {new Date(project.updatedAt).toLocaleDateString()}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                  Hours
                </p>
                <p className="mt-2 text-lg font-semibold text-slate-950">
                  {project.totalHours.toFixed(1)}h
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                  Scope
                </p>
                <p className="mt-2 text-sm font-medium capitalize text-slate-700">
                  {project.projectType}
                </p>
              </div>
              <div className="flex items-start justify-end gap-2">
                <Button asChild variant="outline" size="icon" className="rounded-2xl">
                  <Link href={`/projects/${project.id}`}>
                    <FolderOpen className="size-4" />
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="rounded-2xl"
                  title="Duplicate"
                  disabled={isPending}
                  onClick={() => handleDuplicate(project.id)}
                >
                  <CopyPlus className="size-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="rounded-2xl"
                  title="Archive"
                  disabled={isPending}
                  onClick={() => handleArchive(project.id)}
                >
                  <Archive className="size-4" />
                </Button>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </>
  );
}
