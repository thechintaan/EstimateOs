import Link from "next/link";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProjectList } from "@/features/dashboard/project-list";
import { listProjects } from "@/server/data/projects";

export default async function DashboardPage() {
  const projects = await listProjects();

  return (
    <>
      <PageHeader
        eyebrow="Dashboard"
        title="All design estimates"
        description="Create, revisit, and export defendable project estimations. Your saved projects keep every manual edit, AI suggestion, and workbook-ready scope row intact."
        badge={`${projects.length} projects`}
        actions={
          <Button asChild className="rounded-2xl">
            <Link href="/projects/new">New Project</Link>
          </Button>
        }
      />
      <div className="flex flex-1 flex-col gap-6 px-6 py-6 lg:px-8">
        <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
          <Card className="rounded-[28px] border-slate-200">
            <ProjectList projects={projects} />
          </Card>
          <div className="grid gap-4">
            <Card className="rounded-[28px] border-slate-200">
              <CardHeader>
                <CardTitle className="text-base font-semibold">How EstimateOS works</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm leading-6 text-slate-600">
                <p>Start with structured phases, choose tasks, add your team, and open the builder.</p>
                <p>Every generated row stays editable. Manual overrides always win over recalculation.</p>
                <p>Export generates a real multi-sheet workbook ready for review.</p>
              </CardContent>
            </Card>
            <Card className="rounded-[28px] border-slate-200">
              <CardHeader>
                <CardTitle className="text-base font-semibold">Included in MVP</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm text-slate-600">
                <p>Guided project creation</p>
                <p>Editable estimation builder</p>
                <p>Historical similarity hints</p>
                <p>AI suggestion acceptance flow</p>
                <p>Excel export preview and download</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}
