import Link from "next/link";
import { Suspense } from "react";
import { joinTripAction } from "@/app/actions/trips";
import SubmitButton from "@/components/SubmitButton";

const FEATURES = [
  {
    title: "Plan",
    icon: "🗺️",
    body: "Multi-stop routes with a travel mode for every leg — train, cab, bus, flight and more.",
  },
  {
    title: "Collaborate",
    icon: "👥",
    body: "Invite friends with a join code. People can join late or leave early — and pay their fair share only.",
  },
  {
    title: "Track",
    icon: "💸",
    body: "Log shared expenses in a few taps. Equal splits or exact amounts, rounded to the cent.",
  },
  {
    title: "Settle",
    icon: "⚖️",
    body: "End-of-trip analysis with charts and a minimal-transaction settlement plan.",
  },
];

export default function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4">
      <section className="py-16 text-center sm:py-20">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-300">
          ✈️ Group trips, minus the money drama
        </span>
        <h1 className="mx-auto mt-5 max-w-2xl text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl dark:text-slate-100">
          Plan the trip. Split the bill.{" "}
          <span className="text-indigo-600 dark:text-indigo-400">
            Settle in seconds.
          </span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-slate-600 dark:text-slate-400">
          TripSplit is a collaborative trip planner with multi-stop routes,
          smart expense splitting (late joiners and early leavers included), and
          a fair, minimal settlement plan at the end.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/demo"
            prefetch={false}
            className="w-full rounded-xl bg-indigo-600 px-6 py-3 text-center font-semibold text-white shadow-sm hover:bg-indigo-700 sm:w-auto"
          >
            Explore the demo trip
          </Link>
          <Link
            href="/trips/new"
            className="w-full rounded-xl border border-slate-300 bg-white px-6 py-3 text-center font-semibold text-slate-800 hover:bg-slate-50 sm:w-auto dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Create a trip
          </Link>
        </div>
      </section>

      <section className="grid gap-4 pb-16 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((f) => (
          <div
            key={f.title}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="text-2xl">{f.icon}</div>
            <h2 className="mt-3 font-semibold text-slate-900 dark:text-slate-100">
              {f.title}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {f.body}
            </p>
          </div>
        ))}
      </section>

      <Suspense fallback={null}>
        <JoinSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function JoinSection({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <section className="mx-auto mb-16 max-w-md">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Joining a trip?
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Enter the join code your friend shared with you.
        </p>
        <form action={joinTripAction} className="mt-4 space-y-3">
          <input
            name="code"
            placeholder="Join code (e.g. RAJ123)"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:ring-indigo-900/60"
          />
          <input
            name="name"
            placeholder="Your name"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:ring-indigo-900/60"
          />
          <input
            name="email"
            type="email"
            placeholder="Email (optional)"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:ring-indigo-900/60"
          />
          {error ? (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </p>
          ) : null}
          <SubmitButton
            pendingLabel="Joining…"
            className="w-full rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            Join trip
          </SubmitButton>
        </form>
      </div>
    </section>
  );
}
