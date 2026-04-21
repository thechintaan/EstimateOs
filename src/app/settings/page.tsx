import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";

export default async function SettingsPage() {
  const [phases, templates, exportPresets] = await Promise.all([
    prisma.phase.findMany({ orderBy: { order: "asc" } }),
    prisma.taskTemplate.findMany({ orderBy: [{ phaseKey: "asc" }, { order: "asc" }] }),
    prisma.exportPreset.findMany({ orderBy: { name: "asc" } }),
  ]);

  const grouped = phases.map((phase) => ({
    phase,
    templates: templates.filter((t) => t.phaseKey === phase.key),
  }));

  return (
    <>
      <PageHeader
        eyebrow="Settings"
        title="Templates and export presets"
        description="Inspect the seeded phase model, editable task templates, and workbook preset currently driving the MVP."
      />
      <div className="grid gap-6 px-6 py-6 lg:grid-cols-[0.8fr_1.2fr] lg:px-8">
        <Card className="rounded-[28px] border-slate-200">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Phases</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-slate-600">
            {phases.map((phase) => (
              <div key={phase.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="font-semibold capitalize text-slate-900">{phase.label}</p>
                <p className="mt-1 text-xs uppercase tracking-[0.2em] text-slate-400">{phase.key}</p>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="rounded-[28px] border-slate-200">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Task templates</CardTitle>
            <p className="text-sm text-slate-500">
              {templates.length} templates across {phases.length} phases
            </p>
          </CardHeader>
          <CardContent className="space-y-6 text-sm text-slate-600">
            {grouped.map(({ phase, templates: phaseTemplates }) => (
              <div key={phase.key}>
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                  {phase.label}
                </p>
                <div className="space-y-2">
                  {phaseTemplates.map((template) => (
                    <div key={template.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="font-semibold text-slate-900">{template.title}</p>
                          <p className="mt-1 text-slate-500">{template.defaultDeliverable}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-xs font-semibold text-slate-900">{template.defaultTshirtSize}</p>
                          <p className="mt-0.5 text-xs text-slate-400">
                            {template.defaultHoursMin}h – {template.defaultHoursMax}h
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      {exportPresets.length > 0 && (
        <div className="px-6 pb-6 lg:px-8">
          <Card className="rounded-[28px] border-slate-200">
            <CardHeader>
              <CardTitle className="text-base font-semibold">Export presets</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm text-slate-600">
              {exportPresets.map((preset) => (
                <div key={preset.id} className="rounded-2xl border border-dashed border-slate-300 p-4">
                  <p className="font-semibold text-slate-900">{preset.name}</p>
                  <p className="mt-1 text-slate-500">
                    {Array.isArray((preset.workbookSchemaJson as { sheets?: unknown[] })?.sheets)
                      ? `${(preset.workbookSchemaJson as { sheets: unknown[] }).sheets.length} sheets: ${(preset.workbookSchemaJson as { sheets: string[] }).sheets.join(", ")}`
                      : "Custom schema"}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
