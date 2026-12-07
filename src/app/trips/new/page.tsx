import { Suspense } from "react";
import { createTripAction } from "@/app/actions/trips";
import SubmitButton from "@/components/SubmitButton";
import Card from "@/components/ui/Card";
import { buttonClasses } from "@/components/ui/Button";
import { inputClass, labelClass, selectClass } from "@/components/ui/form";

export const metadata = { title: "New trip" };

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "JPY"] as const;

export default function NewTripPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:py-14">
      <p className="rule-dot text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
        New adventure
      </p>
      <h1 className="mt-2 font-display text-[clamp(2.4rem,7vw,3.6rem)] leading-[1.02] tracking-tight text-ink">
        Create a trip
      </h1>
      <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted">
        Set the basics — you can invite friends and plan the route next. The
        origin and destination are added as your first stops automatically.
      </p>

      <Suspense fallback={null}>
        <NewTripForm searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function NewTripForm({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <Card className="mt-6 p-5 sm:p-6">
      <form action={createTripAction} className="space-y-4">
        <Field
          label="Trip name"
          name="name"
          placeholder="e.g. Rajasthan Trip"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Origin" name="origin" placeholder="e.g. Delhi" />
          <Field
            label="Destination"
            name="destination"
            placeholder="e.g. Udaipur"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start date" name="startDate" type="date" />
          <Field label="End date" name="endDate" type="date" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="trip-currency">
              Currency
            </label>
            <select
              id="trip-currency"
              name="currency"
              defaultValue="INR"
              className={selectClass}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <Field
            label="Your name (trip admin)"
            name="adminName"
            placeholder="e.g. Aman"
          />
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
          >
            {error}
          </p>
        ) : null}

        <SubmitButton
          pendingLabel="Creating…"
          className={buttonClasses({ className: "w-full" })}
        >
          Create trip
        </SubmitButton>
      </form>
    </Card>
  );
}

function Field({
  label,
  name,
  type = "text",
  placeholder,
}: {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
}) {
  const id = `new-trip-${name}`;
  return (
    <div>
      <label className={labelClass} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        placeholder={placeholder}
        className={inputClass}
      />
    </div>
  );
}
