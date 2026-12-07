import Link from "next/link";

const TABS = [
  { key: "overview", label: "Overview", href: (id: string) => `/trips/${id}` },
  { key: "route", label: "Route", href: (id: string) => `/trips/${id}/route` },
  { key: "expenses", label: "Expenses", href: (id: string) => `/trips/${id}/expenses` },
  { key: "analysis", label: "Analysis", href: (id: string) => `/trips/${id}/analysis` },
  { key: "activity", label: "Activity", href: (id: string) => `/trips/${id}/activity` },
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
    <nav className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {TABS.map((tab) => {
        const isActive = tab.key === active;
        return (
          <Link
            key={tab.key}
            href={tab.href(tripId)}
            prefetch={false}
            className={`whitespace-nowrap rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
              isActive
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
