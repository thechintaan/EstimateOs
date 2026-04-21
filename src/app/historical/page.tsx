import Link from "next/link";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";

export default async function HistoricalPage() {
  const items = await prisma.historicalEstimate.findMany({
    orderBy: { createdAt: "desc" },
  });

  return (
    <>
      <PageHeader
        eyebrow="Historical Library"
        title="Reference prior estimate patterns"
        description="Use past estimation shapes to benchmark scope, spot missed subtasks, and compare likely effort ranges."
      />
      <div className="grid gap-4 px-6 py-6 lg:grid-cols-2 lg:px-8">
        {items.map((item) => (
          <Card key={item.id} className="rounded-[28px] border-slate-200">
            <CardHeader>
              <CardTitle className="text-base font-semibold">{item.title}</CardTitle>
              <p className="text-sm text-slate-500">
                {item.projectType} · {item.platformType} · {item.complexityLevel}
              </p>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-600">
              <p>{item.teamShapeSummary}</p>
              <p>
                Actual delta:{" "}
                {typeof item.actualVsEstimatedDelta === "number"
                  ? `${(item.actualVsEstimatedDelta * 100).toFixed(0)}%`
                  : "n/a"}
              </p>
              <Button asChild variant="outline" className="mt-2 w-full rounded-2xl">
                <Link
                  href={`/projects/new?projectType=${encodeURIComponent(item.projectType)}&platformType=${encodeURIComponent(item.platformType)}&complexityLevel=${encodeURIComponent(item.complexityLevel)}`}
                >
                  Use as Template
                </Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
