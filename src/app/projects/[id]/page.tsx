import { notFound } from "next/navigation";

import { BuilderWorkspace } from "@/features/builder/builder-workspace";
import { getProjectBuilder } from "@/server/data/projects";

export default async function ProjectBuilderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getProjectBuilder(id);

  if (!data) {
    notFound();
  }

  return <BuilderWorkspace initialData={data} />;
}
