import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { getTripFull } from "@/lib/data";
import { formatDate, formatDateTime, ROLE_LABELS } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { getSessionMember } from "@/lib/session";
import { computeNetBalances, minimizeTransactions } from "@/lib/settlement";
import type { Currency, Member } from "@/lib/types";
import TripNav from "@/components/TripNav";
import TripFab from "@/components/TripFab";
import PageSkeleton from "@/components/PageSkeleton";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import SubmitButton from "@/components/SubmitButton";
import Avatar, { AvatarStack } from "@/components/ui/Avatar";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import Sheet from "@/components/ui/Sheet";
import { buttonClasses } from "@/components/ui/Button";
import { inputClass, selectClass } from "@/components/ui/form";
import { cn } from "@/components/ui/cn";
import {
  IconActivity,
  IconAnalysis,
  IconArrowUpRight,
  IconExpenses,
  IconQr,
  IconRoute,
} from "@/components/ui/icons";
import {
  addMemberAction,
  closeTripAction,
  markLeftAction,
  setMemberDatesAction,
  setMemberEmailAction,
  setMemberUpiAction,
  setRoleAction,
} from "@/app/actions/trips";
import { isoDateInTimeZone } from "@/lib/dates";

export default function TripDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-28 pt-4 sm:py-8 md:pb-8">
      <Suspense fallback={<PageSkeleton />}>
        <TripDetail params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function signedMoney(cents: number, currency: Currency): string {
  if (cents === 0) return formatMoney(0, currency);
  return `${cents > 0 ? "+" : "−"}${formatMoney(Math.abs(cents), currency)}`;
}

async function TripDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const data = await getTripFull(id);
  if (!data) notFound();

  const { trip, members, expenses, stops } = data;
  const totalCents = expenses.reduce((s, e) => s + e.amountCents, 0);
  const balances = computeNetBalances(members, expenses);
  const transactions = minimizeTransactions(balances);

  const me = await getSessionMember(trip.id);
  const mine = me ? balances.find((b) => b.memberId === me.id) : undefined;
  const myNet = mine?.netCents ?? 0;
  const canManage = me?.role === "admin";
  const activeMembers = members.filter((m) => !m.leftAt);

  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  const joinUrl = `${proto}://${host}/join/${trip.joinCode}`;
  const qrDataUrl = await QRCode.toDataURL(joinUrl, { margin: 1, width: 240 });

  return (
    <>
      <RealtimeRefresh tripId={trip.id} />

      {/* Compact sticky summary for small screens */}
      <div className="sticky top-14 z-30 -mx-4 mb-4 flex items-center justify-between gap-3 border-b border-line bg-canvas/95 px-4 py-2 backdrop-blur-md md:hidden">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight text-ink">
            {trip.name}
          </p>
          <p className="money text-[10px] text-muted">
            {formatMoney(totalCents, trip.currency)} spent ·{" "}
            {activeMembers.length} travelers
          </p>
        </div>
        {me ? (
          <Badge
            variant={myNet >= 0 ? "success" : "danger"}
            className="money shrink-0"
          >
            {signedMoney(myNet, trip.currency)}
          </Badge>
        ) : (
          <Badge variant="neutral" className="shrink-0">
            Join to split
          </Badge>
        )}
      </div>

      {/* Group header */}
      <header className="relative overflow-hidden rounded-[2rem] bg-cobalt text-white shadow-[0_28px_60px_-34px_rgba(30,58,255,0.85)]">
        <div
          aria-hidden
          className="absolute -right-24 -top-28 h-72 w-72 rounded-full border border-white/15"
        />
        <div
          aria-hidden
          className="absolute -right-5 top-8 h-24 w-24 rounded-full border border-lime/40"
        />
        <div
          aria-hidden
          className="absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-cobalt-hover/70 blur-3xl"
        />

        <div className="relative p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide">
                <span
                  aria-hidden
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    trip.status === "closed" ? "bg-white/60" : "bg-lime"
                  )}
                />
                {trip.status === "closed" ? "Closed" : "Active"}
              </span>
              {me ? (
                <span className="inline-flex items-center rounded-full border border-white/20 px-2.5 py-0.5 text-[11px] font-semibold text-white/80">
                  You · {ROLE_LABELS[me.role]}
                </span>
              ) : null}
              <span className="inline-flex items-center rounded-full border border-white/20 px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-[0.14em] text-white/80">
                {trip.joinCode}
              </span>
            </div>

            {canManage ? (
              <form action={closeTripAction}>
                <input type="hidden" name="tripId" value={trip.id} />
                <input
                  type="hidden"
                  name="status"
                  value={trip.status === "closed" ? "active" : "closed"}
                />
                <ConfirmSubmit
                  message={
                    trip.status === "closed"
                      ? "Reopen this trip?"
                      : "Close this trip? You can reopen it later."
                  }
                  className="inline-flex min-h-11 items-center rounded-full border border-white/25 bg-white/10 px-4 text-xs font-semibold text-white transition hover:bg-white/20"
                >
                  {trip.status === "closed" ? "Reopen trip" : "Close trip"}
                </ConfirmSubmit>
              </form>
            ) : null}
          </div>

          <div className="mt-5 grid gap-6 lg:grid-cols-[1.25fr_1fr] lg:items-end">
            <div>
              <h1 className="font-display text-[clamp(2.2rem,7vw,3.6rem)] leading-[1.02] tracking-tight">
                {trip.name}
              </h1>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-white/80">
                <span>{trip.origin}</span>
                <span aria-hidden className="text-lime">
                  →
                </span>
                <span>{trip.destination}</span>
                <span aria-hidden className="text-white/40">
                  ·
                </span>
                <span>{trip.currency}</span>
              </p>
              <p className="mt-1 text-xs text-white/75">
                {formatDate(trip.startDate)} – {formatDate(trip.endDate)}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <AvatarStack members={activeMembers} size="sm" max={6} />
                <p className="text-xs text-white/80">
                  {activeMembers.length} traveler
                  {activeMembers.length === 1 ? "" : "s"} · {stops.length} stop
                  {stops.length === 1 ? "" : "s"} · {expenses.length} expense
                  {expenses.length === 1 ? "" : "s"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/10 p-4 backdrop-blur-[1px]">
                <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-white/80">
                  Total spend
                </p>
                <p className="money mt-1 font-display text-[clamp(1.5rem,4.5vw,2.1rem)] leading-none">
                  {formatMoney(totalCents, trip.currency)}
                </p>
                <p className="mt-2 text-[11px] text-white/75">
                  {transactions.length} settlement payment
                  {transactions.length === 1 ? "" : "s"}
                </p>
              </div>

              <div
                className={cn(
                  "rounded-2xl p-4",
                  me
                    ? "bg-lime text-lime-ink"
                    : "border border-white/20 bg-white/5 text-white"
                )}
              >
                <p
                  className={cn(
                    "text-[10px] font-semibold uppercase tracking-[0.15em]",
                    me ? "text-lime-ink/75" : "text-white/80"
                  )}
                >
                  Your balance
                </p>
                <p className="money mt-1 font-display text-[clamp(1.5rem,4.5vw,2.1rem)] leading-none">
                  {me ? signedMoney(myNet, trip.currency) : "—"}
                </p>
                <p
                  className={cn(
                    "mt-2 text-[11px]",
                    me ? "text-lime-ink/75" : "text-white/75"
                  )}
                >
                  {me
                    ? myNet > 0
                      ? "You are owed"
                      : myNet < 0
                        ? "You owe the group"
                        : "All square"
                    : "Join to see your share"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="mt-5">
        <TripNav tripId={trip.id} active="overview" />
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
        >
          {error}
        </p>
      ) : null}

      <section className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <QuickAction
          href={`/trips/${trip.id}/route`}
          icon={<IconRoute className="h-5 w-5" />}
          title="Route"
          meta={`${stops.length} stop${stops.length === 1 ? "" : "s"} · travel modes`}
        />
        <QuickAction
          href={`/trips/${trip.id}/expenses`}
          icon={<IconExpenses className="h-5 w-5" />}
          title="Expenses"
          meta={`${expenses.length} logged · ${formatMoney(totalCents, trip.currency)}`}
        />
        <QuickAction
          href={`/trips/${trip.id}/analysis`}
          icon={<IconAnalysis className="h-5 w-5" />}
          title="Analysis"
          meta={`${transactions.length} payment${transactions.length === 1 ? "" : "s"} to settle`}
        />
        <QuickAction
          href={`/trips/${trip.id}/activity`}
          icon={<IconActivity className="h-5 w-5" />}
          title="Activity"
          meta="Everything that happened"
        />
      </section>

      <InviteCard joinUrl={joinUrl} joinCode={trip.joinCode} qrDataUrl={qrDataUrl} />

      <MembersSection
        tripId={trip.id}
        members={members}
        joinCode={trip.joinCode}
        canManage={canManage}
        currentMemberId={me?.id ?? null}
      />

      {me ? <TripFab tripId={trip.id} /> : null}
    </>
  );
}

function QuickAction({
  href,
  icon,
  title,
  meta,
}: {
  href: string;
  icon: ReactNode;
  title: string;
  meta: string;
}) {
  return (
    <Link href={href} prefetch={false} className="group block">
      <Card interactive className="h-full p-3.5 sm:p-4">
        <div className="flex items-start justify-between gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cobalt-tint text-cobalt sm:h-10 sm:w-10 sm:rounded-2xl">
            {icon}
          </span>
          <IconArrowUpRight className="h-4 w-4 text-muted transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transform-none" />
        </div>
        <p className="mt-3 text-sm font-bold tracking-tight text-ink">{title}</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{meta}</p>
      </Card>
    </Link>
  );
}

function InviteCard({
  joinUrl,
  joinCode,
  qrDataUrl,
}: {
  joinUrl: string;
  joinCode: string;
  qrDataUrl: string;
}) {
  return (
    <Card className="mt-5 p-5 sm:p-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="flex shrink-0 items-center gap-3">
          <div className="rounded-2xl border border-line bg-white p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrDataUrl}
              alt={`QR code to join the trip (code ${joinCode})`}
              width={120}
              height={120}
              className="h-20 w-20 sm:h-24 sm:w-24"
            />
          </div>
          <IconQr className="hidden h-5 w-5 text-cobalt sm:block" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="rule-dot text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
            Invite
          </p>
          <h2 className="mt-2 font-sans text-lg font-bold tracking-tight text-ink">
            Bring the group in
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Share the link or let them scan the QR. New members join with their
            name — no signup needed.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge variant="lime" className="font-mono tracking-[0.18em]">
              Code {joinCode}
            </Badge>
            <code className="max-w-full truncate rounded-lg border border-line bg-canvas px-2.5 py-1 text-[11px] text-muted">
              {joinUrl}
            </code>
          </div>
        </div>
      </div>
    </Card>
  );
}

function AddMemberForm({
  tripId,
  className,
}: {
  tripId: string;
  className?: string;
}) {
  return (
    <form
      action={addMemberAction}
      className={cn("flex flex-col gap-2 sm:flex-row", className)}
    >
      <input type="hidden" name="tripId" value={tripId} />
      <input
        name="name"
        required
        placeholder="New member name"
        aria-label="New member name"
        className={inputClass}
      />
      <select
        name="role"
        defaultValue="member"
        aria-label="Member role"
        className={cn(selectClass, "sm:w-36")}
      >
        <option value="member">Member</option>
        <option value="admin">Admin</option>
      </select>
      <label className="flex flex-col gap-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted sm:w-40">
        Joined on (optional)
        <input
          type="date"
          name="joinedOn"
          aria-label="Joined on (optional)"
          title="Joined on (optional — defaults to now)"
          className={inputClass}
        />
      </label>
      <SubmitButton
        pendingLabel="Adding…"
        className={buttonClasses({ className: "shrink-0" })}
      >
        Add member
      </SubmitButton>
    </form>
  );
}

function MembersSection({
  tripId,
  members,
  joinCode,
  canManage,
  currentMemberId,
}: {
  tripId: string;
  members: Member[];
  joinCode: string;
  canManage: boolean;
  currentMemberId: string | null;
}) {
  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="rule-dot text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
            Members
          </p>
          <h2 className="mt-2 font-display text-[clamp(1.8rem,5vw,2.4rem)] leading-tight tracking-tight text-ink">
            The crew{" "}
            <span className="font-sans text-base font-semibold text-muted">
              ({members.length})
            </span>
          </h2>
        </div>
        <Badge variant="cobalt" className="font-mono tracking-[0.16em]">
          Join code {joinCode}
        </Badge>
      </div>

      <Card className="mt-4 overflow-hidden">
        <ul className="divide-y divide-line">
          {members.map((member) => {
            const canEditUpi = canManage || member.id === currentMemberId;
            const isMe = member.id === currentMemberId;
            const joinedDate = isoDateInTimeZone(member.joinedAt);
            const leftDate = member.leftAt
              ? isoDateInTimeZone(member.leftAt)
              : "";
            return (
              <li
                key={member.id}
                className={cn("px-4 py-4 sm:px-5", isMe && "bg-cobalt-tint/35")}
              >
                <div className="flex items-start gap-3">
                  <Avatar name={member.name} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold tracking-tight text-ink">
                        {member.name}
                      </span>
                      {isMe ? (
                        <Badge variant="lime">You</Badge>
                      ) : null}
                      <Badge
                        variant={member.role === "admin" ? "warning" : "neutral"}
                      >
                        {ROLE_LABELS[member.role]}
                      </Badge>
                      {member.leftAt ? <Badge variant="danger">Left</Badge> : null}
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted">
                      Joined {formatDateTime(member.joinedAt)}
                      {member.leftAt
                        ? ` · Left ${formatDateTime(member.leftAt)}`
                        : ""}
                    </p>

                    {!canEditUpi && member.upiId ? (
                      <p className="mt-1 text-xs text-muted">
                        UPI: {member.upiId}
                      </p>
                    ) : null}

                    {canEditUpi ? (
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        <form
                          action={setMemberUpiAction}
                          className="flex items-center gap-1.5"
                        >
                          <input type="hidden" name="tripId" value={tripId} />
                          <input type="hidden" name="memberId" value={member.id} />
                          <input
                            name="upiId"
                            defaultValue={member.upiId ?? ""}
                            placeholder="name@bank"
                            aria-label={`UPI ID for ${member.name}`}
                            className={cn(inputClass, "min-w-0 flex-1 py-2")}
                          />
                          <button
                            type="submit"
                            className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-line px-3 text-xs font-semibold text-cobalt transition hover:bg-cobalt-tint"
                          >
                            Save UPI
                          </button>
                        </form>

                        <form
                          action={setMemberEmailAction}
                          className="flex items-center gap-1.5"
                        >
                          <input type="hidden" name="tripId" value={tripId} />
                          <input type="hidden" name="memberId" value={member.id} />
                          <input
                            name="email"
                            type="email"
                            defaultValue={member.email ?? ""}
                            placeholder="you@email.com"
                            aria-label={`Email for ${member.name}`}
                            className={cn(inputClass, "min-w-0 flex-1 py-2")}
                          />
                          <button
                            type="submit"
                            className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-line px-3 text-xs font-semibold text-cobalt transition hover:bg-cobalt-tint"
                          >
                            Save email
                          </button>
                        </form>
                      </div>
                    ) : null}

                    {canManage ? (
                      <div>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <form action={markLeftAction}>
                            <input type="hidden" name="tripId" value={tripId} />
                            <input
                              type="hidden"
                              name="memberId"
                              value={member.id}
                            />
                            <input
                              type="hidden"
                              name="left"
                              value={member.leftAt ? "false" : "true"}
                            />
                            <button
                              type="submit"
                              className="inline-flex min-h-11 items-center rounded-full border border-line px-3 text-[11px] font-semibold text-muted transition hover:bg-canvas hover:text-ink"
                            >
                              {member.leftAt ? "Mark active" : "Mark left now"}
                            </button>
                          </form>
                          <form action={setRoleAction}>
                            <input type="hidden" name="tripId" value={tripId} />
                            <input
                              type="hidden"
                              name="memberId"
                              value={member.id}
                            />
                            <input
                              type="hidden"
                              name="role"
                              value={member.role === "admin" ? "member" : "admin"}
                            />
                            <button
                              type="submit"
                              className="inline-flex min-h-11 items-center rounded-full border border-line px-3 text-[11px] font-semibold text-muted transition hover:bg-canvas hover:text-ink"
                            >
                              {member.role === "admin"
                                ? "Make member"
                                : "Make admin"}
                            </button>
                          </form>
                        </div>

                        <details className="mt-2 rounded-xl border border-line bg-canvas/40 px-3 py-2">
                          <summary className="cursor-pointer list-none text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                            Edit join / leave dates
                          </summary>
                          <form
                            action={setMemberDatesAction}
                            className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
                          >
                            <input type="hidden" name="tripId" value={tripId} />
                            <input
                              type="hidden"
                              name="memberId"
                              value={member.id}
                            />
                            <label className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                              Joined on
                              <input
                                type="date"
                                name="joinedOn"
                                defaultValue={joinedDate}
                                className={cn(inputClass, "mt-1 py-2")}
                              />
                            </label>
                            <label className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                              Left on (blank = active)
                              <input
                                type="date"
                                name="leftOn"
                                defaultValue={leftDate}
                                className={cn(inputClass, "mt-1 py-2")}
                              />
                            </label>
                            <button
                              type="submit"
                              className="inline-flex min-h-11 items-center justify-center rounded-full border border-line px-3 text-xs font-semibold text-cobalt transition hover:bg-cobalt-tint"
                            >
                              Save dates
                            </button>
                          </form>
                        </details>
                      </div>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {canManage ? (
          <div className="border-t border-line bg-canvas/60 p-4 sm:p-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
              Add someone
            </p>
            <div className="mt-2 hidden md:block">
              <AddMemberForm tripId={tripId} />
            </div>
            <div className="md:hidden">
              <Sheet
                title="Add a member"
                description="They can start logging expenses right away."
                trigger="Add member"
                triggerClassName={buttonClasses({
                  variant: "secondary",
                  className: "w-full",
                })}
              >
                <AddMemberForm tripId={tripId} />
              </Sheet>
            </div>
          </div>
        ) : (
          <div className="border-t border-line bg-canvas/60 px-4 py-3 text-xs text-muted">
            Only a trip admin can manage members and settings.
          </div>
        )}
      </Card>
    </section>
  );
}
