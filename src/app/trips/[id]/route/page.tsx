import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTripFull } from "@/lib/data";
import { formatDateTime, toLocalDateTimeInput, TRAVEL_MODE_LABELS, TRAVEL_MODES } from "@/lib/labels";
import type { Leg, Stop } from "@/lib/types";
import TripNav from "@/components/TripNav";
import PageSkeleton from "@/components/PageSkeleton";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import RouteMapClient from "@/components/RouteMapClient";
import StopSuggestions from "@/components/StopSuggestions";
import SubmitButton from "@/components/SubmitButton";
import {
  addStopAction,
  deleteStopAction,
  moveStopAction,
  setLegAction,
  updateStopAction,
} from "@/app/actions/stops";

const INPUT_CLASSES =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400";

export default function RoutePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string; error?: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <Suspense fallback={<PageSkeleton />}>
        <RouteContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function RouteContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string; error?: string }>;
}) {
  const [{ id }, { edit, error }] = await Promise.all([params, searchParams]);
  const data = await getTripFull(id);
  if (!data) notFound();

  const { trip, stops, legs } = data;

  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Route</h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        {trip.origin} → {trip.destination} · {stops.length} stops
      </p>

      <div className="mt-5">
        <TripNav tripId={trip.id} active="route" />
      </div>
      <RealtimeRefresh tripId={trip.id} />

      {error ? (
        <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </p>
      ) : null}

      {stops.length > 0 ? (
        <section className="mt-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Map
          </h2>
          <div className="mt-2">
            <RouteMapClient
              stops={stops.map((s) => ({ id: s.id, name: s.name }))}
            />
          </div>
        </section>
      ) : null}

      {stops.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-slate-500 dark:text-slate-400">
            No stops yet — add the first one below.
          </p>
        </div>
      ) : (
        <ol className="mt-6">
          {stops.map((stop, i) => {
            const leg = legs.find((l) => l.fromStopId === stop.id);
            return (
              <li key={stop.id}>
                <StopRow
                  tripId={trip.id}
                  stop={stop}
                  index={i}
                  count={stops.length}
                  editing={edit === stop.id}
                  origin={trip.origin}
                  destination={trip.destination}
                />
                {leg ? <LegRow tripId={trip.id} leg={leg} fromName={stop.name} toName={stops[i + 1]?.name ?? ""} /> : null}
              </li>
            );
          })}
        </ol>
      )}

      <AddStopForm tripId={trip.id} stops={stops} />
    </>
  );
}

function StopRow({
  tripId,
  stop,
  index,
  count,
  editing,
  origin,
  destination,
}: {
  tripId: string;
  stop: Stop;
  index: number;
  count: number;
  editing: boolean;
  origin: string;
  destination: string;
}) {
  if (editing) {
    return (
      <div className="relative flex gap-3">
        <StopMarker index={index} />
        <form
          action={updateStopAction}
          className="mb-4 flex-1 rounded-2xl border-2 border-indigo-300 bg-white p-4 shadow-sm dark:border-indigo-700 dark:bg-slate-900"
        >
          <input type="hidden" name="tripId" value={tripId} />
          <input type="hidden" name="stopId" value={stop.id} />
          <div className="grid gap-3 sm:grid-cols-2">
            <LabeledInput label="Name" name="name" defaultValue={stop.name} />
            <LabeledInput
              label="Stay (hours)"
              name="stayHours"
              type="number"
              defaultValue={stop.stayHours?.toString() ?? ""}
            />
            <LabeledInput
              label="Arrival"
              name="arrivalAt"
              type="datetime-local"
              defaultValue={toLocalDateTimeInput(stop.arrivalAt)}
            />
            <LabeledInput
              label="Departure"
              name="departureAt"
              type="datetime-local"
              defaultValue={toLocalDateTimeInput(stop.departureAt)}
            />
          </div>
          <div className="mt-3">
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Notes
            </label>
            <textarea
              name="notes"
              defaultValue={stop.notes}
              rows={2}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>
          <div className="mt-3 flex gap-2">
            <SubmitButton
              pendingLabel="Saving…"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              Save stop
            </SubmitButton>
            <a
              href={`/trips/${tripId}/route`}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </a>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="relative flex gap-3">
      <StopMarker index={index} />
      <div className="mb-4 flex-1 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-semibold text-slate-900 dark:text-slate-100">
              {stop.name}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {stop.arrivalAt ? `Arrive ${formatDateTime(stop.arrivalAt)}` : "No arrival time"}
              {stop.departureAt ? ` · Depart ${formatDateTime(stop.departureAt)}` : ""}
            </p>
            {stop.stayHours != null ? (
              <p className="text-xs text-slate-400 dark:text-slate-500">
                Stay: {stop.stayHours}h
              </p>
            ) : null}
            {stop.notes ? (
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                {stop.notes}
              </p>
            ) : null}
            <StopSuggestions
              stopName={stop.name}
              origin={origin}
              destination={destination}
            />
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <MoveButton tripId={tripId} stopId={stop.id} direction="up" disabled={index === 0} />
            <MoveButton tripId={tripId} stopId={stop.id} direction="down" disabled={index === count - 1} />
            <a
              href={`/trips/${tripId}/route?edit=${stop.id}`}
              className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Edit
            </a>
            <form action={deleteStopAction}>
              <input type="hidden" name="tripId" value={tripId} />
              <input type="hidden" name="stopId" value={stop.id} />
              <ConfirmSubmit
                message={`Delete the stop “${stop.name}”? This also removes its travel legs.`}
                className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/50"
              >
                Delete
              </ConfirmSubmit>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

function StopMarker({ index }: { index: number }) {
  return (
    <div className="flex flex-col items-center">
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
          index === 0
            ? "bg-indigo-600 text-white"
            : "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
        }`}
      >
        {index + 1}
      </div>
      <div className="w-px flex-1 bg-slate-200 dark:bg-slate-800" />
    </div>
  );
}

function MoveButton({
  tripId,
  stopId,
  direction,
  disabled,
}: {
  tripId: string;
  stopId: string;
  direction: "up" | "down";
  disabled: boolean;
}) {
  return (
    <form action={moveStopAction}>
      <input type="hidden" name="tripId" value={tripId} />
      <input type="hidden" name="stopId" value={stopId} />
      <input type="hidden" name="direction" value={direction} />
      <button
        type="submit"
        disabled={disabled}
        className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        {direction === "up" ? "↑" : "↓"}
      </button>
    </form>
  );
}

function LegRow({
  tripId,
  leg,
  fromName,
  toName,
}: {
  tripId: string;
  leg: Leg;
  fromName: string;
  toName: string;
}) {
  return (
    <div className="mb-4 ml-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/60">
      <form action={setLegAction} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="tripId" value={tripId} />
        <input type="hidden" name="legId" value={leg.id} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {fromName} → {toName}
          </p>
          <div className="mt-1 flex flex-wrap gap-2">
            <select
              name="mode"
              defaultValue={leg.mode}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {TRAVEL_MODES.map((m) => (
                <option key={m} value={m}>
                  {TRAVEL_MODE_LABELS[m]}
                </option>
              ))}
            </select>
            <input
              name="notes"
              defaultValue={leg.notes}
              placeholder="Notes (optional)"
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>
        </div>
        <SubmitButton
          pendingLabel="Saving…"
          className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900 disabled:opacity-60 dark:bg-slate-700 dark:hover:bg-slate-600"
        >
          Save leg
        </SubmitButton>
      </form>
    </div>
  );
}

function AddStopForm({ tripId, stops }: { tripId: string; stops: Stop[] }) {
  return (
    <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h3 className="font-semibold text-slate-900 dark:text-slate-100">Add a stop</h3>
      <form action={addStopAction} className="mt-3 space-y-3">
        <input type="hidden" name="tripId" value={tripId} />
        <div className="grid gap-3 sm:grid-cols-2">
          <LabeledInput label="Name" name="name" placeholder="e.g. Ajmer" />
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Insert after
            </label>
            <select
              name="afterStopId"
              defaultValue=""
              className={INPUT_CLASSES}
            >
              <option value="">Add at the end</option>
              {stops.map((s) => (
                <option key={s.id} value={s.id}>
                  After {s.name}
                </option>
              ))}
            </select>
          </div>
          <LabeledInput label="Stay (hours)" name="stayHours" type="number" />
          <LabeledInput label="Notes" name="notes" placeholder="Optional" />
        </div>
        <SubmitButton
          pendingLabel="Adding…"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          Add stop
        </SubmitButton>
      </form>
    </div>
  );
}

function LabeledInput({
  label,
  name,
  type = "text",
  defaultValue,
  placeholder,
}: {
  label: string;
  name: string;
  type?: string;
  defaultValue?: string;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
        {label}
      </label>
      <input
        name={name}
        type={type}
        defaultValue={defaultValue}
        placeholder={placeholder}
        className={INPUT_CLASSES}
      />
    </div>
  );
}
