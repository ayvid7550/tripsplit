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
import {
  addMemberAction,
  closeTripAction,
  markLeftAction,
  setRoleAction,
} from "@/app/actions/trips";

export default function TripDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <Suspense fallback={<PageSkeleton />}>
        <TripDetail params={params} />
      </Suspense>
    </div>
  );
}

async function TripDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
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
            <h1 className="text-2xl font-bold text-slate-900">{trip.name}</h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                trip.status === "closed"
                  ? "bg-slate-100 text-slate-600"
                  : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {trip.status === "closed" ? "Closed" : "Active"}
            </span>
          </div>
          <p className="mt-1 text-slate-600">
            {trip.origin} → {trip.destination}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {formatDate(trip.startDate)} – {formatDate(trip.endDate)} ·{" "}
            {trip.currency}
          </p>
          {me ? (
            <p className="mt-2 text-xs text-slate-500">
              You are{" "}
              <span className="font-medium text-slate-700">{me.name}</span> ·{" "}
              {ROLE_LABELS[me.role]}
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
            <button
              type="submit"
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {trip.status === "closed" ? "Reopen trip" : "Close trip"}
            </button>
          </form>
        ) : null}
      </div>

      <div className="mt-5">
        <TripNav tripId={trip.id} active="overview" />
      </div>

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
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300"
    >
      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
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
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center gap-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={qrDataUrl}
          alt={`QR code to join the trip (code ${joinCode})`}
          width={120}
          height={120}
          className="h-28 w-28 rounded-lg border border-slate-200 bg-white p-1"
        />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-slate-900">Invite people</h2>
          <p className="mt-1 text-sm text-slate-600">
            Share this link or let them scan the QR code. New members join with
            their name — no signup needed.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="max-w-full truncate rounded-lg bg-slate-100 px-2 py-1 text-xs text-slate-700">
              {joinUrl}
            </code>
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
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
}: {
  tripId: string;
  members: Member[];
  joinCode: string;
  canManage: boolean;
}) {
  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Members</h2>
        <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-sm text-indigo-700">
          Join code: <span className="font-mono font-semibold">{joinCode}</span>
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <ul className="divide-y divide-slate-100">
          {members.map((member) => (
            <li
              key={member.id}
              className="flex flex-wrap items-center gap-3 px-4 py-3"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">
                {member.name.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-slate-900">{member.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      member.role === "admin"
                        ? "bg-amber-50 text-amber-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {ROLE_LABELS[member.role]}
                  </span>
                  {member.leftAt ? (
                    <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700">
                      Left
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-slate-400">
                  Joined {formatDateTime(member.joinedAt)}
                  {member.leftAt ? ` · Left ${formatDateTime(member.leftAt)}` : ""}
                </p>
              </div>

              {canManage ? (
                <div className="flex items-center gap-2">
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
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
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
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    >
                      {member.role === "admin" ? "Make member" : "Make admin"}
                    </button>
                  </form>
                </div>
              ) : null}
            </li>
          ))}
        </ul>

        {canManage ? (
          <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-3">
            <form action={addMemberAction} className="flex flex-wrap gap-2">
              <input type="hidden" name="tripId" value={tripId} />
              <input
                name="name"
                placeholder="New member name"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <select
                name="role"
                defaultValue="member"
                className="rounded-lg border border-slate-300 px-2 py-2 text-sm"
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Add member
              </button>
            </form>
          </div>
        ) : (
          <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
            Only a trip admin can manage members and settings.
          </div>
        )}
      </div>
    </section>
  );
}
