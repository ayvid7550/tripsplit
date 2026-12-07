import Link from "next/link";
import type { ComponentType } from "react";
import { cn } from "@/components/ui/cn";
import {
  IconActivity,
  IconAnalysis,
  IconExpenses,
  IconOverview,
  IconRoute,
  type IconProps,
} from "@/components/ui/icons";

const TABS = [
  {
    key: "overview",
    label: "Overview",
    short: "Overview",
    href: (id: string) => `/trips/${id}`,
    icon: IconOverview,
  },
  {
    key: "route",
    label: "Route",
    short: "Route",
    href: (id: string) => `/trips/${id}/route`,
    icon: IconRoute,
  },
  {
    key: "expenses",
    label: "Expenses",
    short: "Expenses",
    href: (id: string) => `/trips/${id}/expenses`,
    icon: IconExpenses,
  },
  {
    key: "analysis",
    label: "Analysis",
    short: "Analysis",
    href: (id: string) => `/trips/${id}/analysis`,
    icon: IconAnalysis,
  },
  {
    key: "activity",
    label: "Activity",
    short: "Activity",
    href: (id: string) => `/trips/${id}/activity`,
    icon: IconActivity,
  },
] as const;

export type TripTab = (typeof TABS)[number]["key"];

export default function TripNav({
  tripId,
  active,
}: {
  tripId: string;
  active: TripTab;
}) {
  return (
    <>
      {/* Desktop pill tabs */}
      <nav
        aria-label="Trip sections"
        className="hidden items-center gap-1 rounded-full border border-line bg-surface p-1 shadow-[0_10px_30px_-24px_rgba(10,11,15,0.5)] md:flex"
      >
        {TABS.map((tab) => {
          const isActive = tab.key === active;
          return (
            <Link
              key={tab.key}
              href={tab.href(tripId)}
              prefetch={false}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "relative inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors",
                isActive
                  ? "bg-cobalt text-white"
                  : "text-muted hover:bg-canvas hover:text-ink"
              )}
            >
              {isActive ? (
                <span
                  aria-hidden
                  className="tab-in absolute inset-x-3 bottom-1 h-0.5 rounded-full bg-lime"
                />
              ) : null}
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Trip sections"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-md md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {TABS.map((tab) => {
            const isActive = tab.key === active;
            const Icon: ComponentType<IconProps> = tab.icon;
            return (
              <li key={tab.key}>
                <Link
                  href={tab.href(tripId)}
                  prefetch={false}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative flex min-h-[3.5rem] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[10px] font-semibold transition-colors",
                    isActive
                      ? "text-cobalt dark:text-[#a9b6ff]"
                      : "text-muted hover:text-ink"
                  )}
                >
                  {isActive ? (
                    <span
                      aria-hidden
                      className="tab-in absolute inset-x-4 top-0 h-0.5 rounded-full bg-lime"
                    />
                  ) : null}
                  <span
                    className={cn(
                      "flex h-7 w-9 items-center justify-center rounded-full transition-colors",
                      isActive && "bg-cobalt-tint"
                    )}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  {tab.short}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
