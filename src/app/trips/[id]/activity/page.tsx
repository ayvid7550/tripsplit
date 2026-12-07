import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTripFull } from "@/lib/data";
import { buildActivity, type ActivityType } from "@/lib/activity";
import { formatDateTime, formatRelativeTime } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import TripNav from "@/components/TripNav";
import TripFab from "@/components/TripFab";
import PageSkeleton from "@/components/PageSkeleton";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";

export default function ActivityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-28 pt-4 sm:py-8 md:pb-8">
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="rule-dot text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
            Timeline
          </p>
          <h1 className="mt-2 font-display text-[clamp(2.2rem,6vw,3.2rem)] leading-[1.03] tracking-tight text-ink">
            Activity
          </h1>
          <p className="mt-1 text-sm text-muted">
            {trip.name} · {events.length} event{events.length === 1 ? "" : "s"}
          </p>
        </div>
        <Badge variant="neutral">Live with the trip</Badge>
      </div>

      <div className="mt-5">
        <TripNav tripId={trip.id} active="activity" />
        <RealtimeRefresh tripId={trip.id} />
      </div>

      <ol className="mt-6">
        {events.map((event, index) => {
          const relative = formatRelativeTime(event.at);
          const absolute = formatDateTime(event.at);
          return (
            <li key={event.id} className="relative flex gap-3 pb-5 sm:gap-4">
              {index < events.length - 1 ? (
                <span
                  aria-hidden
                  className="absolute bottom-0 left-[17px] top-10 w-px bg-line sm:left-[19px]"
                />
              ) : null}
              <ActivityIcon type={event.type} />
              <div className="min-w-0 flex-1 pt-0.5">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <p className="font-semibold tracking-tight text-ink">
                    {event.title}
                  </p>
                  {event.amountCents != null ? (
                    <Badge variant="cobalt" className="money">
                      {formatMoney(event.amountCents, trip.currency)}
                    </Badge>
                  ) : null}
                </div>
                {event.detail ? (
                  <p className="mt-0.5 text-sm leading-relaxed text-muted">
                    {event.detail}
                  </p>
                ) : null}
                <p className="mt-1 text-[11px] text-muted">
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
        <Card
          variant="dashed"
          className="mt-2 px-6 py-8 text-center text-sm text-muted"
        >
          Nothing has happened yet — add members, stops, or expenses and they
          will show up here.
        </Card>
      ) : null}

      <TripFab tripId={trip.id} />
    </>
  );
}

const ICON_STYLES: Record<ActivityType, string> = {
  trip_created: "bg-cobalt text-white",
  member_joined: "bg-lime text-lime-ink",
  stop_added: "bg-cobalt-tint text-cobalt",
  expense_added: "border border-line bg-canvas text-ink",
};

function ActivityIcon({ type }: { type: ActivityType }) {
  return (
    <span
      className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full sm:h-10 sm:w-10 ${ICON_STYLES[type]}`}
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
