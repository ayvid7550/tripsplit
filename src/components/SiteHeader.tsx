import Link from "next/link";

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            T
          </span>
          <span className="text-lg tracking-tight">TripSplit</span>
        </Link>
        <nav className="flex items-center gap-1 text-sm font-medium text-slate-600">
          <Link href="/" className="rounded-lg px-3 py-1.5 hover:bg-slate-100 hover:text-slate-900">
            Home
          </Link>
          <Link href="/trips" className="rounded-lg px-3 py-1.5 hover:bg-slate-100 hover:text-slate-900">
            Trips
          </Link>
          <Link
            href="/trips/new"
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-white hover:bg-indigo-700"
          >
            New trip
          </Link>
        </nav>
      </div>
    </header>
  );
}
