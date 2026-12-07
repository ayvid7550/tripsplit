import Link from "next/link";
import { Suspense } from "react";
import { listTrips } from "@/lib/data";
import { formatDate } from "@/lib/labels";
import PageSkeleton from "@/components/PageSkeleton";

export const metadata = { title: "Trips" };

export default function TripsPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Your trips
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Plan routes, track expenses, and settle up.
          </p>
        </div>
        <Link
          href="/trips/new"
          className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          + New trip
        </Link>
      </div>

      <Suspense fallback={<PageSkeleton />}>
        <TripList />
      </Suspense>
    </div>
  );
}

async function TripList() {
  const trips = await listTrips();

  if (trips.length === 0) {
    return (
      <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
        <div className="text-3xl">🧳</div>
        <h2 className="mt-3 font-semibold text-slate-900 dark:text-slate-100">
          No trips yet
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Create your first trip to get started.
        </p>
        <Link
          href="/trips/new"
          className="mt-4 inline-block rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Create a trip
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {trips.map((trip) => (
        <Link
          key={trip.id}
          href={`/trips/${trip.id}`}
          prefetch={false}
          className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
        >
          <div className="flex items-start justify-between">
            <h2 className="font-semibold text-slate-900 group-hover:text-indigo-700 dark:text-slate-100 dark:group-hover:text-indigo-300">
              {trip.name}
            </h2>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                trip.status === "closed"
                  ? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
              }`}
            >
              {trip.status === "closed" ? "Closed" : "Active"}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {trip.origin} → {trip.destination}
          </p>
          <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
            {formatDate(trip.startDate)} – {formatDate(trip.endDate)}
          </p>
          <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
            Join code:{" "}
            <span className="font-mono text-indigo-600 dark:text-indigo-400">
              {trip.joinCode}
            </span>
          </p>
        </Link>
      ))}
    </div>
  );
}
