import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTripFull } from "@/lib/data";
import { buildActivity, type ActivityType } from "@/lib/activity";
import { formatDateTime, formatRelativeTime } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import TripNav from "@/components/TripNav";
import PageSkeleton from "@/components/PageSkeleton";
import RealtimeRefresh from "@/components/RealtimeRefresh";

export default function ActivityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <Suspense fallback={<PageSkeleton />}>
        <ActivityContent params={params} />
      </Suspense>
    </div>
  );
}

async function ActivityContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getTripFull(id);
  if (!data) notFound();

  const { trip, members, stops, expenses } = data;
  const events = buildActivity({ trip, members, stops, expenses });

  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
        Activity
      </h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        {trip.name} · {events.length} event{events.length === 1 ? "" : "s"}
      </p>

      <div className="mt-5">
        <TripNav tripId={trip.id} active="activity" />
        <RealtimeRefresh tripId={trip.id} />
      </div>

      <ol className="mt-6 space-y-0">
        {events.map((event, index) => {
          const relative = formatRelativeTime(event.at);
          const absolute = formatDateTime(event.at);
          return (
            <li key={event.id} className="relative flex gap-4 pb-6">
              {index < events.length - 1 ? (
                <span
                  aria-hidden
                  className="absolute left-[15px] top-8 bottom-0 w-px bg-slate-200 dark:bg-slate-800"
                />
              ) : null}
              <ActivityIcon type={event.type} />
              <div className="min-w-0 flex-1 pt-0.5">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <p className="font-medium text-slate-900 dark:text-slate-100">
                    {event.title}
                  </p>
                  {event.amountCents != null ? (
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                      {formatMoney(event.amountCents, trip.currency)}
                    </span>
                  ) : null}
                </div>
                {event.detail ? (
                  <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                    {event.detail}
                  </p>
                ) : null}
                <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                  <time dateTime={event.at} title={absolute}>
                    {relative}
                  </time>
                  {relative !== absolute ? <> · {absolute}</> : null}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      {events.length <= 1 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
          Nothing has happened yet — add members, stops, or expenses and they will
          show up here.
        </p>
      ) : null}
    </>
  );
}

const ICON_STYLES: Record<ActivityType, string> = {
  trip_created:
    "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
  member_joined:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  stop_added:
    "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  expense_added:
    "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
};

function ActivityIcon({ type }: { type: ActivityType }) {
  return (
    <span
      className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${ICON_STYLES[type]}`}
    >
      <Icon type={type} />
    </span>
  );
}

function Icon({ type }: { type: ActivityType }) {
  const common = {
    className: "h-4 w-4",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    viewBox: "0 0 24 24",
    "aria-hidden": true,
  };

  switch (type) {
    case "trip_created":
      return (
        <svg {...common}>
          <path d="M4 20 20 12 4 4v6l9 2-9 2z" />
        </svg>
      );
    case "member_joined":
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 20c0-3.5 3.1-6 7-6s7 2.5 7 6" />
        </svg>
      );
    case "stop_added":
      return (
        <svg {...common}>
          <path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
      );
    case "expense_added":
      return (
        <svg {...common}>
          <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
          <path d="M9 8h6M9 12h6" />
        </svg>
      );
  }
}
