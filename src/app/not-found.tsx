import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col items-center px-4 py-24 text-center">
      <p className="text-5xl font-bold text-slate-200 dark:text-slate-800">404</p>
      <h1 className="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-100">
        This trip isn&apos;t on the itinerary
      </h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        The page you&apos;re looking for doesn&apos;t exist or the trip was not found.
      </p>
      <Link
        href="/trips"
        className="mt-6 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
      >
        Back to trips
      </Link>
    </div>
  );
}
