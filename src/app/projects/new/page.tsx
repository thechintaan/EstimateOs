import type { ComplexityLevel } from "@prisma/client";

import { PageHeader } from "@/components/page-header";
import { NewProjectForm } from "@/features/project/new-project-form";
import { getTemplates } from "@/server/data/projects";

export default async function NewProjectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const params = await searchParams;
  const templates = await getTemplates();
  const groups = Array.from(new Set(templates.map((item) => item.phaseKey))).map((phaseKey) => ({
    phaseKey,
    phaseLabel: phaseKey,
    tasks: templates
      .filter((item) => item.phaseKey === phaseKey)
      .map((item) => ({
        id: item.id,
        title: item.title,
      })),
  }));

  return (
    <>
      <PageHeader
        eyebrow="New Project"
        title="Create a guided estimate"
        description="Capture project basics, team shape, scoped phases, and AI-ready context before opening the editable builder."
      />
      <NewProjectForm
        templateGroups={groups}
        initialProjectType={params.projectType}
        initialPlatformType={params.platformType}
        initialComplexityLevel={params.complexityLevel as ComplexityLevel | undefined}
      />
    </>
  );
}
