import { Suspense } from "react";
import { createTripAction } from "@/app/actions/trips";

export const metadata = { title: "New trip" };

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "JPY"] as const;

export default function NewTripPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-10">
      <h1 className="text-2xl font-bold text-slate-900">Create a trip</h1>
      <p className="mt-1 text-sm text-slate-500">
        Set the basics — you can invite friends and plan the route next.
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
    <form
      action={createTripAction}
      className="mt-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <Field label="Trip name" name="name" placeholder="e.g. Rajasthan Trip" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Origin" name="origin" placeholder="e.g. Delhi" />
        <Field label="Destination" name="destination" placeholder="e.g. Udaipur" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start date" name="startDate" type="date" />
        <Field label="End date" name="endDate" type="date" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Currency
          </label>
          <select
            name="currency"
            defaultValue="INR"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <Field label="Your name (trip admin)" name="adminName" placeholder="e.g. Aman" />
      </div>

      {error ? (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700"
      >
        Create trip
      </button>
    </form>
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
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <input
        name={name}
        type={type}
        placeholder={placeholder}
        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
      />
    </div>
  );
}
