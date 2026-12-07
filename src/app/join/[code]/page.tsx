import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getBackend } from "@/lib/store";
import { joinTripAction } from "@/app/actions/trips";
import PageSkeleton from "@/components/PageSkeleton";
import SubmitButton from "@/components/SubmitButton";

export const metadata = { title: "Join a trip" };

export default function JoinPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-16">
      <Suspense fallback={<PageSkeleton />}>
        <JoinContent params={params} />
      </Suspense>
    </div>
  );
}

async function JoinContent({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  await connection();
  const trip = await getBackend().getTripByJoinCode(code);
  if (!trip) notFound();

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-300">
        You&apos;re invited
      </span>
      <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-slate-100">
        {trip.name}
      </h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        {trip.origin} → {trip.destination}
      </p>
      <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
        Join code: {trip.joinCode}
      </p>

      <form action={joinTripAction} className="mt-6 space-y-3">
        <input type="hidden" name="code" value={trip.joinCode} />
        <input
          name="name"
          required
          autoFocus
          placeholder="Your name"
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:ring-indigo-900/60"
        />
        <input
          name="email"
          type="email"
          placeholder="Email (optional) — for your settlement"
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:ring-indigo-900/60"
        />
        <SubmitButton
          pendingLabel="Joining…"
          className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          Join trip
        </SubmitButton>
      </form>
      <p className="mt-3 text-center text-xs text-slate-400 dark:text-slate-500">
        No signup needed — you&apos;ll join as a member.
      </p>
    </div>
  );
}
