import Link from "next/link";
import { Suspense } from "react";
import { listTrips } from "@/lib/data";
import { getSessionMap } from "@/lib/session";
import { tripsForSession } from "@/lib/tripVisibility";
import { formatDate } from "@/lib/labels";
import PageSkeleton from "@/components/PageSkeleton";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import { buttonClasses } from "@/components/ui/Button";
import { IconArrowUpRight, IconMapPin, IconPlus } from "@/components/ui/icons";

export const metadata = { title: "Trips" };

export default function TripsPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="rule-dot text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
            Your groups
          </p>
          <h1 className="mt-2 font-display text-[clamp(2.2rem,6vw,3.3rem)] leading-[1.03] tracking-tight text-ink">
            Your trips
          </h1>
          <p className="mt-1 text-sm text-muted">
            Plan routes, track expenses, and settle up.
          </p>
        </div>
        <Link
          href="/trips/new"
          className={buttonClasses({ className: "shrink-0" })}
        >
          <IconPlus className="h-4 w-4" />
          New trip
        </Link>
      </div>

      <Suspense fallback={<PageSkeleton />}>
        <TripList />
      </Suspense>
    </div>
  );
}

async function TripList() {
  // No accounts: the signed session cookie is the identity, so only show trips
  // this browser created or joined. Demo sandbox clones stay hidden.
  const [trips, session] = await Promise.all([listTrips(), getSessionMap()]);
  const mine = tripsForSession(trips, session);

  if (mine.length === 0) {
    return (
      <Card variant="dashed" className="mt-8 px-6 py-14 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-cobalt-tint text-cobalt">
          <IconMapPin className="h-6 w-6" />
        </span>
        <h2 className="mt-3 font-sans text-lg font-bold tracking-tight text-ink">
          No trips yet
        </h2>
        <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
          Create your first trip, share the join code with friends, and start
          logging the adventure. Already invited? Join with the code on the home
          page.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link href="/trips/new" className={buttonClasses()}>
            Create a trip
          </Link>
          <Link
            href="/demo"
            prefetch={false}
            className={buttonClasses({ variant: "secondary" })}
          >
            Explore the demo
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {mine.map((trip) => (
        <Link
          key={trip.id}
          href={`/trips/${trip.id}`}
          prefetch={false}
          className="group block"
        >
          <Card interactive className="h-full p-5">
            <div className="flex items-start justify-between gap-3">
              <Badge
                variant={trip.status === "closed" ? "neutral" : "lime"}
                dot
              >
                {trip.status === "closed" ? "Closed" : "Active"}
              </Badge>
              <IconArrowUpRight className="h-4 w-4 text-muted transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transform-none" />
            </div>

            <h2 className="mt-4 font-display text-2xl leading-tight tracking-tight text-ink transition-colors group-hover:text-cobalt">
              {trip.name}
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
              <IconMapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {trip.origin} → {trip.destination}
              </span>
            </p>
            <p className="mt-2 text-xs text-muted">
              {formatDate(trip.startDate)} – {formatDate(trip.endDate)}
            </p>

            <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                Join code
              </span>
              <span className="font-mono text-xs font-semibold tracking-[0.14em] text-cobalt">
                {trip.joinCode}
              </span>
            </div>
          </Card>
        </Link>
      ))}
    </div>
  );
}
