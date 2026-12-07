import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";
import { buttonClasses } from "@/components/ui/Button";

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-2 px-4">
        <Link
          href="/"
          className="group inline-flex min-h-11 items-center gap-2.5 rounded-lg text-ink"
          aria-label="TripSplit home"
        >
          <span className="relative flex h-8 w-8 items-center justify-center rounded-[10px] bg-cobalt text-sm font-bold text-white shadow-[0_8px_18px_-10px_rgba(30,58,255,0.9)]">
            T
            <span
              aria-hidden
              className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-lime ring-2 ring-canvas"
            />
          </span>
          <span className="text-[17px] font-bold tracking-tight">TripSplit</span>
        </Link>

        <nav className="flex items-center gap-0.5 text-sm font-medium text-muted">
          <Link
            href="/"
            className="hidden min-h-11 items-center rounded-full px-3 transition-colors hover:bg-surface hover:text-ink sm:inline-flex"
          >
            Home
          </Link>
          <Link
            href="/trips"
            prefetch={false}
            className="inline-flex min-h-11 items-center rounded-full px-2.5 transition-colors hover:bg-surface hover:text-ink sm:px-3"
          >
            Trips
          </Link>
          <Link
            href="/trips/new"
            className={buttonClasses({
              size: "sm",
              className: "ml-1 px-3.5 text-xs",
            })}
          >
            New trip
          </Link>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
