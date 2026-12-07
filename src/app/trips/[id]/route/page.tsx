import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTripFull } from "@/lib/data";
import {
  formatDateTime,
  toLocalDateTimeInput,
  TRAVEL_MODE_LABELS,
  TRAVEL_MODES,
} from "@/lib/labels";
import type { Leg, Stop } from "@/lib/types";
import TripNav from "@/components/TripNav";
import TripFab from "@/components/TripFab";
import PageSkeleton from "@/components/PageSkeleton";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import RouteMapClient from "@/components/RouteMapClient";
import StopSuggestions from "@/components/StopSuggestions";
import SubmitButton from "@/components/SubmitButton";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import TravelModeIcon from "@/components/ui/travelIcons";
import { buttonClasses } from "@/components/ui/Button";
import { inputClass, labelClass, selectClass } from "@/components/ui/form";
import { cn } from "@/components/ui/cn";
import { IconChevronDown, IconMapPin, IconPlus } from "@/components/ui/icons";
import {
  addStopAction,
  deleteStopAction,
  moveStopAction,
  setLegAction,
  updateStopAction,
} from "@/app/actions/stops";

export default function RoutePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string; error?: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-28 pt-4 sm:py-8 md:pb-8">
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
  const legModes = [
    ...new Set(
      legs.map((leg) => leg.mode)
    ),
  ];

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="rule-dot text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
            Itinerary
          </p>
          <h1 className="mt-2 font-display text-[clamp(2.2rem,6vw,3.2rem)] leading-[1.03] tracking-tight text-ink">
            Route
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
            <span>{trip.origin}</span>
            <span aria-hidden className="text-cobalt">
              →
            </span>
            <span>{trip.destination}</span>
            <span aria-hidden className="text-line">
              ·
            </span>
            <span>
              {stops.length} stop{stops.length === 1 ? "" : "s"}
            </span>
            <span aria-hidden className="text-line">
              ·
            </span>
            <span>
              {legs.length} leg{legs.length === 1 ? "" : "s"}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {legModes.length > 0 ? (
            legModes.map((mode) => (
              <Badge key={mode} variant="cobalt">
                <TravelModeIcon mode={mode} className="h-3.5 w-3.5" />
                {TRAVEL_MODE_LABELS[mode]}
              </Badge>
            ))
          ) : (
            <Badge variant="neutral">No travel legs yet</Badge>
          )}
        </div>
      </div>

      <div className="mt-5">
        <TripNav tripId={trip.id} active="route" />
        <RealtimeRefresh tripId={trip.id} />
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
        >
          {error}
        </p>
      ) : null}

      <div
        className={cn(
          "mt-5 grid gap-5",
          stops.length > 0 &&
            "lg:grid-cols-[minmax(0,1fr)_390px] lg:items-start"
        )}
      >
        {stops.length > 0 ? (
          <aside className="lg:sticky lg:top-20 lg:order-2">
            <details
              open
              className="group overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_18px_45px_-35px_rgba(10,11,15,0.55)]"
            >
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
                  <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-lime" />
                  Route map
                </span>
                <span className="flex items-center gap-1.5 text-[11px] text-muted">
                  OpenStreetMap
                  <IconChevronDown className="h-4 w-4 transition-transform duration-200 group-open:rotate-180 motion-reduce:transform-none" />
                </span>
              </summary>
              <div className="border-t border-line p-2 sm:p-3">
                <RouteMapClient
                  stops={stops.map((s) => ({ id: s.id, name: s.name }))}
                />
              </div>
            </details>
            <p className="mt-2 hidden px-1 text-[11px] text-muted lg:block">
              The map stays in view while you edit the stops.
            </p>
          </aside>
        ) : null}

        <div className="lg:order-1">
          {stops.length === 0 ? (
            <Card variant="dashed" className="px-6 py-12 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-cobalt-tint text-cobalt">
                <IconMapPin className="h-6 w-6" />
              </span>
              <h2 className="mt-3 font-sans text-lg font-bold tracking-tight text-ink">
                No stops yet
              </h2>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
                Add the first stop below. TripSplit seeds the origin and
                destination, so you can fill in the middle.
              </p>
            </Card>
          ) : (
            <ol className="relative">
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
                    {leg ? (
                      <LegRow
                        tripId={trip.id}
                        leg={leg}
                        fromName={stop.name}
                        toName={stops[i + 1]?.name ?? ""}
                      />
                    ) : null}
                  </li>
                );
              })}
            </ol>
          )}

          <AddStopForm tripId={trip.id} stops={stops} />
        </div>
      </div>

      <TripFab tripId={trip.id} />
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
      <div className="relative flex gap-3 sm:gap-4">
        <StopMarker index={index} isLast={index === count - 1} />
        <form
          action={updateStopAction}
          className="mb-3 flex-1 rounded-3xl border-2 border-cobalt/40 bg-surface p-4 sm:p-5"
        >
          <input type="hidden" name="tripId" value={tripId} />
          <input type="hidden" name="stopId" value={stop.id} />
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-cobalt">
            Editing stop {index + 1}
          </p>
          <h3 className="mt-1 font-sans text-lg font-bold tracking-tight text-ink">
            {stop.name}
          </h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <LabeledInput
              idPrefix={`edit-${stop.id}`}
              label="Name"
              name="name"
              defaultValue={stop.name}
            />
            <LabeledInput
              idPrefix={`edit-${stop.id}`}
              label="Stay (hours)"
              name="stayHours"
              type="number"
              defaultValue={stop.stayHours?.toString() ?? ""}
            />
            <LabeledInput
              idPrefix={`edit-${stop.id}`}
              label="Arrival"
              name="arrivalAt"
              type="datetime-local"
              defaultValue={toLocalDateTimeInput(stop.arrivalAt)}
            />
            <LabeledInput
              idPrefix={`edit-${stop.id}`}
              label="Departure"
              name="departureAt"
              type="datetime-local"
              defaultValue={toLocalDateTimeInput(stop.departureAt)}
            />
          </div>
          <div className="mt-3">
            <label className={labelClass} htmlFor={`stop-notes-${stop.id}`}>
              Notes
            </label>
            <textarea
              id={`stop-notes-${stop.id}`}
              name="notes"
              defaultValue={stop.notes}
              rows={2}
              className={inputClass}
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <SubmitButton
              pendingLabel="Saving…"
              className={buttonClasses({ size: "sm" })}
            >
              Save stop
            </SubmitButton>
            <a
              href={`/trips/${tripId}/route`}
              className={buttonClasses({ variant: "secondary", size: "sm" })}
            >
              Cancel
            </a>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="relative flex gap-3 sm:gap-4">
      <StopMarker index={index} isLast={index === count - 1} />
      <Card className="mb-3 flex-1 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                Stop {String(index + 1).padStart(2, "0")}
              </span>
              {index === 0 ? <Badge variant="lime">Start</Badge> : null}
              {index === count - 1 ? <Badge variant="ink">Finish</Badge> : null}
            </div>
            <h3 className="mt-1.5 font-sans text-lg font-bold tracking-tight text-ink">
              {stop.name}
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              {stop.arrivalAt
                ? `Arrive ${formatDateTime(stop.arrivalAt)}`
                : "No arrival time"}
              {stop.departureAt
                ? ` · Depart ${formatDateTime(stop.departureAt)}`
                : ""}
            </p>
            {stop.stayHours != null ? (
              <p className="text-xs text-muted">Stay: {stop.stayHours}h</p>
            ) : null}
            {stop.notes ? (
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {stop.notes}
              </p>
            ) : null}
            <StopSuggestions
              stopName={stop.name}
              origin={origin}
              destination={destination}
            />
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            <MoveButton
              tripId={tripId}
              stopId={stop.id}
              direction="up"
              disabled={index === 0}
            />
            <MoveButton
              tripId={tripId}
              stopId={stop.id}
              direction="down"
              disabled={index === count - 1}
            />
            <a
              href={`/trips/${tripId}/route?edit=${stop.id}`}
              className={buttonClasses({ variant: "secondary", size: "sm" })}
            >
              Edit
            </a>
            <form action={deleteStopAction}>
              <input type="hidden" name="tripId" value={tripId} />
              <input type="hidden" name="stopId" value={stop.id} />
              <ConfirmSubmit
                message={`Delete the stop “${stop.name}”? This also removes its travel legs.`}
                className="inline-flex min-h-11 items-center rounded-full border border-line px-3 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
              >
                Delete
              </ConfirmSubmit>
            </form>
          </div>
        </div>
      </Card>
    </div>
  );
}

function StopMarker({
  index,
  isLast,
}: {
  index: number;
  isLast: boolean;
}) {
  return (
    <div className="flex flex-col items-center">
      <div
        className={cn(
          "relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
          index === 0
            ? "bg-cobalt text-white shadow-[0_6px_14px_-8px_rgba(30,58,255,0.9)]"
            : "border border-cobalt/25 bg-cobalt-tint text-cobalt"
        )}
      >
        {index + 1}
      </div>
      {!isLast ? (
        <div className="w-px flex-1 bg-line" aria-hidden />
      ) : null}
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
        aria-label={`Move stop ${direction}`}
        title={`Move stop ${direction}`}
        className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-line text-xs font-semibold text-muted transition hover:bg-canvas hover:text-ink disabled:cursor-not-allowed disabled:opacity-35"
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
    <div className="mb-3 ml-12">
      <form
        action={setLegAction}
        className="rounded-2xl border border-dashed border-cobalt/25 bg-cobalt-tint/30 p-3"
      >
        <input type="hidden" name="tripId" value={tripId} />
        <input type="hidden" name="legId" value={leg.id} />
        <div className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-cobalt shadow-sm">
            <TravelModeIcon mode={leg.mode} className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
              {fromName} → {toName}
            </p>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <select
                name="mode"
                defaultValue={leg.mode}
                aria-label={`Travel mode from ${fromName} to ${toName}`}
                className={cn(selectClass, "sm:w-44")}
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
                aria-label={`Notes for the leg from ${fromName} to ${toName}`}
                className={cn(inputClass, "min-w-0 flex-1")}
              />
            </div>
          </div>
        </div>
        <div className="mt-2 flex justify-end">
          <SubmitButton
            pendingLabel="Saving…"
            className={buttonClasses({ variant: "secondary", size: "sm" })}
          >
            Save leg
          </SubmitButton>
        </div>
      </form>
    </div>
  );
}

function AddStopForm({ tripId, stops }: { tripId: string; stops: Stop[] }) {
  return (
    <Card className="mt-4 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-lime text-lime-ink">
          <IconPlus className="h-5 w-5" />
        </span>
        <div>
          <h2 className="font-display text-2xl leading-tight tracking-tight text-ink">
            Add a stop
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            Drop a city, stay or detour into the itinerary.
          </p>
        </div>
      </div>

      <form action={addStopAction} className="mt-4 space-y-3">
        <input type="hidden" name="tripId" value={tripId} />
        <div className="grid gap-3 sm:grid-cols-2">
          <LabeledInput label="Name" name="name" placeholder="e.g. Ajmer" />
          <div>
            <label className={labelClass} htmlFor="after-stop">
              Insert after
            </label>
            <select
              id="after-stop"
              name="afterStopId"
              defaultValue=""
              className={selectClass}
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
          className={buttonClasses({ className: "w-full sm:w-auto" })}
        >
          Add stop
        </SubmitButton>
      </form>
    </Card>
  );
}

function LabeledInput({
  label,
  name,
  type = "text",
  defaultValue,
  placeholder,
  idPrefix = "new",
}: {
  label: string;
  name: string;
  type?: string;
  defaultValue?: string;
  placeholder?: string;
  idPrefix?: string;
}) {
  const id = `field-${idPrefix}-${name}`;
  return (
    <div>
      <label className={labelClass} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        defaultValue={defaultValue}
        placeholder={placeholder}
        className={inputClass}
      />
    </div>
  );
}
