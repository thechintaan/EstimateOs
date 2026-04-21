import Link from "next/link";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getProjectBuilder } from "@/server/data/projects";

export default async function ExportPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getProjectBuilder(id);

  if (!data) {
    notFound();
  }

  return (
    <>
      <PageHeader
        eyebrow="Export Preview"
        title={`Workbook preview for ${data.project.name}`}
        description="Review the sheet structure before downloading the production-ready Excel workbook."
        actions={
          <Button asChild className="rounded-2xl">
            <a href={`/api/projects/${data.project.id}/export`}>
              <Download className="mr-2 size-4" />
              Download XLSX
            </a>
          </Button>
        }
      />
      <div className="grid gap-6 px-6 py-6 lg:grid-cols-[1fr_320px] lg:px-8">
        <Card className="rounded-[28px] border-slate-200">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Sheet preview</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            {[
              {
                title: "Overview",
                body: "Project metadata, scope snapshot, team composition, and generation date.",
              },
              {
                title: "Design Scope & Estimations",
                body: "Nested rows, deliverables, notes, priority, and estimated hours.",
              },
              {
                title: "Assumptions",
                body: "Categorized assumptions for scope, dependencies, client inputs, and delivery expectations.",
              },
              {
                title: "Out of Scope",
                body: "Clear exclusions so the estimate is easier to defend in review.",
              },
            ].map((sheet) => (
              <div key={sheet.title} className="rounded-[24px] border border-slate-200 bg-slate-50 p-5">
                <p className="text-base font-semibold text-slate-900">{sheet.title}</p>
                <p className="mt-2 text-sm leading-6 text-slate-600">{sheet.body}</p>
              </div>
            ))}
          </CardContent>
        </Card>
        <div className="space-y-4">
          <Card className="rounded-[28px] border-slate-200">
            <CardHeader>
              <CardTitle className="text-base font-semibold">Export summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-600">
              <p>{data.tasks.length} structured rows</p>
              <p>{data.assumptions.length} assumptions</p>
              <p>{data.outOfScopeRows.length} out-of-scope rows</p>
              <p>{data.totalHours.toFixed(1)} total hours</p>
            </CardContent>
          </Card>
          <Button asChild variant="outline" className="w-full rounded-2xl">
            <Link href={`/projects/${data.project.id}`}>Back to builder</Link>
          </Button>
        </div>
      </div>
    </>
  );
}
