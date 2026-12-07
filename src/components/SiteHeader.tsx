import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link
          href="/"
          className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            T
          </span>
          <span className="text-lg tracking-tight">TripSplit</span>
        </Link>
        <nav className="flex items-center gap-1 text-sm font-medium text-slate-600 dark:text-slate-300">
          <Link
            href="/"
            className="hidden rounded-lg px-3 py-1.5 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100 sm:block"
          >
            Home
          </Link>
          <Link
            href="/trips"
            prefetch={false}
            className="rounded-lg px-2.5 py-1.5 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100 sm:px-3"
          >
            Trips
          </Link>
          <Link
            href="/trips/new"
            className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-white hover:bg-indigo-700 sm:px-3"
          >
            New trip
          </Link>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
