import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { getTripFull } from "@/lib/data";
import { formatDate, formatDateTime, ROLE_LABELS } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { getSessionMember } from "@/lib/session";
import type { Member } from "@/lib/types";
import TripNav from "@/components/TripNav";
import PageSkeleton from "@/components/PageSkeleton";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import SubmitButton from "@/components/SubmitButton";
import {
  addMemberAction,
  closeTripAction,
  markLeftAction,
  setMemberEmailAction,
  setMemberUpiAction,
  setRoleAction,
} from "@/app/actions/trips";

export default function TripDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <Suspense fallback={<PageSkeleton />}>
        <TripDetail params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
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

  const { trip, members } = data;
  const totalCents = data.expenses.reduce((s, e) => s + e.amountCents, 0);

  const me = await getSessionMember(trip.id);
  const canManage = me === null || me.role === "admin";

  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  const joinUrl = `${proto}://${host}/join/${trip.joinCode}`;
  const qrDataUrl = await QRCode.toDataURL(joinUrl, { margin: 1, width: 240 });

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              {trip.name}
            </h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                trip.status === "closed"
                  ? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
              }`}
            >
              {trip.status === "closed" ? "Closed" : "Active"}
            </span>
          </div>
          <p className="mt-1 text-slate-600 dark:text-slate-400">
            {trip.origin} → {trip.destination}
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {formatDate(trip.startDate)} – {formatDate(trip.endDate)} ·{" "}
            {trip.currency}
          </p>
          {me ? (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              You are{" "}
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {me.name}
              </span>{" "}
              · {ROLE_LABELS[me.role]}
            </p>
          ) : null}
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
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {trip.status === "closed" ? "Reopen trip" : "Close trip"}
            </ConfirmSubmit>
          </form>
        ) : null}
      </div>

      <div className="mt-5">
        <TripNav tripId={trip.id} active="overview" />
      </div>
      <RealtimeRefresh tripId={trip.id} />

      {error ? (
        <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </p>
      ) : null}

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total spend"
          value={formatMoney(totalCents, trip.currency)}
          href={`/trips/${trip.id}/expenses`}
        />
        <StatCard
          label="Stops"
          value={`${data.stops.length}`}
          href={`/trips/${trip.id}/route`}
        />
        <StatCard
          label="Members"
          value={`${members.length}`}
          href={`/trips/${trip.id}`}
        />
      </div>

      <InviteCard joinUrl={joinUrl} joinCode={trip.joinCode} qrDataUrl={qrDataUrl} />

      <MembersSection
        tripId={trip.id}
        members={members}
        joinCode={trip.joinCode}
        canManage={canManage}
        currentMemberId={me?.id ?? null}
      />
    </>
  );
}

function StatCard({
  label,
  value,
  href,
}: {
  label: string;
  value: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
    >
      <p className="text-xs font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
        {label}
      </p>
      <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
        {value}
      </p>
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
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={qrDataUrl}
          alt={`QR code to join the trip (code ${joinCode})`}
          width={120}
          height={120}
          className="h-28 w-28 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700"
        />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">
            Invite people
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Share this link or let them scan the QR code. New members join with
            their name — no signup needed.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="max-w-full truncate rounded-lg bg-slate-100 px-2 py-1 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {joinUrl}
            </code>
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
              Code: {joinCode}
            </span>
          </div>
        </div>
      </div>
    </section>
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Members
        </h2>
        <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-sm text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-300">
          Join code: <span className="font-mono font-semibold">{joinCode}</span>
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {members.map((member) => {
            const canEditUpi = canManage || member.id === currentMemberId;
            return (
            <li
              key={member.id}
              className="flex flex-wrap items-center gap-3 px-4 py-3"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                {member.name.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {member.name}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      member.role === "admin"
                        ? "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {ROLE_LABELS[member.role]}
                  </span>
                  {member.leftAt ? (
                    <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                      Left
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-slate-400 dark:text-slate-500">
                  Joined {formatDateTime(member.joinedAt)}
                  {member.leftAt ? ` · Left ${formatDateTime(member.leftAt)}` : ""}
                </p>
                {!canEditUpi && member.upiId ? (
                  <p className="text-xs text-slate-400 dark:text-slate-500">
                    UPI: {member.upiId}
                  </p>
                ) : null}
              </div>

              {canEditUpi || canManage ? (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {canEditUpi ? (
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
                        className="w-36 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
                      />
                      <button
                        type="submit"
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:border-slate-700 dark:text-indigo-400 dark:hover:bg-indigo-950/50"
                      >
                        Save UPI
                      </button>
                    </form>
                  ) : null}

                  {canEditUpi ? (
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
                        className="w-40 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
                      />
                      <button
                        type="submit"
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:border-slate-700 dark:text-indigo-400 dark:hover:bg-indigo-950/50"
                      >
                        Save email
                      </button>
                    </form>
                  ) : null}

                  {canManage ? (
                    <>
                      <form action={markLeftAction}>
                        <input type="hidden" name="tripId" value={tripId} />
                        <input type="hidden" name="memberId" value={member.id} />
                        <input
                          type="hidden"
                          name="left"
                          value={member.leftAt ? "false" : "true"}
                        />
                        <button
                          type="submit"
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          {member.leftAt ? "Mark active" : "Mark left"}
                        </button>
                      </form>
                      <form action={setRoleAction}>
                        <input type="hidden" name="tripId" value={tripId} />
                        <input type="hidden" name="memberId" value={member.id} />
                        <input
                          type="hidden"
                          name="role"
                          value={member.role === "admin" ? "member" : "admin"}
                        />
                        <button
                          type="submit"
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          {member.role === "admin" ? "Make member" : "Make admin"}
                        </button>
                      </form>
                    </>
                  ) : null}
                </div>
              ) : null}
            </li>
            );
          })}
        </ul>

        {canManage ? (
          <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/40">
            <form action={addMemberAction} className="flex flex-wrap gap-2">
              <input type="hidden" name="tripId" value={tripId} />
              <input
                name="name"
                placeholder="New member name"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
              />
              <select
                name="role"
                defaultValue="member"
                className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
              <SubmitButton
                pendingLabel="Adding…"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                Add member
              </SubmitButton>
            </form>
          </div>
        ) : (
          <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Only a trip admin can manage members and settings.
          </div>
        )}
      </div>
    </section>
  );
}
