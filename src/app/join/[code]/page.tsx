import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getBackend } from "@/lib/store";
import { joinTripAction } from "@/app/actions/trips";
import PageSkeleton from "@/components/PageSkeleton";
import SubmitButton from "@/components/SubmitButton";
import Card from "@/components/ui/Card";
import { buttonClasses } from "@/components/ui/Button";
import { inputClass, labelClass } from "@/components/ui/form";

export const metadata = { title: "Join a trip" };

export default function JoinPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-12 sm:py-16">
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
    <Card className="overflow-hidden">
      <div className="relative overflow-hidden bg-cobalt p-5 text-white sm:p-6">
        <div
          aria-hidden
          className="absolute -right-10 -top-12 h-36 w-36 rounded-full border border-white/15"
        />
        <span className="inline-flex items-center gap-1.5 rounded-full bg-lime px-2.5 py-0.5 text-[11px] font-semibold text-lime-ink">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-lime-ink" />
          You&apos;re invited
        </span>
        <h1 className="mt-4 font-display text-[clamp(2rem,7vw,2.8rem)] leading-[1.05] tracking-tight">
          {trip.name}
        </h1>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-white/80">
          <span>{trip.origin}</span>
          <span aria-hidden className="text-lime">
            →
          </span>
          <span>{trip.destination}</span>
        </p>
        <p className="mt-2 font-mono text-[11px] tracking-[0.16em] text-white/75">
          Join code {trip.joinCode}
        </p>
      </div>

      <form action={joinTripAction} className="space-y-3 p-5 sm:p-6">
        <input type="hidden" name="code" value={trip.joinCode} />
        {trip.status === "closed" ? (
          <p
            role="status"
            className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
          >
            This trip is closed. You can join to view it, but editing is disabled
            until an admin reopens it.
          </p>
        ) : null}
        <div>
          <label className={labelClass} htmlFor="join-name">
            Your name
          </label>
          <input
            id="join-name"
            name="name"
            required
            autoFocus
            placeholder="e.g. Aman"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="join-email">
            Email{" "}
            <span className="normal-case tracking-normal text-muted/70">
              (optional — for your settlement)
            </span>
          </label>
          <input
            id="join-email"
            name="email"
            type="email"
            placeholder="you@email.com"
            className={inputClass}
          />
        </div>
        <SubmitButton
          pendingLabel="Joining…"
          className={buttonClasses({ className: "w-full" })}
        >
          Join trip
        </SubmitButton>
        <p className="text-center text-[11px] text-muted">
          No signup needed — you&apos;ll join as a member.
        </p>
      </form>
    </Card>
  );
}
