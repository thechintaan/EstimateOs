"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { PanelLeftClose, PanelLeftOpen, Plus } from "lucide-react";

import { APP_NAME } from "@/lib/constants";
import { NAV_ITEMS } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function AppShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <div className="min-h-screen bg-[#f5f7fa] text-slate-900">
      <div className="mx-auto flex min-h-screen w-full max-w-[1880px] gap-4 px-3 py-3 lg:px-4">
        <aside
          className={cn(
            "hidden shrink-0 flex-col rounded-[28px] border border-slate-200/80 bg-white/90 p-3 shadow-sm transition-all duration-200 lg:flex",
            isCollapsed ? "w-[78px]" : "w-[248px]",
          )}
        >
          <div className={cn("flex justify-between gap-2", isCollapsed ? "items-center" : "items-start")}>
            <div className={cn(isCollapsed && "hidden")}>
              <p className="text-xs font-medium uppercase tracking-[0.24em] text-slate-400">
                Design Estimation
              </p>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
                {APP_NAME}
              </h1>
            </div>
            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="rounded-2xl"
                onClick={() => setIsCollapsed((value) => !value)}
              >
                {isCollapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
              </Button>
              <Button asChild size="icon" className="rounded-2xl">
                <Link href="/projects/new">
                  <Plus className="size-4" />
                </Link>
              </Button>
            </div>
          </div>
          <nav className="mt-6 flex flex-1 flex-col gap-2">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center rounded-2xl text-sm font-medium transition",
                    isCollapsed ? "justify-center px-0 py-3" : "gap-3 px-3 py-3",
                    isActive
                      ? "bg-slate-950 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-950",
                  )}
                  title={item.label}
                >
                  <Icon className="size-4 shrink-0" />
                  <span className={cn(isCollapsed && "hidden")}>{item.label}</span>
                </Link>
              );
            })}
          </nav>
          <div
            className={cn(
              "rounded-3xl border border-slate-200 bg-slate-50 p-4",
              isCollapsed && "px-2 py-3 text-center",
            )}
          >
            <p className="text-sm font-semibold text-slate-900">{isCollapsed ? "MVP" : "MVP mode"}</p>
            <p className={cn("mt-1 text-sm leading-6 text-slate-600", isCollapsed && "hidden")}>
              Single-user local estimation workspace with seeded templates, history, and export.
            </p>
          </div>
        </aside>
        <main className="flex min-w-0 flex-1 flex-col rounded-[32px] border border-white/60 bg-white shadow-[0_24px_60px_rgba(15,23,42,0.08)]">
          {children}
        </main>
      </div>
    </div>
  );
}
